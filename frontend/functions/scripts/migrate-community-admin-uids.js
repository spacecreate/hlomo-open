/*
 * One-time migration utility:
 * - Audits communities.admins identity payload
 * - Resolves email admins to Firebase Auth UIDs
 * - Appends UID values to admins/adminUIDs while preserving adminEmails
 *
 * Usage:
 *   1) Ensure GOOGLE_APPLICATION_CREDENTIALS is set or run in environment with ADC.
 *   2) node scripts/migrate-community-admin-uids.js --dry-run
 *   3) node scripts/migrate-community-admin-uids.js --apply
 */

const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

const isDryRun = process.argv.includes('--dry-run');
const isApply = process.argv.includes('--apply');

if (!isDryRun && !isApply) {
  console.error('Provide either --dry-run or --apply');
  process.exit(1);
}

function looksLikeEmail(value) {
  return typeof value === 'string' && value.includes('@');
}

async function resolveUidFromEmail(email) {
  try {
    const user = await admin.auth().getUserByEmail(email);
    return user.uid;
  } catch (error) {
    return null;
  }
}

(async () => {
  const snapshot = await db.collection('communities').get();

  const stats = {
    totalCommunities: snapshot.size,
    communitiesWithAdmins: 0,
    emailsFound: 0,
    uidsFound: 0,
    uidsResolved: 0,
    unresolvedEmails: 0,
    updatedCommunities: 0
  };

  for (const doc of snapshot.docs) {
    const data = doc.data() || {};
    const admins = Array.isArray(data.admins) ? data.admins : [];
    if (!admins.length) continue;

    stats.communitiesWithAdmins += 1;

    const adminUIDs = new Set(Array.isArray(data.adminUIDs) ? data.adminUIDs.map(String) : []);
    const adminEmails = new Set(Array.isArray(data.adminEmails) ? data.adminEmails.map(String) : []);

    let needsWrite = false;

    for (const raw of admins) {
      const value = String(raw || '').trim();
      if (!value) continue;

      if (looksLikeEmail(value)) {
        stats.emailsFound += 1;
        adminEmails.add(value.toLowerCase());

        const resolvedUid = await resolveUidFromEmail(value.toLowerCase());
        if (resolvedUid) {
          if (!adminUIDs.has(resolvedUid)) {
            adminUIDs.add(resolvedUid);
            needsWrite = true;
          }
          stats.uidsResolved += 1;
        } else {
          stats.unresolvedEmails += 1;
        }
      } else {
        stats.uidsFound += 1;
        if (!adminUIDs.has(value)) {
          adminUIDs.add(value);
          needsWrite = true;
        }
      }
    }

    if (adminUIDs.size > 0) {
      const uidArray = Array.from(adminUIDs);
      const emailArray = Array.from(adminEmails);

      if (isDryRun) {
        console.log(`[DRY-RUN] ${doc.id} -> admins(uid): ${uidArray.length}, adminEmails: ${emailArray.length}`);
      } else if (isApply && needsWrite) {
        await doc.ref.set({
          admins: uidArray,
          adminUIDs: uidArray,
          adminEmails: emailArray,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        stats.updatedCommunities += 1;
        console.log(`[APPLY] Updated ${doc.id}`);
      }
    }
  }

  console.log('--- Migration Summary ---');
  console.log(JSON.stringify(stats, null, 2));
  process.exit(0);
})().catch((error) => {
  console.error('Migration failed:', error);
  process.exit(1);
});
