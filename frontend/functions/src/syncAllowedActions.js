// syncAllowedActions.js
// Whitelist actions for all pilots and mirror legends structure for twn and myss01


const admin = require('firebase-admin');
if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();

const PILOTS = [
  'twn', 'legends', 'bhg001', 'baz002', 'impact', 'civitas', 'fam001', 'fam002', 'hlom26', 'myss01'
];

const ACTIONS = ['sovereign_key_delivery', 'launch', 'handshake'];

async function syncAllowedActions() {
  // Get legends doc as template
  const legendsDoc = await db.collection('estates').doc('legends').get();
  const legendsData = legendsDoc.exists ? legendsDoc.data() : {};
  for (const estateId of PILOTS) {
    const estateRef = db.collection('estates').doc(estateId);
    let updateData = {};
    if (estateId === 'twn' || estateId === 'myss01' || estateId === 'legends') {
      // Mirror legends structure and set strict whitelist
      updateData = { ...legendsData };
      updateData.allowed_actions = ACTIONS;
    } else {
      // Only update allowed_actions
      updateData.allowed_actions = admin.firestore.FieldValue.arrayUnion(...ACTIONS);
    }
    await estateRef.set(updateData, { merge: true });
  }
  console.log('Allowed actions synced for all pilots.');
}

