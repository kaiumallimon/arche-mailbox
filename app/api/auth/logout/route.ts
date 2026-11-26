import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { execute } from "@/lib/db";
import { hashSessionToken } from "@/lib/crypto";
import { clearSessionCookie, SESSION_COOKIE_NAME, verifyCsrf } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/api-helpers";

export async function POST(req: NextRequest) {
  if (!verifyCsrf(req)) {
    return jsonError("CSRF origin check failed", 403);
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const tokenHash = hashSessionToken(token);
    await execute("DELETE FROM sessions WHERE token_hash = ?", [tokenHash]).catch(() => {});
  }
  await clearSessionCookie();
  return jsonOk({ ok: true });
}
