# Arche Mailbox

A self-hosted multi-inbox email workspace built for [Arche Technologies](https://archetechnologies.online) to consolidate domain mailboxes (`hello@`, `noreply@`, and custom IMAP/SMTP accounts) behind a single fast interface.

Roundcube gets the job done for one mailbox at a time, and hosted webmail providers want monthly per-seat fees or full DNS lock-in. Arche Mailbox sits directly on top of standard IMAP/SMTP and MariaDB instead—giving us a unified inbox, shared security boundaries, and full ownership of our mail data while running inside the footprint of a single Node.js application on Namecheap Stellar shared hosting.

---

## Interface Overview

### Unified Workspace (Light & Dark)

A three-pane layout separates mailbox navigation, message scanning, and reading into distinct visual surfaces. Both themes share a custom `GradientASCII` shader backdrop on the sidebar while keeping the reading surface quiet and legible.

![Arche Mailbox Unified Inbox in Light Mode](docs/screenshots/workspace-light.png)

![Arche Mailbox Unified Inbox in Dark Mode](docs/screenshots/workspace-dark.png)

### Notion-Style Block Composer (Lexical)

Replaced native `contentEditable` / `document.execCommand` behavior with a Lexical editor supporting `/` slash-command block insertion, live Markdown shortcuts (`#`, `##`, `>`, `-`, `1.`, inline code, dividers), undo/redo history, draft autosave, and automatic attachment handling.

![Arche Mailbox Compose Modal with Lexical Editor](docs/screenshots/compose-editor.png)

### Multi-Account Management

Accounts connect over TLS/STARTTLS using per-user encrypted credentials and can be tested, set as default sender, or toggled independently without leaving the workspace.

![Arche Mailbox Settings — Connected Email Accounts](docs/screenshots/settings-accounts.png)

### Authentication Gateway

Session authentication sits behind a frosted glass shell with live theme switching and password visibility controls.

![Arche Mailbox Login Page in Dark Mode](docs/screenshots/login-dark.png)

![Arche Mailbox Login Page in Light Mode](docs/screenshots/login-light.png)

---

## Architecture & Engineering Decisions

### 1. Sub-200ms Message Loading Over Cold IMAP
Fetching full MIME payloads directly from IMAP on every click takes 4.5–6 seconds per open because each request negotiates TLS, authenticates, selects the mailbox, and downloads attachments. To make navigation feel instantaneous without turning the app into an offline-only clone, message bodies pass through three layers:

- **Client memory cache + hover prefetch:** Clicking an already-viewed message renders immediately with zero network round-trips. Hovering a row fires a non-mutating `?prefetch=true` fetch that populates the cache without clearing unread badges prematurely.
- **Server LRU + MariaDB body cache:** Parsed HTML, plain text, `References` headers, and attachment metadata are persisted in `email_message_bodies` on first read (and backed by a 200-entry in-memory LRU). Subsequent opens skip IMAP entirely and re-run `sanitize-html` in ~1 ms—meaning toggling `"Load remote images"` also happens without hitting the mail server.
- **Non-blocking flag writes:** Marking a message read updates local UI and MariaDB immediately while syncing `\Seen` back to the IMAP folder asynchronously.

### 2. Polling Built for Phusion Passenger
On shared cPanel hosting, Node.js runs behind Apache and Phusion Passenger, which aggressively recycles idle worker processes and drops long-lived sockets. Maintaining persistent IMAP `IDLE` connections or browser WebSockets per mailbox isn't dependable under those constraints.

Instead, the workspace uses incremental IMAP UID synchronization (`ImapFlow`) anchored by `UIDVALIDITY` checks, paired with visibility-aware active-tab polling (every 30s while the tab is focused, plus immediate check on window focus). Cooldown windows are calculated directly inside MariaDB (`TIMESTAMPDIFF` against `NOW()`) rather than in Node.js memory so UTC/local clock offsets between the Node runtime and the database server can never pin accounts in a stale cooldown state.

### 3. Security Model & HTML Email Isolation
Email is untrusted input by definition. Every boundary treats it accordingly:

- **Untrusted HTML containment:** Incoming HTML is stripped server-side via `sanitize-html` (removing scripts, inline handlers, and unsafe URI schemes, while rewriting `cid:` references and blocking remote tracking pixels by default), then rendered inside a sandboxed `iframe` without script execution privileges.
- **Safe attachment streaming:** Downloads pass ownership verification against the authenticated user, include `X-Content-Type-Options: nosniff`, and force `Content-Disposition: attachment` on active vector/markup types such as `image/svg+xml`.
- **Credential storage & sessions:** Account IMAP/SMTP passwords are encrypted at rest using `AES-256-GCM` with unique 12-byte IVs and authentication tags. Workspace logins use `scrypt` with per-user salts, `timingSafeEqual` verification, IP rate-limiting, `HttpOnly`/`SameSite=Lax`/`Secure` session cookies stored as `HMAC-SHA256` hashes, and Origin/Fetch-Site CSRF validation on all state-changing routes.

### 4. Outgoing Deliverability Hygiene
Raw `Nodemailer` defaults on local or containerized hosts leak machine hostnames in `EHLO` and `Message-ID` headers and emit HTML-only MIME envelopes (`MIME_HTML_ONLY`), both common spam triggers. The outbound pipeline explicitly binds the sender's domain to the SMTP transport `name` and generated `Message-ID`, wraps fragments in a valid HTML5 document, and automatically synthesizes a clean `text/plain` `multipart/alternative` part alongside HTML—paired with aligned `SPF`, `DKIM`, `DMARC`, and `PTR` DNS records.

---

## Stack Summary

- **Framework:** Next.js 16 (App Router, Turbopack, standalone output) + React 19 + TypeScript
- **Database:** MariaDB / MySQL via `mysql2` parameterized queries
- **Mail Protocols:** `ImapFlow` (sync, flags, move/expunge, attachment streaming) + `Nodemailer` (SMTP dispatch + `MailComposer` Sent-folder append)
- **Editor & UI:** Lexical (`@lexical/react`, `@lexical/markdown`, `@lexical/html`), React Aria Components, BoardUI semantic token system, Tailwind CSS v4
- **Sanitization:** `sanitize-html` + `mailparser`
