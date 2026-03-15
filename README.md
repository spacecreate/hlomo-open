# Zero-Latency Manifesto

You are looking at the code for a locked door. We prioritize privacy over your curiosity.

Hlomo is built for communities that already govern themselves in constrained digital conditions. We do not optimize for maximum visibility, viral growth, or data extraction. We optimize for dignity, continuity, and signal protection in small-group civic life.

## Mozilla Problem Statement

Across South Africa, community life, mutual aid, and local commerce already run through WhatsApp groups. These groups function as de facto civic infrastructure for stokvels, women's networks, family councils, burial societies, church committees, and neighborhood support circles. But the underlying architecture was never designed to protect small-group democracy. As groups grow, message volume rewards speed, repetition, and social dominance rather than relevance, trust, or accountability. The loudest actors capture attention. Quieter members withdraw. Administrators become exhausted human routers. Shared memory disappears into scrollback. Decision-making becomes reactive, opaque, and fragile.

This is not a minor usability problem. It is a democratic failure at the level where many people actually experience governance: in the daily coordination spaces where opportunities are shared, norms are enforced, help is requested, and collective choices are made. In low-bandwidth communities, when these spaces degrade, people do not simply switch to better software. They absorb more friction, lose visibility, and retreat from participation. Women, youth, and lower-status members are hit first because they already face higher costs of interruption, self-promotion, and procedural complexity.

At the same time, generative AI is making the problem sharper. Public digital spaces are being flooded with synthetic content, automated persuasion, and platform noise, while communities lack practical tools to preserve agency within trusted local networks. The result is a widening gap between the scale of digital communication and the quality of democratic participation.

Mozilla's Democracy x AI challenge sits exactly here: how to use AI in ways that strengthen human judgment instead of displacing it. The problem we are addressing is the absence of dignity-first, governance-aware digital public infrastructure for small groups that need structure, memory, and signal protection without surrendering their autonomy to extractive platforms. Without intervention, the civic operating systems people rely on every day will remain noisy, exclusionary, and easily manipulated online.

## What This Repository Contains

This public mirror is intentionally scoped for reviewer safety and technical clarity.

- Community-facing web application surfaces and interaction flows.
- Firebase Cloud Functions that implement governance-aware automation.
- Firestore and Storage security rules that enforce policy boundaries.
- Operational ledgers documenting milestones, incidents, and migration status.

## What This Repository Deliberately Does Not Contain

- Live production secrets.
- Service account private keys.
- Plaintext API credentials.
- Internal private datasets.

## Reviewer Quick Path (Start Here)

1. `frontend/HLOMO_OS_STATUS_LEDGER.md` for delivery history and current runtime posture.
2. `frontend/functions/src/webhook.js` for WhatsApp intake and command routing.
3. `frontend/functions/ai-analysis-service.js` for AI-assisted interpretation and safety checks.
4. `firestore.rules` and `frontend/storage.rules` for access boundaries and data governance.

## Architecture Snapshot

- Interface layer: Static hosting and web UI under `frontend/public`.
- Coordination layer: HTTP and callable Cloud Functions under `frontend/functions`.
- Governance layer: Rule-enforced data model in Firestore and Cloud Storage.
- AI layer: Model-assisted intent mapping constrained by policy and explicit operator logic.

## Security and Dignity Posture

- Principle: protect participant dignity before platform convenience.
- Data minimization: collect only operationally necessary fields.
- Access control: explicit role checks and path-based rule enforcement.
- Human override: AI support is advisory; governance authority remains with people.

## Grant Review Notes

This codebase should be read as a civic infrastructure prototype, not as a social media product. The core thesis is practical: communities need signal-preserving coordination tools that improve participation quality without requiring users to adopt complex new behavior or surrender autonomy.
