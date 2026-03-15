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

async function linkIdentities() {
  const email = "tracymontaguefryer@gmail.com";
  const phoneNumber = "27824148292"; // <-- Replace with Tracy's phone number
  const keyring = ["MASTER_ADMIN", "HLOMO_CORE"];
  const status = "active";

  await db.collection("users").doc(email).set({
    email,
    phoneNumber,
    keyring,
    status
  }, { merge: true });

  console.log(`Linked identity for ${email} with keyring:`, keyring);
}

linkIdentities().catch(console.error);
