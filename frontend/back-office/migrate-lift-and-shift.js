// migrate-lift-and-shift.js
// Firestore data migration: Move legacy root collections to multi-tenant structure
// Usage: node migrate-lift-and-shift.js

const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

initializeApp({ credential: applicationDefault() });
const db = getFirestore();

async function migrateCollection(rootCollection, targetSubcollection) {
  const snapshot = await db.collection(rootCollection).get();
  for (const doc of snapshot.docs) {
    const data = doc.data();
    const communityId = data.communityId || data.pilot_id;
    if (!communityId) {
      console.warn(`[SKIP] ${rootCollection}/${doc.id} has no communityId/pilot_id`);
      continue;
    }
    const targetRef = db.collection('communities').doc(communityId).collection(targetSubcollection).doc(doc.id);
    await targetRef.set(data);
    console.log(`[MIGRATED] ${rootCollection}/${doc.id} -> communities/${communityId}/${targetSubcollection}/${doc.id}`);
    // Optionally delete original after migration
    // await doc.ref.delete();
  }
}

async function main() {
  await migrateCollection('events', 'events');
  await migrateCollection('market_items', 'market_items');
  console.log('Migration complete. Review migrated data before deleting root collections.');
}

main().catch(console.error);
