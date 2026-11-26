import { NextRequest } from "next/server";
import { execute } from "@/lib/db";
import { jsonError, jsonOk, requireApiUser } from "@/lib/api-helpers";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const draftId = Number(id);
  if (!Number.isInteger(draftId) || draftId <= 0) {
    return jsonError("Invalid draft ID", 400);
  }

  await execute("DELETE FROM email_drafts WHERE id = ? AND user_id = ?", [
    draftId,
    auth.user.id,
  ]);
  return jsonOk({ ok: true });
}
