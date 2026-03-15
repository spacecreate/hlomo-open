// provisionManifestos.js
// Phase 1: Firestore Manifesto Provisioning for Sovereign Primes

const admin = require('firebase-admin');
if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();

const PRIMES = {
  A: {
    typology_id: 'A',
    label: 'Sanctuary',
    text: 'Sanctuary Prime Manifesto: The Sanctuary is the sovereign refuge for signal, privacy, and trust. All actions are governed by the Dignity Protocol. No external influence is permitted.'
  },
  B: {
    typology_id: 'B',
    label: 'Bazaar',
    text: 'Bazaar Prime Manifesto: The Bazaar is the sovereign marketplace for exchange, innovation, and collective action. All transactions are transparent and governed by the Sovereign Ledger.'
  },
  C: {
    typology_id: 'C',
    label: 'Hearth',
    text: 'Hearth Prime Manifesto: The Hearth is the sovereign domain for kinship, memory, and legacy. All stories are preserved with honor and protected by the Circle.'
  }
};

const MAP = {
  A: ['twn', 'legends', 'bhg001'],
  B: ['baz002', 'impact', 'civitas'],
  C: ['fam001', 'fam002', 'hlom26', 'myss01']
};

async function provisionManifestos() {
  for (const [prime, estates] of Object.entries(MAP)) {
    for (const estateId of estates) {
      await db.collection('manifestos').doc(estateId).set({
        typology_id: PRIMES[prime].typology_id,
        label: PRIMES[prime].label,
        text: PRIMES[prime].text,
        estate_id: estateId,
        updated: new Date().toISOString()
      });
    }
  }
  console.log('Manifestos provisioned.');
}

provisionManifestos().then(() => process.exit(0));
