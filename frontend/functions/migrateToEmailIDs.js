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

async function migrateToEmailIDs() {
  const collections = ["members", "users"];
  for (const col of collections) {
    const snap = await db.collection(col).get();
    console.log(`Processing ${snap.size} docs in ${col}...`);
    for (const doc of snap.docs) {
      const data = doc.data();
      const email = data.email;
      if (!email) {
        console.warn(`Skipping ${col}/${doc.id} (no email)`);
        continue;
      }
      // Consolidate keyring and phoneNumber
      const newDoc = {
        ...data,
        keyring: data.keyring || [],
        phoneNumber: data.phoneNumber || doc.id
      };
      await db.collection("users").doc(email).set(newDoc, { merge: true });
      console.log(`Upserted users/${email}`);
    }
  }
  console.log("Migration to email-indexed users complete. Please verify before purging old docs.");
}

migrateToEmailIDs().catch(console.error);
