import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { RowDataPacket } from "mysql2/promise";
import { getAuthUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { MailWorkspace } from "@/components/mail/MailWorkspace";
import { WorkspaceSkeleton } from "@/components/mail/WorkspaceSkeleton";
import type { UserPreferences } from "@/types/mail";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getAuthUser();
  if (!user) {
    redirect("/login");
  }

  const env = getServerEnv();
  const prefRows = await query<RowDataPacket[]>(
    "SELECT * FROM user_preferences WHERE user_id = ? LIMIT 1",
    [user.id]
  );
  const p = prefRows[0];

  const initialPreferences: UserPreferences = p
    ? {
        defaultAccountId: p.default_account_id ? Number(p.default_account_id) : null,
        defaultSignature: String(p.default_signature || ""),
        timezone: String(p.timezone || "UTC"),
        density: p.density || "comfortable",
        theme: p.theme || "system",
        syncIntervalMinutes: Number(p.sync_interval_minutes || 5),
        blockRemoteImages: Boolean(p.block_remote_images),
      }
    : {
        defaultAccountId: null,
        defaultSignature: "",
        timezone: "UTC",
        density: "comfortable",
        theme: "system",
        syncIntervalMinutes: 5,
        blockRemoteImages: true,
      };

  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <MailWorkspace
        initialUser={{ id: user.id, email: user.email, name: user.name }}
        initialPreferences={initialPreferences}
        defaultImapHost={env.defaultImapHost}
        defaultImapPort={env.defaultImapPort}
        defaultSmtpHost={env.defaultSmtpHost}
        defaultSmtpPort={env.defaultSmtpPort}
      />
    </Suspense>
  );
}
