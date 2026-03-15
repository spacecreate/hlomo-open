// massUpdateEstates.js
// Mass update script for estates collection to sync primary colors and personas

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

const estatesToUpdate = [
  {
    id: "twn",
    persona: "sophie",
    primaryColor: "#E6E6FA"
  },
  {
    id: "legends",
    persona: "bro",
    primaryColor: "#2F4F4F"
  },
  {
    id: "impact",
    persona: "steward",
    primaryColor: "#000080"
  }
];

async function massUpdate() {
  for (const estate of estatesToUpdate) {
    const ref = db.collection("communities").doc(estate.id);
    await ref.set({
      resident_alias: estate.persona,
      personaConfig: {
        colors: {
          primary: estate.primaryColor
        }
      }
    }, { merge: true });
    console.log(`Updated ${estate.id}: ${estate.persona} | ${estate.primaryColor}`);
  }
  console.log("Mass update complete.");
  process.exit(0);
}

massUpdate().catch(e => {
  console.error(e);
  process.exit(1);
});
