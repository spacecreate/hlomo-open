# HLOMO Project README

Welcome to the HLOMO codebase. This document is your authoritative starting point for understanding, developing, deploying, and collaborating on this project. Please read it thoroughly before making any changes or onboarding new contributors.

## Current Status (2026-03-14)
- Platform State: Sovereign OS V2 (Heritage Beta) — Strike 17 Isolation Hardening Complete
- Runtime: Firebase Cloud Functions (Node.js, CommonJS)
- Canonical Web Routes (2026-03-12 hardening):
   - Estate Desk: `/e/:estateID`
   - Perimeter Landing: `/`
   - Magic token handoff: `/magic`
   - Legacy HTML routes (`/auth.html`, `/dashboard.html`, `/community.html`, `/join-community.html`) are deprecated and redirected.
- Core Baseline: React Action Matrix Dashboard + expanded Firestore Rules + dual-loop Steward engine
- Active Strike State: Strikes 6 through 17 integrated (Archive visibility, Morning Ledger heartbeat, Bazaar ingestion, Memory CRM, RAG, webhook armor + tone, GIS tracking, resident retrieval links, payment handshakes, CRM schema hardening, multi-tenant memory isolation, natural-language invites, and dynamic onboarding directives)
- Strike 16 (Stage 1): Estate Admin Invite Flow — backend + frontend deployed, test matrix A-D passed
- Strike 17: Multi-tenant containment complete — `estate_context` now writes and recalls by `estateId`, `/memory` is estate-scoped, onboarding directives are dynamic per estate, and WhatsApp natural-language invite generation is live
- March 14 routing hygiene: Steward now answers `Open the library` via WhatsApp, document routing uses `HLOMO_APP_URL` as the canonical base, and legacy `/library` drift has been removed from function surfaces
- Strike 18: Text-first concierge routing is live. Generic WhatsApp text now flows through the AI intent pipeline, first-contact greetings trigger the Dignity Handshake, and Bazaar moderation is estate-scoped in both UI and rules.
- CAP.F: Admin Desk rule updates are live. Trusted admins can now set or clear temporary estate directives directly via WhatsApp command with TTL and audit logging.
- CAP.G: Web Concierge lead capture is now isolated on a dedicated endpoint. `/api/capture-lead` routes to `captureLead` and writes validated enquiries to `outreachLeads` without falling through WhatsApp webhook intent logic.

### V2 Capability Summary
- Persistent Resident Memory:
   - `estate_context` memory store for durable resident truths
   - Synchronous memory retrieval into Steward prompt context
   - Estate-scoped memory writes and recall using `estateId`
   - Legacy memory remediation path via `functions/scripts/remediate-estate-context.js`
- Automated Rules Enforcement:
   - Zero-Latency Manifesto prompt hardening (5 Golden Rules)
   - Absolute rule override lock against conflicting/jailbreak instructions unless admin-verified
   - Educational rejection path for unclassifiable inputs (Rule 2 / Rule 5)
   - Firestore rules now explicitly quarantine legacy `estate_context` records without estate binding
- Queue Management:
   - Action Matrix operational model for pending-to-terminal queue migration
   - Standardized flow from `_pending` to `_resolved`, `_approved`, `_rejected`
- Multi-View Command Center:
   - React dashboard routing with `Triage`, `Archive`, `Bazaar`, `Memory`, and `Knowledge` views for admin operations
   - Archive visibility across resolved and approved workflows
- Proactive Morning Ledger:
   - Scheduled cloud function `morningLedgerPulse` at `08:00` SAST (`Africa/Johannesburg`)
   - Daily admin WhatsApp briefing generated from live queue and approved-event metrics
- Bazaar & Commerce Ingestion:
   - Steward intent expansion to `catalogue_submission`
   - Structured extraction of `item_name` and `price`
   - Routing to `catalogue_pending` with dashboard approve/reject terminal flow
- Memory CRM & Edit Override:
   - `/memory` dashboard view for admin oversight of `estate_context`
   - Live correction path with `updateDoc`/`deleteDoc` to overwrite or purge incorrect persistent truths
   - Estate selector + estate-scoped Firestore query prevent cross-estate admin visibility
- RAG Knowledge Base:
   - `/knowledge` dashboard route for PDF upload and retrieval testing
   - Cloud ingestion pipeline (`queueKnowledgeIngestion`, `ingestKnowledgePdf`) for PDF extraction, chunking, and embedding storage
   - Retrieval callable (`askKnowledgeBase`) that ranks estate-scoped vectors and returns source-grounded answers with citations

- Estate Admin Invite Flow (Strike 16 — Stage 1):
   - `generateInvite` callable: server-verified admin check, 48h TTL, `maxUses=1` default, bulk mode requires explicit flag
   - `consumeInvite` callable: full `db.runTransaction()` for race-condition-safe token consumption and membership write
   - `updateEstateAdmins`: hardened auth gate, dual-writes `admins` (UIDs) + `adminUIDs` + `adminEmails`
   - `community_invites` Firestore rules: zero-trust (get-only, no list, server-only consume)
    - Admin identity migration: 33 UIDs written across 11 communities
    - Frontend delivery complete:
       - `public/js/community.js` invite modal wired to `generateInvite`
       - Magic-link entrypoint active at `public/magic.html`
       - Legacy auth/join HTML files retired in favour of perimeter + token flow
    - Validation complete: emulator-backed Test Sets A-D passed, including zero-trust list denial (`community_invites` query -> 403)
    - Production deployment complete: Hosting, Functions, and Firestore Rules deployed on 2026-03-11
   - Governance spec: `frontend/docs/WG-ESTATE-ADMIN-INVITE-SPEC-v1.md`

- Strike 17 — Isolation + Heritage Onboarding Hardening:
   - `estate_context` writes now include `estateId` and Steward recall is filtered by both `residentUID` and `estateId`
   - Firestore rules explicitly gate `estate_context` reads/updates to admins of the bound estate only
   - Legacy `estate_context` records without `estateId` are intentionally unreadable until remediated or quarantined
   - WhatsApp natural-language invites now resolve through `Steward, generate an invite link for my sister` style commands
   - Community-scoped `onboarding_directive` and `onboarding_directive_expires_at` fields can temporarily shape the Heritage Handshake

### Strike 12-16 Rollout (Live)
- Strike 12: WhatsApp `location` payloads are ingested into maintenance triage with map coordinates surfaced in dashboard cards.
- Strike 13: Resident self-service secure-link handshake for Bazaar/Gallery is active for scoped read-only retrieval flows.
- Strike 14: Payment handshake keyword routing and `payment_pledge` intent path are active with `finance_pending` queue writes and payment-link follow-up.
- Strike 15: CRM schema hardening is live. Location telemetry is dual-written to `pilot_field_signals` while operational queues retain a clean one-way link (`pilotSignalId`) plus coordinate pointers (`latitude`, `longitude`) for Desk operations.
- Pilot patch (March 10): Uncaptioned and captioned image/video submissions are accepted into Gallery routing by policy; Steward requests caption follow-up when metadata is missing.

- Strike 16 (March 11): `generateInvite` + `consumeInvite` callables deployed. Zero-trust `community_invites` rules live. Admin identity migration applied. Invite callsite wiring active and legacy auth/join pages retired.

### Strike 17 Rollout (Live)
- Strike 17 (March 13): Multi-tenant containment hardened. `estate_context` now stores `estateId`, Steward recall is estate-scoped, `/memory` queries are estate-scoped, dynamic onboarding directives are live, and WhatsApp natural-language invite generation is active.
- Remediation utility added: `frontend/functions/scripts/remediate-estate-context.js` backfills legacy estate bindings where determinable and quarantines ambiguous records.
- Strike 17 follow-through (March 14): library routing fix merged into the active production line. `webhook.js`, `librarian.js`, and `concierge.js` now resolve article/doc links from `HLOMO_APP_URL`, and the resident phrase `Open the library` returns the canonical article surface.

### Strike 18 Rollout (Live)
- Strike 18 (March 14): generic text messages that do not hit a fast-lane are now routed through the same AI intent classifier used for media.
- First-contact greeting flow is now active: an unknown resident sending `hi` receives the Dignity Handshake asking for the preferred name instead of silence.
- Seller text routing is now validated live: `I am selling a 5-class pilates package for R500` writes to `catalogue_pending` with `estateId` binding.
- Event text routing is now validated live: `We are hosting a charity drive on Saturday` writes to `events_pending` with `estateId` binding.
- Bazaar command surface is now estate-scoped through a selector UI and reads from both `catalogue_pending` and `estates/{estateId}/bazaar` using estate filters.
- Firestore rules now explicitly harden `catalogue`, `catalogue_pending`, `catalogue_approved`, and `catalogue_rejected` for strict multi-tenant estate boundaries.

### CAP.F Rollout (Live)
- Admin-only WhatsApp Desk command path can now update or clear per-estate `onboarding_directive` values without dashboard intervention.
- Command forms:
   - `Steward, set estate rule for <communityId>: <directive> [ttl=<hours>h]`
   - `Steward, clear estate rule for <communityId>`
- Rule changes are persisted in `communities/{communityId}` with expiry metadata and updater phone attribution.
- Audit stream writes to `estate_rule_audit` for both set and clear actions.
- Validation completed:
   - Steward capability matrix: `19/19` pass.
   - CAP.F smoke payload matrix: `3/3` pass.

### CAP.G Rollout (Live)
- Dedicated web lead endpoint added: `captureLead` (2nd Gen, `us-central1`, public invoker).
- Hosting rewrite hardening: `/api/capture-lead` now resolves directly to `captureLead` before the generic `/api/**` webhook rewrite.
- Concierge CTA flow now lands in `outreachLeads` with strict email validation and stable JSON responses for widget UX.

### Data and Rules Notes (March 11, 2026)
- Firestore rules deployment completed for `hlomo-8ba54` with explicit access controls for `pilot_field_signals`, `finance_pending`, `finance_verified`, and `finance_rejected`.
- Operational and analytics separation is now explicit:
   - Analytics stream: `pilot_field_signals` (field telemetry)
   - Operational queues: `tickets_pending` and peer Desk queues using linked signal identifiers

### Data and Rules Notes (March 13, 2026)
- `estate_context` now has explicit Firestore rules. Client reads and admin edits require a valid `estateId` and estate-admin membership.
- Legacy `estate_context` records without `estateId` are denied at the rule layer until remediated.
- Steward server recall now requires both `residentUID` and `estateId`, eliminating cross-estate prompt contamination for shared phone identities.

### Strike 15 Verification Checklist
- Send a WhatsApp location pin from a resident thread.
- Confirm a new `pilot_field_signals` document is created with `pilotId`, `estateId`, `latitude`, `longitude`, `locationLabel`, `capturedAt`, `sourceMessageId`.
- Confirm linked queue record in `tickets_pending` includes `pilotSignalId` and coordinate pointers (`latitude`, `longitude`).
- Confirm dashboard triage card displays map link and, where available, `pilotSignalId`.

## Reference Update (2026-02-10)

Reference pack moved to docs for clarity and onboarding focus.
- Commercial update summary: `docs/reference-update-2026-02-10.md`
- Advisory board draft: `back-office/advisory-board-letter.html`


## Table of Contents
1. [Project Overview](#project-overview)
2. [Key Principles](#key-principles)
3. [Directory Structure](#directory-structure)
4. [Getting Started](#getting-started)
5. [Development & DevOps](#development--devops)
6. [Deployment](#deployment)
7. [Commercial & Product Context](#commercial--product-context)
8. [Marketing & Communication](#marketing--communication)
9. [Content & Documentation](#content--documentation)
10. [Project Hygiene & Legacy](#project-hygiene--legacy)
11. [Contributing](#contributing)
12. [Contact & Support](#contact--support)

---

## Project Overview
HLOMO is a modular, community-driven platform for sovereign estate management. Core features as of 2026-03-10:
- Multi-tenant SPA with deep routing and persona theming (TWN/Steward, Legends/Steward, Civitas/Steward)
- Intake Airlock: WhatsApp webhook (Meta WABA) for forwarding, media intake, and persona-based storage routing
- Incinerator Protocol: Callable Cloud Function for recursive estate data deletion and audit hash logging
- Meta Verification: Webhook supports GET handshake for WABA provisioning
- Storage Partitioning: All estate content routed to /communities/[estateID]/vault/
- Anti-Flicker Shield: Atomic CSS variable injection for instant theming
- Internal QA: architecture-gallery.html for perimeter and persona review
- Steward V2 Memory Loop: synchronous `estate_context` retrieval + asynchronous fact extraction writeback
- Steward Isolation Hardening: resident-memory recall is now estate-scoped and the admin Memory surface is bound to a selected estate only
- Prompt Hardening: 5 Golden Rules injected as absolute estate law with emergency and dignity guardrails
- Action Matrix: structured queue governance for pending, approved, resolved, and rejected workflows
- GIS-to-CRM telemetry bridge: location signals written to `pilot_field_signals` and linked into queue records via `pilotSignalId`
- Payment queue expansion: `finance_pending` -> `finance_verified` / `finance_rejected`
See `docs/reference-update-2026-02-10.md` for current technical and product context.

## Key Principles
- **Security & Privacy:** User data is protected by design. All code and processes are reviewed for compliance and safety.
- **Transparency:** All major changes are documented in `docs/` and the status ledger.
- **Scalability:** The architecture supports growth in users, features, and integrations.
- **Community:** Collaboration and open communication are core values.

## Directory Structure
- `/functions` — Cloud Functions (Node.js backend, Firebase Admin SDK)
- `/public` — Static frontend assets
- `/src` — Source code for frontend (if applicable)
- `/archive` & `/functions/_archive/v1_legacy` — Legacy scripts and documentation
- `/docs` — Additional documentation
- `/data` — Data assets and test data
- `HLOMO_OS_STATUS_LEDGER.md` — Live operational ledger

## Getting Started
1. **Clone the repository:**
   ```sh
   git clone <repo-url>
   ```
2. **Install dependencies:**
   ```sh
   cd frontend/functions
   npm install
   ```
3. **Configure Firebase:**
   - Ensure you have access to the correct Firebase project.
   - Set `FIREBASE_SERVICE_ACCOUNT` (JSON or base64-encoded JSON) or configure `GOOGLE_APPLICATION_CREDENTIALS`.
   - Review and update `.env` files as needed.
4. **Read `HLOMO_OS_STATUS_LEDGER.md` and this README** before making any changes.

## Development & DevOps
- **Local Development:** Use Firebase Emulator Suite for safe local testing.
- **Scripts:** Migration, verification, and purge scripts are in `/functions`.
- **Legacy Scripts:** All pre-v2.1 scripts are archived in `/functions/_archive/v1_legacy`.
- **Testing:** Use the provided test tasks and scripts to validate changes.
- **Version Control:** Commit messages must be clear and reference relevant issues or features.

## Deployment
- **Production Deployments:** Use Firebase CLI. Ensure all tests pass and hygiene checks are complete.
- **Rollback & Recovery:** Use git history and Firebase release history for rollback procedures.
- **Environment Variables:** Managed via `.env` files and Firebase config.
- **Canonical URL Base:** `HLOMO_APP_URL` is the source of truth for WhatsApp-delivered library/doc links. Do not hardcode `https://hlomo.com/articles.html` into function reply paths.

## Latest Validation (2026-03-14)
- TWN live-fire matrix executed successfully against production.
- First contact: unknown number sending `hi` triggered the Dignity Handshake prompt asking for the preferred name.
- Seller phrase: routed to `catalogue_submission` and persisted in `catalogue_pending` with `estateId=twn`.
- Event phrase: routed to `event_submission` and persisted in `events_pending` with `estateId=twn`.
- CAP.F command path: set/update/clear estate rule smoke payloads passed and command handler is live in production webhook.

## Commercial & Product Context
- **Mission:** HLOMO aims to empower communities with secure, scalable digital infrastructure.
- **Stakeholders:** Includes developers, community managers, commercial partners, and end-users.
- **Product Roadmap:** See `/docs` and `HLOMO_OS_STATUS_LEDGER.md` for current and planned features.

## Marketing & Communication
- **Brand Voice:** Transparent, inclusive, and empowering.
- **Key Channels:** Documentation, community forums, and direct stakeholder engagement.
- **Onboarding:** New users and contributors should start with this README and the status ledger.

## Content & Documentation
- **Documentation Standards:** All new features and changes must be documented in `/docs` and reflected in the ledger.
- **Content Creation:** Keep content concise, operational, and directly tied to deployable surfaces.

## Project Hygiene & Legacy
- **Route Hygiene:** Canonical web entrypoints are `/`, `/e/:estateID`, and `/magic`; deprecated legacy HTML routes are redirected.
- **Legacy Code:** All scripts and files pre-dating v2.1 "Airlock" are archived in `/functions/_archive/v1_legacy`.
- **Ledger:** `HLOMO_OS_STATUS_LEDGER.md` tracks system architecture and major changes.

## Contributing
- **How to Contribute:**
  - Fork the repo and create a feature branch.
  - Follow the hygiene and documentation standards.
  - Submit a pull request with a clear description.
- **Code of Conduct:** Be respectful, constructive, and collaborative.

## Contact & Support
- **Primary Contact:** tracy@hlomo.com
- **Support Channels:** WhatsApp pilot support desk + tracy@hlomo.com
- **Emergency Procedures:** Follow incident workflow documented in the status ledger and team runbooks in `docs/`.

---

*This README is a living document. All contributors are responsible for keeping it up to date and accurate. For any questions or clarifications, consult the hygiene guide or contact the project lead.*

---

## WhatsApp Sovereign Handshake: Variable Mapping Registry & Routing Schema (v2.6.0)

### Variable Mapping Registry

**Template:** `sovereign_handshake`

- `name` (Body param 1): Resident's name (string)
- `estateName` (Body param 2): Estate or community name (string)
- `buttonSlug` (Button param): Always "manifesto" (string, triggers doc link)

**Format Example:**
```json
{
   "name": "Gary",
   "estateName": "Class of '86",
   "buttonSlug": "manifesto"
}
```
*All variables must be present and mapped in order for Meta API compliance.*

### Webhook Routing Schema

**Inbound Keywords & Routing:**
- `"manifesto"` → `librarian.issueGreeting(sender, "Hlomo Pilot")` (Steward: Chief of Staff greeting)
- `"help"` or `"help checking in"` → `librarian.offerHelp(sender)` (Steward: Onboarding help)
- `Forwarded Messages` → `librarian.acknowledgeArchive(sender)` (Steward: Archive acknowledgment)

**Location:**
- Routing logic: `functions/src/webhook.js`
- Steward's response functions: `functions/src/librarian.js`

### Conversation Ledger

Every inbound WhatsApp text from a pilot is appended to the `interactions` array in their `outreachLeads` Firestore document, creating a heritage of their journey.

---
