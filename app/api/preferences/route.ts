import { NextRequest } from "next/server";
import { z } from "zod";
import { execute } from "@/lib/db";
import { jsonError, jsonOk, requireApiUser } from "@/lib/api-helpers";

const prefSchema = z.object({
  defaultAccountId: z.number().int().positive().nullable().optional(),
  defaultSignature: z.string().max(4000).optional(),
  timezone: z.string().max(100).optional(),
  density: z.enum(["compact", "comfortable", "spacious"]).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
  syncIntervalMinutes: z.number().int().min(5).max(1440).optional(),
  blockRemoteImages: z.boolean().optional(),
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

  const parsed = prefSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Invalid preferences", 400);
  }

  const d = parsed.data;
  await execute(
    "INSERT IGNORE INTO user_preferences (user_id, default_signature, timezone) VALUES (?, '', 'UTC')",
    [auth.user.id]
  );

  const sets: string[] = [];
  const params: unknown[] = [];

  if (d.defaultAccountId !== undefined) {
    sets.push("default_account_id = ?");
    params.push(d.defaultAccountId);
  }
  if (d.defaultSignature !== undefined) {
    sets.push("default_signature = ?");
    params.push(d.defaultSignature);
  }
  if (d.timezone !== undefined) {
    sets.push("timezone = ?");
    params.push(d.timezone);
  }
  if (d.density !== undefined) {
    sets.push("density = ?");
    params.push(d.density);
  }
  if (d.theme !== undefined) {
    sets.push("theme = ?");
    params.push(d.theme);
  }
  if (d.syncIntervalMinutes !== undefined) {
    sets.push("sync_interval_minutes = ?");
    params.push(d.syncIntervalMinutes);
  }
  if (d.blockRemoteImages !== undefined) {
    sets.push("block_remote_images = ?");
    params.push(d.blockRemoteImages ? 1 : 0);
  }

  if (sets.length > 0) {
    params.push(auth.user.id);
    await execute(`UPDATE user_preferences SET ${sets.join(", ")} WHERE user_id = ?`, params);
  }

  return jsonOk({ ok: true });
}
