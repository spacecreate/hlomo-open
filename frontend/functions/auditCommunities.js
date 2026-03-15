const admin = require("firebase-admin");
function resolveFirebaseCredentials() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) return null;
  const normalized = String(raw).trim().replace(/^['"]+|['"]+$/g, '');
  try {
    return JSON.parse(normalized);
  } catch {
    try {
      return JSON.parse(Buffer.from(normalized, 'base64').toString('utf8'));
    } catch {
      return null;
    }
  }
}

const serviceAccount = resolveFirebaseCredentials();
admin.initializeApp(
  serviceAccount
    ? { credential: admin.credential.cert(serviceAccount) }
    : { credential: admin.credential.applicationDefault() }
);

const db = admin.firestore();

async function checkCommunities() {
  console.log("🔍 Auditing Communities Collection...");
  const snapshot = await db.collection('communities').limit(10).get();
  
  if (snapshot.empty) {
    console.log("❌ No communities found.");
    return;
  }

  snapshot.forEach(doc => {
    console.log(`ID: ${doc.id} => Data:`, doc.data());
  });

  // Verification: Log what getContact returns for BHG001
  const { getContact } = require("./src/ledger");
  const testId = 'BHG001';
  const communityDoc = await db.collection('communities').doc(testId).get();
  if (communityDoc.exists) {
    // Simulate getContact logic for a phoneNumber field in BHG001
    const phoneNumber = communityDoc.data().phoneNumber;
    if (phoneNumber) {
      const contact = await getContact(phoneNumber);
      console.log(`\ngetContact('${phoneNumber}') for BHG001 returns:`, contact);
    } else {
      console.log(`\nBHG001 does not have a phoneNumber field.`);
    }
  } else {
    console.log(`\nNo community found with ID BHG001.`);
  }
}

checkCommunities().catch(console.error);
