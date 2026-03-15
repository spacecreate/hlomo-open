// add-admin-twn.js
// Run with: node add-admin-twn.js

const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

initializeApp({ credential: applicationDefault() });
const db = getFirestore();

const twnId = 'twn';
const newAdmin = 'tracy'; // Replace with your UID/email if needed

async function addAdminToTWN() {
  const twnRef = db.collection('communities').doc(twnId);
  const twnDoc = await twnRef.get();
  if (!twnDoc.exists) {
    console.error('TWN community does not exist.');
    return;
  }
  const data = twnDoc.data();
  const admins = Array.isArray(data.admins) ? data.admins : [];
  if (!admins.includes(newAdmin)) {
    admins.push(newAdmin);
    await twnRef.update({ admins });
    console.log(`Added ${newAdmin} to TWN admins.`);
  } else {
    console.log(`${newAdmin} is already an admin of TWN.`);
  }
}

addAdminToTWN().catch(console.error);
