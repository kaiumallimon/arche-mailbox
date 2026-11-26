import { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/db";
import { jsonOk, requireApiUser } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const prefRows = await query<RowDataPacket[]>(
    "SELECT * FROM user_preferences WHERE user_id = ? LIMIT 1",
    [auth.user.id]
  );

  const pref = prefRows[0];
  return jsonOk({
    user: {
      id: auth.user.id,
      email: auth.user.email,
      name: auth.user.name,
      role: auth.user.role,
    },
    preferences: pref
      ? {
          defaultAccountId: pref.default_account_id ? Number(pref.default_account_id) : null,
          defaultSignature: String(pref.default_signature || ""),
          timezone: String(pref.timezone || "UTC"),
          density: pref.density || "comfortable",
          theme: pref.theme || "system",
          syncIntervalMinutes: Number(pref.sync_interval_minutes || 5),
          blockRemoteImages: Boolean(pref.block_remote_images),
        }
      : {
          defaultAccountId: null,
          defaultSignature: "",
          timezone: "UTC",
          density: "comfortable",
          theme: "system",
          syncIntervalMinutes: 5,
          blockRemoteImages: true,
        },
  });
}
