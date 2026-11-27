import { execute, query } from "@/lib/db";
import { hashPassword } from "@/lib/crypto";
import { getServerEnv } from "@/lib/env";
import type { RowDataPacket } from "mysql2/promise";

export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'user') NOT NULL DEFAULT 'admin',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS sessions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    ip_address VARCHAR(64) NULL,
    user_agent VARCHAR(512) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sessions_user (user_id),
    INDEX idx_sessions_expires (expires_at),
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS email_accounts (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    email_address VARCHAR(255) NOT NULL,
    display_name VARCHAR(150) NOT NULL,
    username VARCHAR(255) NOT NULL,
    imap_host VARCHAR(255) NOT NULL,
    imap_port SMALLINT UNSIGNED NOT NULL DEFAULT 993,
    imap_security ENUM('ssl', 'starttls', 'none') NOT NULL DEFAULT 'ssl',
    imap_password_enc TEXT NOT NULL,
    smtp_host VARCHAR(255) NOT NULL,
    smtp_port SMALLINT UNSIGNED NOT NULL DEFAULT 465,
    smtp_security ENUM('ssl', 'starttls', 'none') NOT NULL DEFAULT 'ssl',
    smtp_username VARCHAR(255) NOT NULL,
    smtp_password_enc TEXT NOT NULL,
    is_enabled TINYINT(1) NOT NULL DEFAULT 1,
    is_default TINYINT(1) NOT NULL DEFAULT 0,
    sync_interval_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 5,
    last_sync_at DATETIME NULL,
    last_sync_status ENUM('idle', 'syncing', 'ok', 'error') NOT NULL DEFAULT 'idle',
    last_sync_error VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_email (user_id, email_address),
    INDEX idx_accounts_enabled (user_id, is_enabled),
    CONSTRAINT fk_accounts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS email_folder_metadata (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    account_id INT UNSIGNED NOT NULL,
    path VARCHAR(512) NOT NULL,
    name VARCHAR(255) NOT NULL,
    special_use ENUM('inbox', 'sent', 'drafts', 'trash', 'junk', 'archive', 'custom') NOT NULL DEFAULT 'custom',
    delimiter VARCHAR(16) NOT NULL DEFAULT '.',
    uid_validity BIGINT UNSIGNED NULL,
    uid_next BIGINT UNSIGNED NULL,
    total_messages INT UNSIGNED NOT NULL DEFAULT 0,
    unread_messages INT UNSIGNED NOT NULL DEFAULT 0,
    last_sync_at DATETIME NULL,
    UNIQUE KEY uq_account_folder (account_id, path(255)),
    INDEX idx_folder_account (account_id),
    CONSTRAINT fk_folder_account FOREIGN KEY (account_id) REFERENCES email_accounts(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS email_sync_states (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    account_id INT UNSIGNED NOT NULL,
    folder_id INT UNSIGNED NOT NULL,
    last_synced_uid BIGINT UNSIGNED NOT NULL DEFAULT 0,
    uid_validity BIGINT UNSIGNED NULL,
    highest_modseq VARCHAR(64) NULL,
    status ENUM('idle', 'syncing', 'ok', 'error') NOT NULL DEFAULT 'idle',
    last_error VARCHAR(500) NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_sync_account_folder (account_id, folder_id),
    CONSTRAINT fk_sync_account FOREIGN KEY (account_id) REFERENCES email_accounts(id) ON DELETE CASCADE,
    CONSTRAINT fk_sync_folder FOREIGN KEY (folder_id) REFERENCES email_folder_metadata(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS email_message_metadata (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    account_id INT UNSIGNED NOT NULL,
    folder_id INT UNSIGNED NOT NULL,
    uid BIGINT UNSIGNED NOT NULL,
    message_id VARCHAR(512) NULL,
    in_reply_to VARCHAR(512) NULL,
    subject VARCHAR(1000) NOT NULL DEFAULT '(No Subject)',
    from_name VARCHAR(255) NULL,
    from_address VARCHAR(255) NOT NULL DEFAULT '',
    to_addresses JSON NULL,
    cc_addresses JSON NULL,
    bcc_addresses JSON NULL,
    date_sent DATETIME NULL,
    date_received DATETIME NOT NULL,
    snippet VARCHAR(400) NOT NULL DEFAULT '',
    has_attachments TINYINT(1) NOT NULL DEFAULT 0,
    is_read TINYINT(1) NOT NULL DEFAULT 0,
    is_starred TINYINT(1) NOT NULL DEFAULT 0,
    size_bytes INT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_msg_uid (account_id, folder_id, uid),
    INDEX idx_msg_received (date_received DESC),
    INDEX idx_msg_account_received (account_id, date_received DESC),
    INDEX idx_msg_folder_received (folder_id, date_received DESC),
    INDEX idx_msg_unread (account_id, is_read),
    INDEX idx_msg_starred (is_starred, date_received DESC),
    INDEX idx_msg_from (from_address),
    CONSTRAINT fk_msg_account FOREIGN KEY (account_id) REFERENCES email_accounts(id) ON DELETE CASCADE,
    CONSTRAINT fk_msg_folder FOREIGN KEY (folder_id) REFERENCES email_folder_metadata(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS user_preferences (
    user_id INT UNSIGNED PRIMARY KEY,
    default_account_id INT UNSIGNED NULL,
    default_signature TEXT NOT NULL,
    timezone VARCHAR(100) NOT NULL DEFAULT 'UTC',
    density ENUM('compact', 'comfortable', 'spacious') NOT NULL DEFAULT 'comfortable',
    theme ENUM('light', 'dark', 'system') NOT NULL DEFAULT 'system',
    sync_interval_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 5,
    block_remote_images TINYINT(1) NOT NULL DEFAULT 1,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_pref_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS email_drafts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    account_id INT UNSIGNED NOT NULL,
    to_addresses JSON NULL,
    cc_addresses JSON NULL,
    bcc_addresses JSON NULL,
    subject VARCHAR(1000) NOT NULL DEFAULT '',
    body_html MEDIUMTEXT NULL,
    body_text MEDIUMTEXT NULL,
    in_reply_to VARCHAR(512) NULL,
    references_header TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_drafts_user (user_id, updated_at DESC),
    CONSTRAINT fk_drafts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_drafts_account FOREIGN KEY (account_id) REFERENCES email_accounts(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS email_message_bodies (
    message_id BIGINT UNSIGNED NOT NULL,
    raw_html MEDIUMTEXT NULL,
    text_body MEDIUMTEXT NULL,
    references_header TEXT NULL,
    attachments_json JSON NULL,
    cached_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (message_id),
    CONSTRAINT fk_emb_message FOREIGN KEY (message_id) REFERENCES email_message_metadata(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

let schemaInitialized = false;

export async function ensureSchema(): Promise<void> {
  if (schemaInitialized) return;

  for (const stmt of SCHEMA_STATEMENTS) {
    await execute(stmt);
  }

  // Seed initial admin user if users table is empty and ADMIN_EMAIL + ADMIN_PASSWORD are configured
  const existing = await query<RowDataPacket[]>("SELECT id FROM users LIMIT 1");
  if (existing.length === 0) {
    const env = getServerEnv();
    if (env.adminEmail && env.adminPassword) {
      const hash = hashPassword(env.adminPassword);
      const res = await execute(
        "INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, 'admin')",
        [env.adminEmail.toLowerCase().trim(), env.adminName, hash]
      );
      await execute(
        "INSERT IGNORE INTO user_preferences (user_id, default_signature, timezone) VALUES (?, '', 'UTC')",
        [res.insertId]
      );
    }
  }

  schemaInitialized = true;
}
