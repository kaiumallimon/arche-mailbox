import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function SettingsRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const sp = await searchParams;
  const tab = sp.tab || "general";
  redirect(`/?settings=${encodeURIComponent(tab)}`);
}
