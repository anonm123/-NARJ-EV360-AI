# NARJ Founder Control Center

*Executive Intelligence & Operations Management*: the founder-only admin panel, served at `/kurucu`.

> This document contains no secret values (keys, codes, e-mail addresses). Those live only in the Render environment variables.

## 1. Access model

| Layer | Implementation |
|---|---|
| Identity | `User.founderAt`. It is set only through the setup mechanism (`/panel/yonetici-kurulum` plus `NARJ_ADMIN_SETUP_CODE`) and only while no founder exists. If `NARJ_FOUNDER_EMAIL` is set, only that account can become founder. No screen can assign the founder role. |
| Server check | `requireFounder()` runs in every `/kurucu` layout, every page (`loadDb`), every server action and `/api/kurucu/export`. Anyone else gets a **404**, so the existence of the URL is never confirmed, and each attempt is written to the security log (`founder_denied`). |
| 2FA | The founder account cannot open the panel without TOTP. Login takes a password plus a code. |
| Re-authentication for critical actions | Settings changes, rollback, restoring a backup, deleting users, tickets, CRM records or ledger entries, and sending an announcement to everyone or a campaign announcement all require a fresh TOTP code (`/kurucu/dogrula`). The confirmation is valid for 10 minutes and is bound to the session. |
| Confirmation text | Announcements require typing `GÖNDER`. A restore requires `GERİ YÜKLE <gün>`. Deleting a user requires the user's e-mail address. |
| Extra admins | `NARJ_ALLOW_EXTRA_ADMINS=1` is off by default, so no new "admin" role can be granted. |
| Session control | `/kurucu/guvenlik` lists active sessions, can terminate a single one or "all others", and shows failed and suspicious login events. |
| Alerts | 5 failed logins within 15 minutes produces a suspicious-login alert. A privileged login from a new network produces a critical alert. 3 failed re-authentications within 15 minutes produces a critical alert. |

## 2. Modules

| Route | Contents | Data source |
|---|---|---|
| `/kurucu` | Users, active now, DAU/WAU/MAU, sign-ups and growth, messages, errors, API status, 30-day chart | Real records and anonymous daily counters |
| `/kurucu/gelen-kutusu` | Messages in 10 categories, filters, replies (delivered to the user's inbox), status, priority, history | `tickets` |
| `/kurucu/kullanicilar` | Search, filter, details, suspend/reactivate, delete, sessions | `users` (no password hash or 2FA key is ever read) |
| `/kurucu/crm` | Operator, investor and partner records, conversation history, follow-up dates, early-access transfers | `crm` (notes encrypted with AES-256-GCM when `NARJ_DATA_KEY` is set) |
| `/kurucu/duyurular` | Draft → preview → confirm, targeting, scheduling, delivery and read counts | `announcements` |
| `/kurucu/analitik` | Searches, zero-result searches, screens, cities, operators, hourly load, API endpoints | `metrics` (anonymous) |
| `/kurucu/ai` | Rule-based recommendations, each showing the evidence it is based on | No LLM; data does not leave the server |
| `/kurucu/finans` | Real status of revenue models (all inactive) and manually entered income/expense records | `ledger` (no bank or card data) |
| `/kurucu/istasyonlar` | Station and operator views from public data only | `metrics` |
| `/kurucu/uyarilar` | In-panel alerts and per-category toggles | `alerts` |
| `/kurucu/sistem` | Maintenance mode, feature flags, minimum app version, history and rollback, backups, error log, server status | `config`, `configHistory`, `errors` |
| `/kurucu/guvenlik` | Security checklist, sessions, security events, audit log | `security`, `audit` |
| `/kurucu/rapor` | Printable report and PDF | All of the above |

CSV export: `/api/kurucu/export?type=users|tickets|crm|ledger|security|analytics`. It is founder-only and every export is written to the audit log.

## 3. User side

- **Web:** the `/iletisim#mesaj` form, Panel → Mesajlarım (thread and reply), and a commercial-message consent toggle in Panel → Profil.
- **Mobile:** "Kurucuya Ulaş & Destek" (`/destek`), "Mesajlarım" (`/mesajlar`), a bakım/minimum-sürüm banner, and an **opt-in** anonymous usage-statistics toggle that is off by default (Menu → Gizlilik tercihleri).
- **Mobile API:** `POST /api/mobile/v1/tickets`, `GET /inbox`, `POST /inbox/read`, `POST /tickets/:id/reply`, `POST /me/consent`, `GET /config`, `POST /events`.

## 4. Data minimization and retention

- IP addresses are not stored. The system keeps an HMAC pseudonym (`ipHash`) derived with a random server salt. Only the browser or app family is recorded.
- Analytics are daily totals. Terms that look like an e-mail address, phone number or licence plate are dropped. Active-user lists are kept for 35 days, counters for 90 days and security events for 90 days.
- Deleting an account (`purgeUserData`) deletes tickets, anonymizes CRM and security records, and clears announcement and analytics references.

## 5. Known limits (honest status)

| Topic | Status |
|---|---|
| Persistent database | **Not connected in production** (file storage). Every redeploy wipes all data, including the founder account. A free Upstash Redis instance is required (`KV_REST_API_URL`, `KV_REST_API_TOKEN`). |
| Scale | The whole database is loaded into memory as JSON. This is suitable for thousands of users. Millions of users would need a migration to Postgres. |
| E-mail / push | Not connected. Replies and announcements arrive only in the in-app inbox, and visitors who are not logged in are answered manually via `mailto`. |
| E-mail verification | Not implemented. All addresses are shown as "doğrulanmadı" (unverified). |
| Founder AI | Rule-based only. Connecting an LLM requires a paid service and approval. |
| Payment / revenue | No payment infrastructure exists, so no revenue is shown as real. |
| Station live data | No official operator integration exists. Only public data is used. |

## 6. Tests

- `tests/unit/founder.test.ts`: metrics, priority, sorting, config diff, finance and AI rules.
- `tests/e2e/founder.mjs` (71 checks, password reset included):
  - Normal users and visitors get 404 everywhere.
  - A wrong setup code cannot escalate privileges.
  - 2FA is mandatory.
  - Critical changes require re-authentication.
  - A wrong code or wrong confirmation text is rejected.
  - Messages and replies flow end to end.
  - Announcements reach the mobile inbox.
  - Rollback works.
  - No password hash or key leaks into the pages.
  - No horizontal overflow at mobile width.
- Run against a **clean** data directory:
  ```
  NARJ_DATA_DIR=$(mktemp -d) NARJ_ADMIN_SETUP_CODE=<test-kodu> npm start &
  BASE_URL=http://localhost:3000 SETUP_CODE=<test-kodu> node tests/e2e/founder.mjs
  ```

## Password reset ("Şifremi unuttum")

No email service is used, so no message is sent automatically.

1. The user opens `/sifremi-unuttum` (web login link, or "Parolamı unuttum" in the app) and enters an email.
   - The response is always the same, so it never reveals whether an account exists.
   - Requests are rate-limited per IP, and only one request per email address per 24 hours is accepted.
2. A "Parola sıfırlama talebi" ticket appears in **Gelen kutusu** with high priority, and an alert is raised.
3. The founder opens the ticket, or **Kullanıcılar → user**, and clicks **"Parola sıfırlama bağlantısı oluştur"**.
   - This requires sudo re-authentication.
   - The link is shown once, stays valid for 2 hours and works only once. Only its SHA-256 hash is stored.
4. The founder sends the link to the account's email address (Copy or "E-postayla gönder" opens the founder's own mail client).
5. The user sets a new password at `/parola-sifirla`.
   - All of that user's web and mobile sessions are revoked.
   - 2FA stays enabled if it was on.
   - A `password_reset` security event is recorded.
   - Related tickets are marked solved.
6. Founder accounts cannot be reset through a link.

The early-access ("Erken erişim") form writes to **CRM → Erken erişim**, not Gelen kutusu. Gelen kutusu shows a banner with the count and a link to it.
