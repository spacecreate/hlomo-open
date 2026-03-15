// seed-civitas.js
// Run with: node seed-civitas.js

const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

initializeApp({ credential: applicationDefault() });
const db = getFirestore();

const civitasId = 'civitas';

async function seedEvents() {
  const events = [
    {
      title: 'Civitas Strategy: 2026 Sovereign Roadmap',
      context: 'Private boardroom session',
      broVoice: 'Steward has cleared the schedule. The roadmap session is locked in.',
      type: 'Governance',
      date: '2026-02-15',
      location: 'Civitas HQ',
      liabilityShield: true,
      economicCapture: false
    },
    {
      title: 'Member Social: Vineyard Sunset & Syndicate Talk',
      context: 'High-status local anchoring',
      broVoice: 'Steward has reserved the vineyard. The syndicate talk is exclusive.',
      type: 'Exclusivity',
      date: '2026-02-20',
      location: 'Stellenbosch',
      liabilityShield: false,
      economicCapture: true
    },
    {
      title: 'Q1 Legislative Briefing: POPIA Compliance for Board Directors',
      context: 'Liability Mitigation for Directors',
      broVoice: 'Steward has secured the briefing. Compliance is now board-level.',
      type: 'Advisory',
      date: '2026-02-25',
      location: 'Civitas HQ',
      liabilityShield: true,
      economicCapture: false
    }
  ];
  for (const event of events) {
    await db.collection('communities').doc(civitasId).collection('events').add(event);
    console.log(`[Seeded Event] ${event.title}`);
  }
}

async function seedMarketItems() {
  const items = [
    {
      assetType: 'Asset',
      title: 'Legacy 600 Private Jet Share - Q3 Availability',
      description: 'Secure your share in the Legacy 600. Q3 slots available. Liability Shield applies.',
      price: 'Price on Application',
      currency: 'ZAR',
      economicCapture: true,
      liabilityShield: true
    },
    {
      assetType: 'Opportunity',
      title: 'Off-Market: Waterfront Penthouse Allocation',
      description: 'Exclusive allocation for Civitas members. Economic Capture pillar enforced.',
      price: 'Price on Application',
      currency: 'ZAR',
      economicCapture: true,
      liabilityShield: false
    },
    {
      assetType: 'Service',
      title: 'Boutique Family Office Establishment (Consultation)',
      description: 'Consultation for bespoke family office setup. Liability Shield and Economic Capture pillars guaranteed.',
      price: 'R500,000',
      currency: 'ZAR',
      economicCapture: true,
      liabilityShield: true
    }
  ];
  for (const item of items) {
    await db.collection('communities').doc(civitasId).collection('market_items').add(item);
    console.log(`[Seeded Market Item] ${item.title}`);
  }
}

async function main() {
  await seedEvents();
  await seedMarketItems();
  console.log('Civitas Circle seeding complete.');
}

main().catch(console.error);
