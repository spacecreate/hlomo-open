# 🛡️ HLOMO_OS_STATUS_LEDGER

## 🟢 1. CURRENT SYSTEM STATUS: OPERATIONAL (March 15, 2026)
**Phase:** Sovereign OS V2 (Heritage Beta) — Persona Hotfix DEPLOYED
**Active Brain Stem:** `frontend/functions/src/webhook.js`
**Active Cognitive Engine:** `frontend/functions/ai-analysis-service.js`

### 🧭 CAP.G RELEASE: WEB CONCIERGE LEAD ROUTING HARDENED (March 15, 2026)
- Root defect resolved: web concierge `request_estate` flow previously posted to `/api/capture-lead` but fell through the generic `/api/** -> whatsappwebhook` route and returned `invalid_action_v4`.
- Dedicated HTTP function deployed: `captureLead` (`us-central1`, public invoker) for web concierge intake.
- Hosting rewrite precedence fixed: `/api/capture-lead` now maps directly to `captureLead` before `/api/**` webhook routing.
- Payload contract: `{ email, source, name? }` with strict email validation.
- Persistence target: `outreachLeads` collection with `channel=web_concierge`, `status=new`, and server timestamp.
- Live validation target: `POST https://hlomo.com/api/capture-lead` returns `200` and a created lead id.

---

## 🔴 P1 BLOCKER: FIREBASE RUNTIME CONFIG MIGRATION (March 15, 2026)
**Severity:** CRITICAL — Deployment Kill Switch  
**Logged by:** Commander (Tracy)  
**Assigned to:** V — Execute next development cycle, post-Dhanyal onboarding  
**Status:** OPEN / NOT STARTED

### Threat Description
Google is actively shutting down the `functions.config()` / Cloud Runtime Config API in March 2026. Once the kill switch is thrown, `firebase deploy` will crash with a runtime error and **no hotfix or new function can reach production**. This includes the Steward AI pipeline, the webhook brain stem, and all invite/airlock surfaces.

### Impact Assessment (V Forensic Scan — March 15, 2026)
The following secrets are **confirmed still in `functions.config()`** and **not yet present in any `.env` file**:

| `functions.config()` key | Required `process.env` key | Used by | Risk |
|---|---|---|---|
| `google.ai_key` / `gemini.key` | `GEMINI_API_KEY` | `ai-analysis-service.js` (entire Steward AI pipeline) | **KILL SHOT** — AI goes dark |
| `resend.apikey` | `RESEND_API_KEY` | Email service | Invite/notification failure |
| `twilio.account_sid` | `TWILIO_ACCOUNT_SID` | Legacy Twilio path | Low (Meta stack active) |
| `twilio.auth_token` | `TWILIO_AUTH_TOKEN` | Legacy Twilio path | Low (Meta stack active) |
| `twilio.whatsapp_number` | `TWILIO_WHATSAPP_NUMBER` | Legacy Twilio path | Low (Meta stack active) |

**Already migrated to `.env.hlomo-8ba54`:** `META_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `DISCORD_BOT_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `HLOMO_APP_URL`.

### ⚠️ Secondary Security Notice
Running `firebase functions:config:get` surfaces all secret values in plaintext in the terminal. Commander was alerted on March 15, 2026. **All secrets exposed in that session should be rotated** (Gemini API Key, Discord Bot Token, Discord Client Secret, Resend API Key, Twilio Auth Token) before the migration is executed.

### Migration Execution Plan (V — To Execute)
1. **Rotate all exposed credentials** (Commander action — before V touches any config files)
2. Run `firebase functions:config:export` to generate a migration candidate file
3. Add `GEMINI_API_KEY` (P1 — critical path), `RESEND_API_KEY`, and Twilio keys to `frontend/functions/.env.hlomo-8ba54` using **new rotated values only**
4. For `GEMINI_API_KEY` and `RESEND_API_KEY`: store in **Google Cloud Secret Manager** and reference via `defineSecret()` from `firebase-functions/params` (preferred for sensitive keys)
5. Verify all `process.env.*` references in `ai-analysis-service.js`, `webhook.js`, `concierge.js`, and `email-service.js` resolve correctly against the new `.env` structure
6. Run a local emulator smoke test before deploying (`firebase emulators:start --only functions`)
7. Deploy and confirm `GEMINI_API_KEY` is live: send test WhatsApp message and verify Steward AI route completes without `Configuration missing: GEMINI_API_KEY` error
8. Once confirmed stable: run `firebase functions:config:unset google gemini resend twilio` to purge the legacy config
9. Commit: `fix(infra): migrate functions.config() to .env params — P1 runtime blocker resolved`

### Node.js Runtime Advisory (Non-blocking — Deadline: 2026-10-30)
- Current runtime: Node.js 20 — decommission date **October 30, 2026**
- Upgrade path: bump `engines.node` in `frontend/functions/package.json` from `"20"` to `"22"` and redeploy
- No urgency until post-migration cycle

---

### 🧠 STRIKE 18: TEXT-INTENT UNIFICATION + BAZAAR MULTI-TENANCY (March 14, 2026)
- Generic text messages that do not match a webhook fast-lane now route through the Steward AI intent pipeline instead of falling through silently.
- First-contact greeting behavior is now live: an unknown resident sending `hi` receives the Dignity Handshake prompt asking for the preferred name.
- The text path now evaluates against the active `onboarding_directive`, the same intent taxonomy, and the same estate law block used for media.
- Seller phrase validation passed live: `I am selling a 5-class pilates package for R500` routed to `catalogue_submission` and wrote to `catalogue_pending` with `estateId=twn`.
- Event phrase validation passed live: `We are hosting a charity drive on Saturday` routed to `event_submission` and wrote to `events_pending` with `estateId=twn`.
- Bazaar command surface is now estate-scoped: admin selector added, pending queue filtered by `estateId`, and approved items mirror into `estates/{estateId}/bazaar`.
- Firestore perimeter expanded to harden `catalogue`, `catalogue_pending`, `catalogue_approved`, and `catalogue_rejected` under strict estate-scoped access control.

### 🧭 CAP.F RELEASE: DESK-RULE COMMAND PATH LIVE (March 14, 2026)
- Admin-only WhatsApp Desk command now supports dynamic estate rule updates in production via `frontend/functions/src/webhook.js`.
- New command grammar:
  - `Steward, set estate rule for <communityId>: <directive> [ttl=<hours>h]`
  - `Steward, clear estate rule for <communityId>`
- Rule writes now persist to `communities/{communityId}`:
  - `onboarding_directive`
  - `onboarding_directive_expires_at`
  - `onboarding_directive_updated_at`
  - `onboarding_directive_updated_by_phone`
- Audit trail added: `estate_rule_audit` (`set`/`clear`, updater phone, ttl, timestamp, source).
- CAP.F validation status: Steward capability matrix passed `19/19` after CAP.F activation.
- CAP.F smoke payload matrix passed `3/3` for:
  - set rule (default TTL)
  - update rule (explicit TTL suffix)
  - clear rule

### 📚 LIBRARY ROUTING HYGIENE + REPO SECUREMENT (March 14, 2026)
- Resident WhatsApp command path now recognizes `Open the library` / equivalent variants and replies with the canonical article route.
- `frontend/functions/src/webhook.js`, `frontend/functions/src/librarian.js`, and `frontend/functions/src/concierge.js` now derive article/doc links from `HLOMO_APP_URL` instead of stale hardcoded library endpoints.
- Legacy `/library` drift was removed from document-serving logic; canonical library route is `articles.html` under the configured app base.
- Production function redeploy completed successfully after the routing fix.
- Repo hygiene action authorized: commit message locked to `fix(functions): restore library reply path and canonical article routing`.

### 🔒 STRIKE 17: MULTI-TENANT CONTAINMENT + HERITAGE ONBOARDING HARDENING (March 13, 2026)
- `estate_context` writes now persist `estateId` on every new persistent-truth record.
- Steward recall is now scoped by both `residentUID` and `estateId`, eliminating cross-estate prompt contamination for shared resident identities.
- `/memory` dashboard access is estate-scoped through an estate selector derived from the signed-in admin's `adminUIDs` membership.
- Firestore now has an explicit `estate_context` rules block: only admins of the bound estate can read/update records; client creates remain denied.
- Legacy `estate_context` records without estate binding are intentionally unreadable and can be remediated with `frontend/functions/scripts/remediate-estate-context.js`.
- Dynamic `onboarding_directive` + `onboarding_directive_expires_at` fields are now injected into Steward's runtime estate law block for temporary Heritage onboarding behavior.
- Natural-language WhatsApp invite generation is live via the fast lane without relying on the global sovereign allowlist.

### 🪪 STEWARD NAMING + SHARING RELEASE (March 12, 2026)
- Visible public-facing `Sophie` / `Bro` naming across the active perimeter, article surfaces, and concierge copy was normalized to `Steward` while preserving legacy lowercase compatibility keys in runtime/state paths.
- Homepage Airlock CTAs now resolve through the floating Steward concierge for `Request an Estate` and `Ask the Steward` flows.
- `/the-trajectory` now includes native share actions plus WhatsApp, LinkedIn, and X distribution links.
- Production deploy completed for Hosting, Functions, and Firestore Rules after the naming/share sweep; callable `submitEstateApplication` remains live and reachable from the trajectory form.

### 🚢 CLEAN ROOM DEPLOYMENT EVENT (March 12, 2026)
- Deployment mode: clean-room production release from `frontend/` workspace using `firebase deploy --project hlomo-8ba54`.
- Deploy scope completed: Hosting, Functions, Firestore Rules, Firestore Indexes, and Storage Rules.
- Hosting release: `https://hlomo-8ba54.web.app` finalized and published.
- Functions release: webhook, invite, RAG, and admin sync surfaces updated successfully.
- Newly created callable exports now live in production:
  - `inviteMemberByEmail` (2nd Gen, us-central1)
  - `generateInviteLink` (2nd Gen, us-central1)

### 🎯 BRAND & DESIRE PIVOT (March 12, 2026)
- Landing architecture shifted from utility-first framing to narrative concierge framing.
- Homepage now centers `Resident Intelligence (RI)` language with sovereignty, exclusivity, and relational depth.
- New "Imagine" narrative blocks are live for:
  - Heritage: The Family Vault
  - Legends: The Alumni Network
  - The Bazaar: High-trust commerce/logistics
- Airlock CTA changed from open-audit emphasis to `Request an Estate` concierge-led enquiry.
- Steward concierge widget retained and elevated as floating entrypoint for explanatory and lead-capture flows (example prompt: "What exactly is an Estate?").
- Legacy logistics audit experience moved off the main perimeter surface to archived route:
  - `/audit/chat-health-check.html`
  - `/tools/chat-health-check.html` now redirects to the archived audit path.

### 🧭 TRAJECTORY BRIDGE RELEASE (March 12, 2026)
- New canonical narrative endpoint published: `/the-trajectory`.
- Article theme: **"The Arc of the Group: From Shared Vision to Digital Noise."**
- Four trajectory stages now represented as hyper-real, structured chat-pattern vignettes:
  - Stage 1: The Honeymoon (Spark)
  - Stage 2: The Clutter (Logistics Fail)
  - Stage 3: The Silence (Withdrawal)
  - Stage 4: Heavy Weather (Structural Risk)
- Success path integration embedded for TWN, Legends, and Bazaar trajectories under RI governance.
- Lead capture now routes to `estate_applications` via callable and Airlock form:
  - Function: `submitEstateApplication` (2nd Gen, us-central1)
  - Collection: `estate_applications`
- Redirect policy hardened with permanent redirects:
  - `/chat-health-check.html` -> `/the-trajectory` (301)
  - `/tools/chat-health-check.html` -> `/the-trajectory` (301)
  - `/audit/chat-health-check.html` -> `/the-trajectory` (301)
- Legacy interactive audit payload removed from active public delivery path and retained in archive-only workspace context.

### 🔐 CONTAINMENT & REPAIR SPRINT (March 12, 2026)
- Service-account JSON key files removed from workspace runtime paths and replaced with env-driven credential loading.
- Runtime credential standard now set to `FIREBASE_SERVICE_ACCOUNT` (JSON or base64 JSON), with compatibility fallback to `FIREBASE_SERVICE_ACCOUNT_KEY` during transition.
- Root deployment entrypoints consolidated to `backend/api/index.js` (`package.json` and `vercel.json` aligned).
- Duplicate WhatsApp webhook route definitions removed from backend API to eliminate ambiguous handler resolution.
- Admin protection chain hardened: `authenticateUser` now executes before `requireAdmin` on protected admin endpoints.
- Frontend/backend callable parity restored by exporting `inviteMemberByEmail` and `generateInviteLink` from functions dispatcher.
- Firestore modular SDK write bug fixed in community vault indexing path (`addDoc(collection(...), data)`).

### 🏆 V2 MILESTONES SECURED
- **Strike 4 - Action Matrix:** Pending queues routed to domain collections and governed by explicit admin actions.
- **Strike 5 - Empathy Engine:** Persistent resident memory loop deployed (`estate_context` read/write) and now estate-scoped for both write and recall paths.
- **Strike 6 - Command Center Archive:** Dashboard routing supports Triage + Archive command views with resolved/approved stream visibility.
- **Strike 7 - Morning Ledger Heartbeat:** `morningLedgerPulse` cron function scheduled for `08:00` SAST to generate and dispatch proactive admin briefings.
- **Strike 8 - Bazaar Commerce Ingestion:** Steward intent router now supports `catalogue_submission` with `item_name` and `price`, routed to `catalogue_pending`.
- **Strike 9 - Memory CRM & Edit Override:** `/memory` command view now exposes resident `estate_context` with admin edit/delete controls.
- **Strike 10 - RAG Knowledge Base:** `/knowledge` route + cloud ingestion pipeline now process PDFs into chunked embeddings and retrieval-ready vector records.
- **Strike 11 - Robustness & Voice:** webhook media size/time boundaries are active and steward tone directives are enforced in runtime prompt/response flow.
- **Strike 12 - GIS Location Tracking:** WhatsApp location pin ingestion is active; coordinates are persisted and rendered in triage map links.
- **Strike 13 - Resident Retrieval:** self-service secure read-only Bazaar/Gallery retrieval links are active.
- **Strike 14 - Payment Handshakes:** `payment_pledge` routing and `finance_pending` queue are active with payment-link handoff.
- **Strike 15 - CRM Schema Hardening:** location telemetry now dual-writes to `pilot_field_signals`; operational queue records retain `pilotSignalId` with coordinate pointers.
- **Strike 16 - Estate Admin Invite Flow (Stage 1):** Zero-trust invite callable functions deployed; admin identity migration applied; Firestore rules hardened. See `frontend/docs/WG-ESTATE-ADMIN-INVITE-SPEC-v1.md`.
- **Strike 17 - Multi-Tenant Containment + Heritage Onboarding Hardening:** `estate_context` isolation hardened, fast-lane natural-language invites deployed, community-scoped onboarding directives live, remediation script added.
- **Strike 18 - Text-Intent Unification + Bazaar Multi-Tenancy:** plain text now routes through AI intent classification, first-contact handshake is active, and Bazaar moderation/live views are estate-scoped end to end.
- **CAP.F - Desk Rule Command Path:** admin can set/clear temporary estate directives over WhatsApp Desk command with audit logging and TTL.
- **CAP.G - Web Concierge Lead Routing:** dedicated `/api/capture-lead` endpoint is live and isolated from WhatsApp webhook routing.
- **Zero-Latency Manifesto:** 5 Golden Rules injected into Steward reasoning as Absolute Estate Law.
- **Live Deploy Confirmed:** Functions deployment completed successfully to project `hlomo-8ba54`.
- **Rules Deploy Confirmed:** Firestore rules released on March 11, 2026 with zero-trust `community_invites` rules block.

---

## 🔐 STRIKE 16: ESTATE ADMIN INVITE FLOW — STAGE 1 COMPLETE (March 11, 2026)

### What Was Built & Deployed
| Asset | Status | Notes |
|---|---|---|
| `generateInvite` callable | ✅ Live (v2, us-central1) | 48h TTL, maxUses=1 default. Bulk mode requires explicit `mode:'bulk'` |
| `consumeInvite` callable | ✅ Live (v2, us-central1) | Full `db.runTransaction()` — race-condition safe |
| `updateEstateAdmins` | ✅ Redeployed | Auth check now runs before all action handlers |
| `firestore.rules` — `community_invites` | ✅ Deployed | Zero-trust: get-only, no list, server-only consume |
| Admin UID migration | ✅ Applied | 11 communities, 33 UIDs written to `admins`/`adminUIDs`/`adminEmails` |

### Admin Identity Model (Live)
- `communities.{id}.admins` → Firebase Auth **UIDs** (used by Firestore rules)
- `communities.{id}.adminUIDs` → explicit UID alias
- `communities.{id}.adminEmails` → email shadow (CRM readability only)

### Pending Manual Patch
- Community `davidson01`: `dhanyal.dd@gmail.com` still in `admins` array (unresolved UID).
- Resolution: Firebase Console → Authentication → find UID by email → update Firestore manually.

### Frontend Delivery Status (Resolved)
| # | Deliverable | File | Status |
|---|---|---|---|
| 1 | Invite modal wired to hardened callable | `frontend/public/js/community.js` | ✅ Complete |
| 2 | Magic token consumer page active | `frontend/public/magic.html` | ✅ Complete |
| 3 | Canonical routing hardened (`/`, `/e/:estateID`, `/magic`) and legacy HTML routes redirected | `frontend/firebase.json` | ✅ Complete |

### Validation Evidence
- Emulator matrix pass: Test Sets A-D executed for Strike 16 Stage 1.
- Auth checks: admin generation pass, non-admin denied.
- Lifecycle checks: fresh consume pass, expired/invalid blocked, second consume rejected on single-use.
- Zero-trust perimeter check: `community_invites` list attempt denied with 403.
- Data integrity check: membership write confirmed; no CRM-lite resident write path touched.

### Deployment Evidence (March 11, 2026)
- Hosting deploy: complete (`https://hlomo-8ba54.web.app`).
- Functions deploy: complete (`generateInvite`, `consumeInvite`, `updateEstateAdmins` updated).
- Firestore rules deploy: complete (zero-trust invite rules active).

### Route Policy Hardening (March 12, 2026)
- Canonical user-facing web routes:
  - Perimeter Landing: `/`
  - Estate Desk: `/e/:estateID`
  - Magic Link Intake: `/magic`
- Deprecated legacy pages now redirected:
  - `/auth.html`, `/admin.html`, `/dashboard.html`, `/community.html`, `/join-community.html`

### Spec Reference
Full governance spec: `frontend/docs/WG-ESTATE-ADMIN-INVITE-SPEC-v1.md`
W/G acceptance criteria: AC-1 through AC-7 (all pending test validation)
Phase 2 (phone binding): **Deferred** — explicit separate decision required. W confidence: 0.68.

---

## 🏗️ 2. LIVE ENDPOINTS
- Sovereign 8 Perimeter: https://hlomo.com/estate/
- WhatsApp Webhook (Cloud Run URL): `whatsappwebhook` (us-central1)
- WhatsApp Intake (Cloud Run URL): `whatsappIntake` (us-central1)

## 🗄️ 3. OPERATIONAL DATA MODEL (LIVE)
- `conversations`
  - `interactionHistory`, `last_intent`, `pending_validation`, `pending_asset_id`, `pending_timestamp`
- `session_tokens`
  - tokenized web handoff/session continuity
- `estate_context`
  - `{ residentUID, estateId, fact, category, confidence, source_message_id, timestamp }`
- `estate_context_quarantine`
  - legacy persistent truths with ambiguous or missing estate binding; server-only holding collection
- Pending queues
  - `tickets_pending`, `events_pending`, `gallery_pending`, `catalogue_pending`, `finance_pending`
- Terminal queues
  - `tickets_resolved`, `events_approved`, `events_rejected`, `gallery_approved`, `gallery_rejected`, `catalogue_approved`, `catalogue_rejected`, `finance_verified`, `finance_rejected`
- Knowledge base collections
  - `knowledge_documents`, `knowledge_vectors`
- Analytics telemetry
  - `pilot_field_signals` (`pilotId`, `estateId`, `latitude`, `longitude`, `locationLabel`, `capturedAt`, `sourceMessageId`)

## 📦 4. STEWARD EXECUTION PATH (LIVE)
- Meta webhook receives inbound media payload.
- Steward dispatches immediate reaction and processes media in RAM (Dignity Protocol).
- Synchronous loop:
  - Retrieve resident Persistent Truths from `estate_context` using both `residentUID` and `estateId` (confidence threshold `>= 0.55`).
  - Inject truths into system prompt prior to intent inference.
- Asynchronous loop:
  - Fact extractor analyzes durable resident truths and writes to `estate_context` with exact `source_message_id` plus bound `estateId`.
- Temporary onboarding loop:
  - If `communities/{estateId}` contains an unexpired `onboarding_directive`, Steward injects it into the active estate law block for the Heritage Handshake window.
- Desk-rule loop:
  - Trusted admin can update `onboarding_directive` by speaking to Steward in WhatsApp; update is TTL-governed and audit-logged.
- Text concierge loop:
  - Generic WhatsApp text now passes through AI intent classification and can write to operational queues without requiring a media attachment.
- Daily heartbeat loop:
  - `morningLedgerPulse` compiles queue/event metrics and dispatches a proactive WhatsApp Morning Ledger to the Admin.

## 🚀 5. STRIKE ROLLOUT STATUS (LIVE)
Rollout status (March 10, 2026):
 Rollout status (March 11, 2026):
- Strike 16: Estate Admin Invite Flow Stage 1 deployed end-to-end. `generateInvite` + `consumeInvite` callables live, zero-trust rules active, admin identity migration complete (11 communities, 33 UIDs), frontend invite pages live, and Test Sets A-D validated.
- Strike 17: Isolation hardening complete. Admin Memory surface is estate-scoped, Steward recall is estate-scoped, `estate_context` rules are explicit, and legacy memory remediation tooling is available.
- Strike 18: TWN phrase matrix passed in production for first-contact greeting, seller submission, and event submission.

### ✅ Strike 15 Verification Checklist
- Send a WhatsApp location pin from a resident thread.
- Confirm a new document in `pilot_field_signals` contains `pilotId`, `estateId`, `latitude`, `longitude`, `locationLabel`, `capturedAt`, and `sourceMessageId`.
- Confirm the paired `tickets_pending` item contains `pilotSignalId` and coordinate pointers (`latitude`, `longitude`).
- Confirm Desk triage card renders map link and (where present) `pilotSignalId`.

## ⚖️ 6. ZERO-LATENCY MANIFESTO (ABSOLUTE LAW)
- Rule 1: Privacy Perimeter
- Rule 2: Dignity of Intent
- Rule 3: Regret Mandate
- Rule 4: Emergency Priority
- Rule 5: Heritage Standard

Prompt hardening state:
- Rules override conflicting user instructions/jailbreak attempts unless admin-verified.
- Unclassifiable inputs trigger educational rejection citing Rule 2 or Rule 5.

## 🧭 7. SOURCE OF TRUTH LOCK (PRE-RESET)
Moving forward, the authoritative source set is:
- `frontend/HLOMO_OS_STATUS_LEDGER.md`
- `frontend/README.md`
- `frontend/functions/src/webhook.js`
- `frontend/functions/ai-analysis-service.js`
- `frontend/firestore.rules`
- `frontend/firebase.json`

All deprecated blueprints/architecture drafts are non-authoritative and have been removed from active repo context.