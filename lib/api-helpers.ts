import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, verifyCsrf, type AuthUser } from "@/lib/auth";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function requireApiUser(
  req: NextRequest
): Promise<{ user: AuthUser } | { error: NextResponse }> {
  if (!verifyCsrf(req)) {
    return { error: jsonError("CSRF origin check failed", 403) };
  }
  const user = await getAuthUser();
  if (!user) {
    return { error: jsonError("Unauthorized", 401) };
  }
  return { user };
}
