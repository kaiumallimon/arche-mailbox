export type SecurityMode = "ssl" | "starttls" | "none";

export type SpecialUseFolder =
  | "inbox"
  | "sent"
  | "drafts"
  | "trash"
  | "junk"
  | "archive"
  | "custom";

export interface EmailAddress {
  name?: string;
  address: string;
}

export interface EmailAccountPublic {
  id: number;
  emailAddress: string;
  displayName: string;
  username: string;
  imapHost: string;
  imapPort: number;
  imapSecurity: SecurityMode;
  smtpHost: string;
  smtpPort: number;
  smtpSecurity: SecurityMode;
  smtpUsername: string;
  isEnabled: boolean;
  isDefault: boolean;
  syncIntervalMinutes: number;
  lastSyncAt: string | null;
  lastSyncStatus: "idle" | "syncing" | "ok" | "error";
  lastSyncError: string | null;
  unreadCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface EmailFolder {
  id: number;
  accountId: number;
  path: string;
  name: string;
  specialUse: SpecialUseFolder;
  delimiter: string;
  uidValidity: number | null;
  uidNext: number | null;
  totalMessages: number;
  unreadMessages: number;
  lastSyncAt: string | null;
}

export interface EmailMessageMeta {
  id: number;
  accountId: number;
  accountEmail?: string;
  accountDisplayName?: string;
  folderId: number;
  folderPath?: string;
  folderName?: string;
  specialUse?: SpecialUseFolder;
  uid: number;
  messageId: string | null;
  inReplyTo: string | null;
  subject: string;
  fromName: string | null;
  fromAddress: string;
  toAddresses: EmailAddress[];
  ccAddresses: EmailAddress[];
  bccAddresses: EmailAddress[];
  dateSent: string | null;
  dateReceived: string;
  snippet: string;
  hasAttachments: boolean;
  isRead: boolean;
  isStarred: boolean;
  sizeBytes: number;
}

export interface EmailAttachmentMeta {
  id: string;
  filename: string;
  contentType: string;
  size: number;
  contentId?: string;
  inline: boolean;
}

export interface EmailMessageDetail extends EmailMessageMeta {
  htmlSanitized: string | null;
  hasRemoteImages: boolean;
  textBody: string | null;
  referencesHeader: string | null;
  attachments: EmailAttachmentMeta[];
}

export interface EmailDraft {
  id: number;
  accountId: number;
  toAddresses: EmailAddress[];
  ccAddresses: EmailAddress[];
  bccAddresses: EmailAddress[];
  subject: string;
  bodyHtml: string;
  bodyText: string;
  inReplyTo: string | null;
  referencesHeader: string | null;
  updatedAt: string;
  createdAt: string;
}

export interface UserPreferences {
  defaultAccountId: number | null;
  defaultSignature: string;
  timezone: string;
  density: "compact" | "comfortable" | "spacious";
  theme: "light" | "dark" | "system";
  syncIntervalMinutes: number;
  blockRemoteImages: boolean;
}

export interface SessionInfo {
  id: number;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}
