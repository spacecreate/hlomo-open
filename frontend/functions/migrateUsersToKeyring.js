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

async function migrateUsersToKeyring() {
  const usersSnapshot = await db.collection('users').get();
  console.log(`Found ${usersSnapshot.size} users.`);

  for (const userDoc of usersSnapshot.docs) {
    const user = userDoc.data();
    const docId = userDoc.id; // Primary key (phone number)
    const estateNames = (user.estateName || "").split(',').map(s => s.trim()).filter(Boolean);
    const claimCodes = (user.claimCode || "").split(',').map(s => s.trim()).filter(Boolean);
    const role = user.status || "Member";
    const keyring = [];
    const now = admin.firestore.FieldValue.serverTimestamp();

    // Array alignment guard
    const maxLen = Math.max(estateNames.length, claimCodes.length);
    for (let i = 0; i < maxLen; i++) {
      keyring.push({
        name: estateNames[i] || "",
        code: claimCodes[i] || "PENDING",
        role,
        joinedAt: now
      });
    }

    // Backup old fields
    const legacy_data = {
      estateName: user.estateName || null,
      claimCode: user.claimCode || null
    };

    // Prepare update (do NOT delete old fields yet)
    const update = {
      keyring,
      activeCommunity: keyring[0]?.code || null,
      legacy_data
    };

    await userDoc.ref.update(update);
    // Only after successful update, delete old fields
    await userDoc.ref.update({
      estateName: admin.firestore.FieldValue.delete(),
      claimCode: admin.firestore.FieldValue.delete()
    });
    console.log(`Updated user ${docId}`);
  }

  console.log("Migration complete.");
}

migrateUsersToKeyring().catch(console.error);
