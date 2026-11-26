import { NextRequest } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";
import { verifyPassword } from "@/lib/crypto";
import { createSession, getClientIp, setSessionCookie, verifyCsrf } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { jsonError, jsonOk } from "@/lib/api-helpers";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(256),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrf(req)) {
    return jsonError("CSRF origin check failed", 403);
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`login:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return jsonError(`Too many login attempts. Retry in ${rl.retryAfterSec}s.`, 429);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Valid email and password are required", 400);
  }

  try {
    await ensureSchema();
    const email = parsed.data.email.toLowerCase().trim();
    const rows = await query<RowDataPacket[]>(
      "SELECT id, email, name, password_hash, role FROM users WHERE email = ? LIMIT 1",
      [email]
    );

    if (rows.length === 0 || !verifyPassword(parsed.data.password, String(rows[0].password_hash))) {
      return jsonError("Invalid email or password", 401);
    }

    const user = rows[0];
    const { token, expiresAt } = await createSession(Number(user.id), req);
    await setSessionCookie(token, expiresAt);

    return jsonOk({
      user: {
        id: Number(user.id),
        email: String(user.email),
        name: String(user.name),
        role: user.role,
      },
    });
  } catch {
    return jsonError("Database unavailable. Verify MySQL is running and .env DB settings are configured.", 503);
  }
}
