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

async function verifyKeyrings() {
  const tracy = await db.collection('users').doc('tracyhlomo@gmail.com').get();
  const adminUser = await db.collection('users').doc('tracymontaguefryer@gmail.com').get();
  if (!tracy.exists) {
    console.log('❌ tracyhlomo@gmail.com not found');
  } else {
    console.log('tracyhlomo@gmail.com keyring:', tracy.data().keyring);
  }
  if (!adminUser.exists) {
    console.log('❌ tracymontaguefryer@gmail.com not found');
  } else {
    console.log('tracymontaguefryer@gmail.com keyring:', adminUser.data().keyring);
  }
}

verifyKeyrings().catch(console.error);
