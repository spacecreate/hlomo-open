/**
 * ONE-TIME MIGRATION: Patch communities/tracy09 admin arrays
 *
 * Purpose:
 *   - Writes Tracy's Firebase Auth UID into the `admins` and `adminUIDs` arrays
 *     on the communities/tracy09 document.
 *   - Resolves the empty admin array that prevented consumeInvite from completing.
 *
 * Usage (from this directory):
 *   node patch-tracy09-admins.js --uid=<YOUR_FIREBASE_AUTH_UID>
 *
 * Prerequisites:
 *   - Node.js installed
 *   - firebase-admin package available (run `npm install firebase-admin` if needed)
 *   - Set FIREBASE_SERVICE_ACCOUNT (JSON or base64) OR configure ADC via GOOGLE_APPLICATION_CREDENTIALS
 *
 * This script is idempotent — running it twice will not duplicate the UID.
 */

'use strict';

const admin = require('firebase-admin');

// ─── Parse CLI args ────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const uidArg = args.find(a => a.startsWith('--uid='));
if (!uidArg) {
  console.error('\n❌  Missing required argument: --uid=<YOUR_FIREBASE_AUTH_UID>');
  console.error('   Example: node patch-tracy09-admins.js --uid=abc123XYZ\n');
  process.exit(1);
}
const TRACY_UID = uidArg.replace('--uid=', '').trim();

if (!TRACY_UID || TRACY_UID.length < 5) {
  console.error('\n❌  UID looks invalid. Please pass your full Firebase Auth UID.\n');
  process.exit(1);
}

// ─── Init Admin SDK ────────────────────────────────────────────────────────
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

try {
  const serviceAccount = resolveFirebaseCredentials();
  admin.initializeApp(
    serviceAccount
      ? { credential: admin.credential.cert(serviceAccount) }
      : { credential: admin.credential.applicationDefault() }
  );
} catch (e) {
  // Fall back to Application Default Credentials (e.g. gcloud auth)
  console.warn('⚠️  Could not parse FIREBASE_SERVICE_ACCOUNT — falling back to Application Default Credentials.');
  admin.initializeApp();
}

const db = admin.firestore();
const COMMUNITY_ID = 'tracy09';

// ─── Patch ─────────────────────────────────────────────────────────────────
async function run() {
  const ref = db.collection('communities').doc(COMMUNITY_ID);
  const snap = await ref.get();

  if (!snap.exists) {
    console.error(`\n❌  Document communities/${COMMUNITY_ID} does not exist. Verify the Firestore document ID.\n`);
    process.exit(1);
  }

  const data = snap.data();
  console.log(`\n📄  Found communities/${COMMUNITY_ID}:`);
  console.log(`    name        : ${data.name || '(no name field)'}`);
  console.log(`    admins      : ${JSON.stringify(data.admins || [])}`);
  console.log(`    adminUIDs   : ${JSON.stringify(data.adminUIDs || [])}`);
  console.log(`    adminEmails : ${JSON.stringify(data.adminEmails || [])}`);
  console.log(`\n🔑  Injecting UID: ${TRACY_UID}`);

  await ref.update({
    admins:     admin.firestore.FieldValue.arrayUnion(TRACY_UID),
    adminUIDs:  admin.firestore.FieldValue.arrayUnion(TRACY_UID)
  });

  // Verify
  const updated = (await ref.get()).data();
  const adminsAfter = updated.admins || [];
  if (adminsAfter.includes(TRACY_UID)) {
    console.log(`\n✅  Patch complete. communities/${COMMUNITY_ID}.admins now contains UID.\n`);
  } else {
    console.error(`\n❌  Patch may have failed — UID not found in admins array after write.\n`);
    process.exit(1);
  }

  process.exit(0);
}

run().catch(err => {
  console.error('\n❌  Unhandled error:', err.message || err);
  process.exit(1);
});
