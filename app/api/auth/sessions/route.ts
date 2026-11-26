import { NextRequest } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2/promise";
import { execute, query } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { jsonError, jsonOk, requireApiUser } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const rows = await query<RowDataPacket[]>(
    `SELECT id, ip_address, user_agent, created_at, expires_at
     FROM sessions
     WHERE user_id = ? AND expires_at > NOW()
     ORDER BY created_at DESC`,
    [auth.user.id]
  );

  return jsonOk({
    sessions: rows.map((r) => ({
      id: Number(r.id),
      ipAddress: r.ip_address ? String(r.ip_address) : null,
      userAgent: r.user_agent ? String(r.user_agent) : null,
      createdAt: new Date(r.created_at).toISOString(),
      expiresAt: new Date(r.expires_at).toISOString(),
      isCurrent: Number(r.id) === auth.user.sessionId,
    })),
  });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const sessionId = Number(req.nextUrl.searchParams.get("id") || "0");
  if (!sessionId) {
    // Revoke all other sessions
    await execute("DELETE FROM sessions WHERE user_id = ? AND id != ?", [
      auth.user.id,
      auth.user.sessionId,
    ]);
    return jsonOk({ ok: true });
  }

  await execute("DELETE FROM sessions WHERE id = ? AND user_id = ?", [sessionId, auth.user.id]);
  return jsonOk({ ok: true });
}

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(10, "Password must be at least 10 characters").max(256),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = passwordChangeSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Invalid input", 400);
  }

  const rows = await query<RowDataPacket[]>(
    "SELECT password_hash FROM users WHERE id = ? LIMIT 1",
    [auth.user.id]
  );
  if (rows.length === 0 || !verifyPassword(parsed.data.currentPassword, String(rows[0].password_hash))) {
    return jsonError("Current password is incorrect", 401);
  }

  const newHash = hashPassword(parsed.data.newPassword);
  await execute("UPDATE users SET password_hash = ? WHERE id = ?", [newHash, auth.user.id]);
  // Revoke other sessions on password change
  await execute("DELETE FROM sessions WHERE user_id = ? AND id != ?", [
    auth.user.id,
    auth.user.sessionId,
  ]);

  return jsonOk({ ok: true });
}
