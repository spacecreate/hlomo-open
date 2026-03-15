const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

async function deriveEstateId(residentUID) {
  const residentKey = String(residentUID || '').trim();
  if (!residentKey) {
    return { estateId: null, reason: 'missing_resident_uid' };
  }

  const conversationDoc = await db.collection('conversations').doc(residentKey).get();
  if (conversationDoc.exists) {
    const data = conversationDoc.data() || {};
    const directEstateId = String(data.estateId || data.estate_id || '').trim();
    if (directEstateId) {
      return { estateId: directEstateId, reason: 'conversation_binding' };
    }
  }

  const residentDoc = await db.collection('residents').doc(residentKey).get();
  if (residentDoc.exists) {
    const data = residentDoc.data() || {};
    const lastJoinedEstate = String(data.lastJoinedEstate || '').trim();
    if (lastJoinedEstate) {
      return { estateId: lastJoinedEstate, reason: 'resident_last_joined' };
    }

    const joinedEstates = Array.isArray(data.joinedEstates) ? data.joinedEstates.filter(Boolean) : [];
    if (joinedEstates.length === 1) {
      return { estateId: String(joinedEstates[0]).trim(), reason: 'resident_single_joined_estate' };
    }
  }

  const communitySnap = await db
    .collection('communities')
    .where('memberPhones', 'array-contains', residentKey)
    .limit(2)
    .get();

  if (communitySnap.size === 1) {
    return { estateId: communitySnap.docs[0].id, reason: 'single_community_membership' };
  }

  return { estateId: null, reason: 'ambiguous_or_missing_binding' };
}

async function remediateEstateContext() {
  const snapshot = await db.collection('estate_context').get();
  let patched = 0;
  let quarantined = 0;
  let skipped = 0;

  for (const doc of snapshot.docs) {
    const data = doc.data() || {};
    const estateId = String(data.estateId || '').trim();

    if (estateId) {
      skipped += 1;
      continue;
    }

    const resolution = await deriveEstateId(data.residentUID);
    if (resolution.estateId) {
      await doc.ref.set({
        estateId: resolution.estateId,
        remediatedAt: admin.firestore.FieldValue.serverTimestamp(),
        remediationReason: resolution.reason
      }, { merge: true });
      patched += 1;
      continue;
    }

    await db.collection('estate_context_quarantine').doc(doc.id).set({
      ...data,
      originalId: doc.id,
      quarantinedAt: admin.firestore.FieldValue.serverTimestamp(),
      quarantineReason: resolution.reason
    });
    await doc.ref.delete();
    quarantined += 1;
  }

  console.log(JSON.stringify({ patched, quarantined, skipped }, null, 2));
}

remediateEstateContext().catch((error) => {
  console.error('estate_context remediation failed:', error);
  process.exitCode = 1;
});