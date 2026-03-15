// incinerator.js: Estate Data Deletion Protocol
// Cloud Function to recursively delete all data for a decommissioned estate and log the operation

const functions = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();

async function deleteCollectionRecursively(collectionRef) {
  const snapshot = await collectionRef.get();
  const batchSize = snapshot.size;
  if (batchSize === 0) return;
  const batch = db.batch();
  snapshot.docs.forEach(doc => batch.delete(doc.ref));
  await batch.commit();
  // Recurse for subcollections
  for (const doc of snapshot.docs) {
    const subcollections = await doc.ref.listCollections();
    for (const sub of subcollections) {
      await deleteCollectionRecursively(sub);
    }
  }
}

exports.incinerateEstate = functions.https.onCall(async (data, context) => {
  const { estateID } = data;
  if (!estateID) throw new functions.https.HttpsError('invalid-argument', 'Missing estateID');
  // Only allow admin users (add your own auth logic here)
  // 1. Delete all subcollections under /estates/{estateID}
  const estateRef = db.collection('estates').doc(estateID);
  const subcollections = await estateRef.listCollections();
  for (const sub of subcollections) {
    await deleteCollectionRecursively(sub);
  }
  // 2. Delete the estate doc itself
  await estateRef.delete();
  // 3. Log the operation (hash for privacy)
  const hash = require('crypto').createHash('sha256').update(estateID + Date.now()).digest('hex');
  await db.collection('incineratorLogs').add({
    estateID,
    hash,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    action: 'estate_incinerated'
  });
  return { status: 'success', hash };
});
