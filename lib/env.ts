export function getServerEnv() {
  const isProd = process.env.NODE_ENV === "production";

  const sessionSecret = process.env.SESSION_SECRET;
  const encryptionKey = process.env.ENCRYPTION_KEY;

  if (isProd) {
    if (!sessionSecret || sessionSecret.length < 32) {
      throw new Error("SESSION_SECRET must be set (min 32 chars) in production");
    }
    if (!encryptionKey || encryptionKey.length < 32) {
      throw new Error("ENCRYPTION_KEY must be set (min 32 chars) in production");
    }
  }

  return {
    isProd,
    appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    dbHost: process.env.DB_HOST || "127.0.0.1",
    dbPort: Number(process.env.DB_PORT || "3306"),
    dbName: process.env.DB_NAME || "archhouo_mailbox",
    dbUser: process.env.DB_USER || "archhouo_mailuser",
    dbPassword: process.env.DB_PASSWORD || "",
    sessionSecret: sessionSecret || "dev-only-session-secret-do-not-use-in-production",
    encryptionKey: encryptionKey || "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    cronSecret: process.env.CRON_SECRET || "",
    adminEmail: process.env.ADMIN_EMAIL || "",
    adminName: process.env.ADMIN_NAME || "Arche Admin",
    adminPassword: process.env.ADMIN_PASSWORD || "",
    defaultImapHost: process.env.DEFAULT_IMAP_HOST || "archetechnologies.online",
    defaultImapPort: Number(process.env.DEFAULT_IMAP_PORT || "993"),
    defaultSmtpHost: process.env.DEFAULT_SMTP_HOST || "archetechnologies.online",
    defaultSmtpPort: Number(process.env.DEFAULT_SMTP_PORT || "465"),
  };
}
