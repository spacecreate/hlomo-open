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

async function purgeOldDocs() {
  const collections = ["members", "users"];
  for (const col of collections) {
    const snap = await db.collection(col).get();
    for (const doc of snap.docs) {
      const data = doc.data();
      // Only delete if doc.id is NOT an email address
      if (!doc.id.includes("@")) {
        await doc.ref.delete();
        console.log(`Deleted ${col}/${doc.id}`);
      }
    }
  }
  console.log("Purge complete. Only email-indexed docs remain.");
}

purgeOldDocs().catch(console.error);
