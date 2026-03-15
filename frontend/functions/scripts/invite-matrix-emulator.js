const admin = require('firebase-admin');
const { generateInvite, consumeInvite } = require('../inviteMembers');

if (!admin.apps.length) {
  admin.initializeApp({ projectId: 'hlomo-8ba54' });
}

const db = admin.firestore();

function makeId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function expectError(name, fn, expectedCode, containsText) {
  try {
    await fn();
    return { name, ok: false, detail: `Expected error ${expectedCode}, but call succeeded` };
  } catch (error) {
    const codeOk = String(error.code || '').includes(expectedCode);
    const textOk = !containsText || String(error.message || '').toLowerCase().includes(String(containsText).toLowerCase());
    const ok = codeOk && textOk;
    return {
      name,
      ok,
      detail: ok
        ? `Got expected error ${error.code}: ${error.message}`
        : `Unexpected error ${error.code}: ${error.message}`
    };
  }
}

async function main() {
  const results = [];

  const adminUid = makeId('admin');
  const nonAdminUid = makeId('nonadmin');
  const memberUid = makeId('member');
  const secondMemberUid = makeId('member2');
  const communityId = makeId('community');

  await db.collection('communities').doc(communityId).set({
    name: 'Estate Matrix Test',
    createdBy: adminUid,
    admins: [adminUid],
    adminUIDs: [adminUid]
  });

  let inviteToken = null;

  try {
    const a1 = await generateInvite.run({
      data: { communityId },
      auth: { uid: adminUid, token: { email: 'admin@test.local' } }
    });
    inviteToken = a1.inviteToken;

    const inviteDoc = await db.collection('community_invites').doc(inviteToken).get();
    const inviteData = inviteDoc.data() || {};
    const ttlMs = inviteData.expiresAt && inviteData.expiresAt.toMillis
      ? inviteData.expiresAt.toMillis() - Date.now()
      : 0;

    const ttlHours = ttlMs / (1000 * 60 * 60);
    const ttlInRange = ttlHours > 47 && ttlHours <= 48.2;

    results.push({
      name: 'A1 admin can generate invite',
      ok: Boolean(a1.success && inviteToken),
      detail: `success=${a1.success}, token=${inviteToken}`
    });

    results.push({
      name: 'AC-7 defaults maxUses=1 and ttl=48h',
      ok: inviteData.maxUses === 1 && ttlInRange,
      detail: `maxUses=${inviteData.maxUses}, ttlHoursApprox=${ttlHours.toFixed(2)}`
    });
  } catch (error) {
    results.push({
      name: 'A1 admin can generate invite',
      ok: false,
      detail: `${error.code || 'error'}: ${error.message}`
    });
  }

  results.push(
    await expectError(
      'A2 non-admin cannot generate invite',
      () => generateInvite.run({
        data: { communityId },
        auth: { uid: nonAdminUid, token: { email: 'nonadmin@test.local' } }
      }),
      'permission-denied',
      'only estate admins'
    )
  );

  if (inviteToken) {
    try {
      const b1 = await consumeInvite.run({
        data: { inviteToken },
        auth: { uid: memberUid, token: { email: 'member@test.local' } }
      });

      const memberDoc = await db.collection('communities').doc(communityId)
        .collection('members').doc(memberUid).get();

      results.push({
        name: 'B1 fresh invite accepted',
        ok: Boolean(b1.success),
        detail: `success=${b1.success}, remainingUses=${b1.remainingUses}`
      });

      results.push({
        name: 'C1 member write after acceptance',
        ok: memberDoc.exists,
        detail: `memberDocExists=${memberDoc.exists}`
      });
    } catch (error) {
      results.push({
        name: 'B1/C1 consume + member write',
        ok: false,
        detail: `${error.code || 'error'}: ${error.message}`
      });
    }

    results.push(
      await expectError(
        'B4 second consume rejected on single-use token',
        () => consumeInvite.run({
          data: { inviteToken },
          auth: { uid: secondMemberUid, token: { email: 'member2@test.local' } }
        }),
        'failed-precondition',
        'already been consumed'
      )
    );
  }

  const expiredToken = makeId('expired');
  await db.collection('community_invites').doc(expiredToken).set({
    communityId,
    communityName: 'Estate Matrix Test',
    invitedBy: adminUid,
    source: 'estate_admin',
    type: 'link',
    mode: 'single',
    maxUses: 1,
    remainingUses: 1,
    uses: 0,
    clicks: 0,
    status: 'pending',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    expiresAt: admin.firestore.Timestamp.fromMillis(Date.now() - 60000)
  });

  results.push(
    await expectError(
      'B2 expired invite blocked',
      () => consumeInvite.run({
        data: { inviteToken: expiredToken },
        auth: { uid: makeId('expired_user'), token: { email: 'x@test.local' } }
      }),
      'failed-precondition',
      'expired'
    )
  );

  results.push(
    await expectError(
      'B3 invalid token blocked',
      () => consumeInvite.run({
        data: { inviteToken: makeId('missing') },
        auth: { uid: makeId('missing_user'), token: { email: 'y@test.local' } }
      }),
      'not-found',
      'not found'
    )
  );

  const rootCollections = await db.listCollections();
  const rootCollectionNames = rootCollections.map((c) => c.id);
  const crmCollections = ['crm_lite', 'residents', 'master_crm_lite', 'crmResidents'];
  const touchedCRM = crmCollections.filter((name) => rootCollectionNames.includes(name));

  results.push({
    name: 'C2 no CRM-lite resident write',
    ok: touchedCRM.length === 0,
    detail: touchedCRM.length === 0
      ? `No CRM-lite collections touched. Root collections: ${rootCollectionNames.join(', ')}`
      : `Unexpected CRM-like collections found: ${touchedCRM.join(', ')}`
  });

  console.log('\\nInvite Matrix Emulator Results');
  console.log('--------------------------------');
  for (const r of results) {
    console.log(`${r.ok ? 'PASS' : 'FAIL'} - ${r.name} :: ${r.detail}`);
  }

  const failed = results.filter((r) => !r.ok);
  console.log('--------------------------------');
  console.log(`Passed ${results.length - failed.length}/${results.length}`);

  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('FATAL', error);
  process.exit(1);
});
