# WG Implementation Spec: Estate Admin Invite Flow (v1)

Owner: V
Date: 2026-03-11
Status: Draft for W/G Review
Scope: Enable estate admins to invite members into existing estates without adding residents to Master CRM-lite.

## 1) Executive Summary

This spec introduces an admin-driven invite-link flow for existing estates.

Principle:
- Master CRM-lite remains admin-only.
- Estate admins can generate and share invite links with group members.
- Members join via link and are added as estate members.
- Optional Phase 2 can bind WhatsApp phone numbers to resident records after join.

## 2) Strategic Intent (Why This Exists)

Problem:
- Today, sovereign key + handshake generation is centralized in Master CRM-lite.
- Estate owners/admins need autonomous member onboarding for existing groups.
- We must avoid loading all residents into CRM-lite.

Outcome:
- Admin autonomy for member invitation.
- Clean separation of admin governance vs resident onboarding.
- Preserved privacy posture aligned to Zero-Latency Manifesto rules.

## 3) Non-Negotiable Constraints

- Master CRM-lite stores only estate admins.
- Invite generation must be server-authorized (no client trust for role checks).
- Invite links must be auditable and expirable.
- No regression to existing webhook ingestion and Strike 12-15 behavior.
- Phase 1 should avoid webhook routing changes.
- Invite token consumption must be Cloud-Function-only (no client-side update/delete path).
- Default invite posture is zero-trust: single-use token unless explicitly generated as bulk.

## 4) Source-of-Truth Boundaries

Authoritative files:
- `frontend/HLOMO_OS_STATUS_LEDGER.md`
- `frontend/README.md`
- `frontend/functions/src/webhook.js`
- `frontend/functions/ai-analysis-service.js`
- `frontend/firestore.rules`
- `frontend/firebase.json`

Implementation files in scope:
- `frontend/functions/inviteMembers.js`
- `frontend/functions/src/updateEstateAdmins.js`
- `frontend/public/js/community.js` (or equivalent active UI path)
- Optional Phase 2: `frontend/functions/src/webhook.js`

## 5) Proposed Architecture

## 5.1 Phase 1 (Recommended First Release)

A. Admin Identity Sync (already present)
- Keep `communities/{estateId}.admins` synchronized from CRM-lite.

B. Invite Link Generation
- Estate admin triggers "Generate Invite Link" from estate UI.
- Callable function verifies admin rights against estate admin registry.
- Function creates token in `community_invites`.
- Function returns URL:
  - `https://hlomo.com/join-community.html?invite=<token>`

C. Invite Acceptance
- Join page resolves invite token.
- Authenticated user accepts invite.
- User is inserted into estate members list and member subcollection.

D. Audit Trail
- Persist metadata on invite:
  - `communityId`, `estateId`, `invitedBy`, `createdAt`, `expiresAt`, `status`, `type=link`, `source=estate_admin`.

## 5.2 Phase 2 (Optional, Phone Binding)

Goal:
- Persist resident WhatsApp number to resident profile after join.

Options:
- Option A: Collect + verify phone on join page (OTP-based).
- Option B: Bind on first WhatsApp handshake message (recommended lower-friction).

Phase 2 is intentionally decoupled from Phase 1 to avoid blocking admin invite rollout.

## 6) W Track: Engineering Requirements

1. Authorization Logic
- Extend invite permission to include synced estate admins (not only creator/subcollection role).
- Enforce server-side checks in callable function.

2. Data Model Updates
- Confirm `community_invites` schema includes:
  - `communityId`, `communityName`, `invitedBy`, `createdAt`, `expiresAt`, `status`, `type`, `clicks`, `maxUses`, `source`, `estateId`.

3. Rules and Security
- Validate Firestore rules for invite read/create paths.
- Ensure no direct client write path can self-escalate admin role.
- Apply corrected zero-trust `community_invites` rules (get-only, no list, server-only consume).
- Set default invite controls: `maxUses=1` and TTL `48h` unless admin explicitly requests bulk mode.

## 6.1 W Security Delta (Approved Rule Block)

Use this rule shape for Phase 1:

```javascript
// --- THE DESK (Admin Access) ---
match /communities/{communityId}/{document=**} {
  allow read, write: if request.auth != null &&
    request.auth.uid in get(/databases/$(database)/documents/communities/$(communityId)).data.admins;
}

// --- COMMUNITY INVITES (Zero-Trust Model) ---
match /community_invites/{inviteId} {

  // 1. PREVENT ENUMERATION:
  // Allow a user to validate a specific invite by its ID (from the URL).
  // Block querying/listing the whole collection.
  allow get: if request.auth != null;
  allow list: if false;

  // 2. ENFORCE ADMIN AUTHORIZATION:
  // The user creating the invite MUST be in the 'admins' array of the target community.
  // The incoming invite document MUST include a valid 'communityId'.
  allow create: if request.auth != null &&
    request.resource.data.keys().hasAll(['communityId']) &&
    request.auth.uid in get(/databases/$(database)/documents/communities/$(request.resource.data.communityId)).data.admins;

  // 3. ENFORCE SERVER-SIDE CONSUMPTION:
  // Clients cannot update (consume) or delete tokens.
  // A Cloud Function must handle token validation, expiration, and user insertion.
  allow update, delete: if false;
}
```

Critical implementation note:
- `communities.admins` must store Firebase Auth UIDs for the above rules to work.
- If CRM sync currently writes emails to `admins`, either:
  - migrate to `adminUIDs` for auth checks, or
  - implement email-based check in callable functions and keep rules aligned to the same identity field.
- Mixed identity types (email in data, UID in rules) is a hard fail risk.

4. Observability
- Structured logs on invite generation and acceptance.
- Add error codes for:
  - unauthorized admin
  - expired invite
  - invalid invite

5. Backward Compatibility
- Preserve current handshake and existing onboarding behavior.
- No changes to media processing or queue routing.

## 7) G Track: UX and Messaging Requirements

1. Admin UX
- Add explicit "Invite Members" control in estate admin surface.
- Output includes:
  - generated link
  - expiry date
  - copy/share action

2. Copy Direction
- Use clear privacy-forward copy:
  - "You are invited to join <Estate Name>."
  - "Your data remains within the Estate perimeter."

3. Failure UX
- Expired link view with one-click request for a fresh invite.
- Invalid link view with support route.

4. Completion UX
- Confirmation state after join:
  - "You are now a member of <Estate Name>."
  - Optional next step CTA: "Connect WhatsApp" (if Phase 2 not yet live).

## 8) Acceptance Criteria

AC-1: Admin-only generation
- Given a non-admin user, generate invite returns permission denied.
- Given an estate admin, generate invite returns valid link.

AC-2: Shareable link integrity
- Invite link resolves to join flow.
- Expired invites are rejected with explicit message.

AC-3: Membership write
- Accepted invite writes user into estate membership model.

AC-4: CRM-lite isolation
- No resident records are added to Master CRM-lite during invite flow.

AC-5: Auditability
- Invite generation and acceptance are traceable by token and actor.

AC-6: Zero-trust invite perimeter
- Clients cannot list invite tokens.
- Clients cannot consume invites via direct update/delete.
- Only Cloud Function transaction can consume token and create membership.

AC-7: Secure defaults
- Default invite link expires in 48 hours.
- Default `maxUses` is 1 (single-use).
- Bulk links require explicit admin intent.

## 9) Test Plan (Pilot-First)

Test Set A: Auth
- A1: Estate admin can generate invite.
- A2: Non-admin cannot generate invite.

Test Set B: Invite lifecycle
- B1: Fresh link accepted by authenticated user.
- B2: Expired link blocked.
- B3: Invalid token blocked.
- B4: Second consume attempt on single-use token is rejected (race-condition safe).
- B5: Invite collection query/list attempt from client is denied.

Test Set C: Data integrity
- C1: Member appears in estate members after acceptance.
- C2: No resident is inserted into CRM-lite collections.

Test Set D: Regression
- D1: Existing webhook message flow unaffected.
- D2: Existing Strike 12-15 checks unchanged.

## 10) Rollout Plan

Stage 1: Internal dry run (1 estate)
- Use one test estate and one admin + two member accounts.

Stage 2: Pilot rollout (2-3 estates)
- Monitor invite conversion, errors, and admin support load.

Stage 3: Full rollout
- Enable for all synced estates after pilot pass criteria.

## 11) Rollback Plan

Trigger conditions:
- Elevated permission errors.
- Incorrect membership writes.
- Any security concern in invite authorization.

Rollback actions:
- Disable invite generation UI.
- Disable/guard callable invite function path.
- Retain existing admin-only CRM handshake path as fallback.

## 12) Risks and Mitigations

Risk: Admin role drift between CRM sync and app state.
Mitigation: Re-validate against `communities/{estateId}.admins` server-side at call time.

Risk: Link leakage.
Mitigation: Expiry windows + optional maxUses + token status checks.

Risk: User confusion between CRM invite and estate invite.
Mitigation: Distinct UX labels:
- "Admin Handshake" (CRM-lite)
- "Member Invite" (Estate-admin link)

## 13) Delivery Checklist

- [ ] W: Implement server authorization extension for admin invite generation.
- [ ] W: Add invite metadata fields (`estateId`, `source`) and logs.
- [ ] G: Finalize join/invite microcopy and error states.
- [ ] W+G: Validate pilot acceptance criteria.
- [ ] V: Approve rollout gate after pilot evidence.

## 14) Confidence Statement

Confidence by stream:
- Phase 1 admin invite flow: High (0.92)
- Security integrity after rules/log checks: High (0.88)
- Phase 2 phone binding without friction: Medium (0.68)

Recommendation:
- Approve Phase 1 immediately.
- Schedule Phase 2 as a separate, explicit decision with UX and compliance review.
