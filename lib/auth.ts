import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { execute, query } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";
import { generateSessionToken, hashSessionToken } from "@/lib/crypto";
import { getServerEnv } from "@/lib/env";

export const SESSION_COOKIE_NAME = "arche_mail_session";
const SESSION_TTL_DAYS = 7;

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: "admin" | "user";
  sessionId: number;
}

export async function createSession(
  userId: number,
  req: NextRequest
): Promise<{ token: string; expiresAt: Date }> {
  await ensureSchema();
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    null;
  const ua = req.headers.get("user-agent")?.slice(0, 500) || null;

  await execute(
    "INSERT INTO sessions (user_id, token_hash, expires_at, ip_address, user_agent) VALUES (?, ?, ?, ?, ?)",
    [userId, tokenHash, expiresAt, ip, ua]
  );

  // Opportunistic cleanup of expired sessions
  await execute("DELETE FROM sessions WHERE expires_at < NOW()").catch(() => {});

  return { token, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const { isProd } = getServerEnv();
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const { isProd } = getServerEnv();
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getAuthUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  await ensureSchema();

  const tokenHash = hashSessionToken(token);
  const rows = await query<RowDataPacket[]>(
    `SELECT u.id, u.email, u.name, u.role, s.id AS session_id
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > NOW()
     LIMIT 1`,
    [tokenHash]
  );

  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    id: Number(row.id),
    email: String(row.email),
    name: String(row.name),
    role: row.role === "user" ? "user" : "admin",
    sessionId: Number(row.session_id),
  };
}

export function verifyCsrf(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin) {
    // Allow same-origin requests without Origin header only if Sec-Fetch-Site is same-origin
    const fetchSite = req.headers.get("sec-fetch-site");
    return !fetchSite || fetchSite === "same-origin" || fetchSite === "none";
  }
  try {
    const originHost = new URL(origin).host;
    return Boolean(host && originHost === host);
  } catch {
    return false;
  }
}

export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}
