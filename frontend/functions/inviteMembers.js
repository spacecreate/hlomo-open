/**
 * Firebase Cloud Function: Invite Members to Community
 * Sends email invitations via Resend API and creates invite links
 */

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
const { defineSecret } = require('firebase-functions/params');

if (!admin.apps.length) {
  admin.initializeApp();
}

// Define secrets
const resendApiKey = defineSecret('RESEND_API_KEY');
const STEWARD_WA_NUMBER = String(process.env.STEWARD_WA_NUMBER || '27722017574').replace(/\D/g, '');

function clampNumber(value, min, max, fallback) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function hasCommunityAdminUid(communityData, uid) {
  if (!communityData || !uid) return false;
  if (String(communityData.createdBy || '') === String(uid)) return true;

  const admins = Array.isArray(communityData.admins) ? communityData.admins.map(String) : [];
  const adminUIDs = Array.isArray(communityData.adminUIDs) ? communityData.adminUIDs.map(String) : [];
  return admins.includes(String(uid)) || adminUIDs.includes(String(uid));
}

async function hasMemberAdminRole(communityRef, uid) {
  const memberSnap = await communityRef.collection('members')
    .where('userId', '==', uid)
    .where('role', '==', 'admin')
    .limit(1)
    .get();
  return !memberSnap.empty;
}

function normalizeWhatsAppPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits;
}

function buildWhatsAppShareLink(inviteToken) {
  const message = `Hello Steward. My Sovereign Key is: ${inviteToken}`;
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${STEWARD_WA_NUMBER}?text=${encoded}`;
}

/**
 * Stage 1: Generate invite token (single-use by default, 48h TTL)
 */
exports.generateInvite = onCall(async (request) => {
  const payload = request.data || {};
  const communityId = String(payload.communityId || '').trim();
  const mode = 'single';
  const uid = request.auth?.uid;

  if (!uid) {
    throw new HttpsError('unauthenticated', 'User must be authenticated');
  }

  if (!communityId) {
    throw new HttpsError('invalid-argument', 'communityId is required');
  }

  const db = admin.firestore();
  const communityRef = db.collection('communities').doc(communityId);
  const communityDoc = await communityRef.get();

  if (!communityDoc.exists) {
    throw new HttpsError('not-found', 'Community not found');
  }

  const communityData = communityDoc.data() || {};
  let isAdmin = hasCommunityAdminUid(communityData, uid);
  if (!isAdmin) {
    isAdmin = await hasMemberAdminRole(communityRef, uid);
  }

  if (!isAdmin) {
    throw new HttpsError('permission-denied', 'Only estate admins can generate invites');
  }

  const isBulk = false;
  const maxUses = 1;
  const ttlHours = 48;

  const inviteToken = db.collection('community_invites').doc().id;
  const now = Date.now();
  const expiresAtMs = now + (ttlHours * 60 * 60 * 1000);
  const inviteRef = db.collection('community_invites').doc(inviteToken);

  await inviteRef.set({
    communityId,
    estateId: communityId,
    communityName: String(communityData.name || communityId),
    invitedBy: uid,
    source: 'estate_admin',
    type: 'link',
    mode: isBulk ? 'bulk' : 'single',
    maxUses,
    remainingUses: maxUses,
    uses: 0,
    clicks: 0,
    status: 'pending',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    expiresAt: admin.firestore.Timestamp.fromMillis(expiresAtMs)
  });

  const inviteLink = `https://hlomo.com/join?invite=${inviteToken}`;
  const whatsAppShareLink = buildWhatsAppShareLink(inviteToken);
  return {
    success: true,
    inviteToken,
    inviteLink,
    whatsAppShareLink,
    maxUses,
    expiresAt: new Date(expiresAtMs).toISOString()
  };
});

/**
 * WhatsApp-native invite generation (direct export — NOT an onCall wrapper).
 *
 * Called server-side by webhook.js when an estate admin issues an invite command
 * over WhatsApp. Bypasses the HTTP callable layer entirely; admin identity is
 * already resolved by the webhook before this function is invoked.
 *
 * @param {string} communityId  - Firestore document ID of the estate (e.g. 'tracy09')
 * @param {string} adminUid     - Firebase Auth UID of the requesting admin (pre-validated by webhook)
 * @param {object} [opts]       - Optional overrides: { mode: 'single'|'bulk', maxUses, ttlHours }
 * @returns {Promise<{inviteToken:string, inviteLink:string, expiresAt:string, maxUses:number}>}
 */
async function generateWhatsAppInvite(communityId, adminUid, opts = {}) {
  if (!communityId || !adminUid) {
    throw new Error('generateWhatsAppInvite: communityId and adminUid are required');
  }

  const db = admin.firestore();
  const communityRef = db.collection('communities').doc(communityId);
  const communityDoc = await communityRef.get();

  if (!communityDoc.exists) {
    throw new Error(`generateWhatsAppInvite: community '${communityId}' not found`);
  }

  const communityData = communityDoc.data() || {};
  let isAdmin = hasCommunityAdminUid(communityData, adminUid);
  if (!isAdmin) {
    isAdmin = await hasMemberAdminRole(communityRef, adminUid);
  }
  if (!isAdmin) {
    throw new Error(`generateWhatsAppInvite: UID '${adminUid}' is not an admin of '${communityId}'`);
  }

  const mode = 'single';
  const isBulk = false;
  const maxUses = 1;
  const ttlHours = clampNumber(opts.ttlHours, 1, 168, 48);

  const inviteToken = db.collection('community_invites').doc().id;
  const now = Date.now();
  const expiresAtMs = now + ttlHours * 60 * 60 * 1000;
  const inviteRef = db.collection('community_invites').doc(inviteToken);

  await inviteRef.set({
    communityId,
    estateId: communityId,
    communityName: String(communityData.name || communityId),
    invitedBy: adminUid,
    source: 'whatsapp_admin',
    type: 'link',
    mode: isBulk ? 'bulk' : 'single',
    maxUses,
    remainingUses: maxUses,
    uses: 0,
    clicks: 0,
    status: 'pending',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    expiresAt: admin.firestore.Timestamp.fromMillis(expiresAtMs)
  });

  const inviteLink = `https://hlomo.com/join?invite=${inviteToken}`;
  const whatsAppShareLink = buildWhatsAppShareLink(inviteToken);

  return {
    inviteToken,
    inviteLink,
    whatsAppShareLink,
    maxUses,
    expiresAt: new Date(expiresAtMs).toISOString()
  };
}

exports.generateWhatsAppInvite = generateWhatsAppInvite;

exports.revokeInvite = onCall(async (request) => {
  const payload = request.data || {};
  const inviteToken = String(payload.inviteToken || '').trim();
  const uid = request.auth?.uid;

  if (!uid) {
    throw new HttpsError('unauthenticated', 'User must be authenticated');
  }

  if (!inviteToken) {
    throw new HttpsError('invalid-argument', 'inviteToken is required');
  }

  const db = admin.firestore();
  const inviteRef = db.collection('community_invites').doc(inviteToken);
  const inviteDoc = await inviteRef.get();

  if (!inviteDoc.exists) {
    throw new HttpsError('not-found', 'Invitation not found');
  }

  const inviteData = inviteDoc.data() || {};
  const communityId = String(inviteData.communityId || '').trim();
  if (!communityId) {
    throw new HttpsError('failed-precondition', 'Invitation missing community binding');
  }

  const communityRef = db.collection('communities').doc(communityId);
  const communityDoc = await communityRef.get();
  if (!communityDoc.exists) {
    throw new HttpsError('not-found', 'Community not found');
  }

  const communityData = communityDoc.data() || {};
  let isAdmin = hasCommunityAdminUid(communityData, uid);
  if (!isAdmin) {
    isAdmin = await hasMemberAdminRole(communityRef, uid);
  }

  if (!isAdmin) {
    throw new HttpsError('permission-denied', 'Only estate admins can revoke invites');
  }

  await inviteRef.update({
    status: 'revoked',
    revokedAt: admin.firestore.FieldValue.serverTimestamp(),
    revokedBy: uid,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  return {
    success: true,
    inviteToken,
    status: 'revoked'
  };
});

async function consumeWhatsAppInvite(inviteToken, senderPhone, context = {}) {
  const token = String(inviteToken || '').trim();
  const phone = normalizeWhatsAppPhone(senderPhone);

  if (!token) {
    throw new Error('inviteToken is required');
  }
  if (!phone) {
    throw new Error('sender phone is required');
  }

  const db = admin.firestore();
  const result = await db.runTransaction(async (tx) => {
    const inviteRef = db.collection('community_invites').doc(token);
    const inviteDoc = await tx.get(inviteRef);

    if (!inviteDoc.exists) {
      throw new Error('Invitation not found or expired');
    }

    const inviteData = inviteDoc.data() || {};
    const status = String(inviteData.status || '').toLowerCase();
    if (status === 'revoked') {
      throw new Error('This invitation has been revoked');
    }

    const expiresAt = inviteData.expiresAt && inviteData.expiresAt.toMillis
      ? inviteData.expiresAt.toMillis()
      : 0;
    if (!expiresAt || Date.now() > expiresAt) {
      throw new Error('This invitation has expired');
    }

    const maxUses = Math.max(1, Number(inviteData.maxUses || 1));
    const uses = Math.max(0, Number(inviteData.uses || 0));
    const remainingUsesRaw = inviteData.remainingUses;
    const remainingUses = Number.isFinite(Number(remainingUsesRaw))
      ? Number(remainingUsesRaw)
      : Math.max(0, maxUses - uses);

    if (remainingUses <= 0 || status === 'consumed') {
      throw new Error('This invitation has already been consumed');
    }

    const communityId = String(inviteData.communityId || '').trim();
    if (!communityId) {
      throw new Error('Invitation missing community binding');
    }

    const communityRef = db.collection('communities').doc(communityId);
    const communityDoc = await tx.get(communityRef);
    if (!communityDoc.exists) {
      throw new Error('Community not found');
    }

    const residentRef = db.collection('residents').doc(phone);
    const residentDoc = await tx.get(residentRef);
    const memberRef = communityRef.collection('members').doc(phone);
    const memberDoc = await tx.get(memberRef);

    if (!residentDoc.exists) {
      tx.set(residentRef, {
        phone,
        displayName: String(context.displayName || 'Resident').trim(),
        joinedEstates: [communityId],
        lastJoinedEstate: communityId,
        lastInviteToken: token,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    } else {
      tx.set(residentRef, {
        phone,
        joinedEstates: admin.firestore.FieldValue.arrayUnion(communityId),
        lastJoinedEstate: communityId,
        lastInviteToken: token,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    }

    tx.set(memberRef, {
      userId: phone,
      phone,
      role: 'member',
      joinedVia: 'whatsapp_key',
      joinedAt: admin.firestore.FieldValue.serverTimestamp(),
      invitedBy: inviteData.invitedBy || null,
      inviteToken: token
    }, { merge: true });

    tx.set(communityRef, {
      members: admin.firestore.FieldValue.arrayUnion(phone),
      memberIds: admin.firestore.FieldValue.arrayUnion(phone),
      memberPhones: admin.firestore.FieldValue.arrayUnion(phone),
      memberCount: memberDoc.exists
        ? admin.firestore.FieldValue.increment(0)
        : admin.firestore.FieldValue.increment(1),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    const nextRemaining = remainingUses - 1;
    const nextUses = uses + 1;
    tx.update(inviteRef, {
      uses: nextUses,
      remainingUses: nextRemaining,
      clicks: admin.firestore.FieldValue.increment(1),
      consumedByPhones: admin.firestore.FieldValue.arrayUnion(phone),
      lastConsumedByPhone: phone,
      lastConsumedAt: admin.firestore.FieldValue.serverTimestamp(),
      status: nextRemaining <= 0 ? 'consumed' : 'pending'
    });

    return {
      communityId,
      communityName: String((communityDoc.data() || {}).name || communityId),
      remainingUses: nextRemaining,
      consumed: nextRemaining <= 0
    };
  });

  return {
    success: true,
    ...result
  };
}

exports.consumeWhatsAppInvite = consumeWhatsAppInvite;

/**
 * Stage 1: Consume invite token with Firestore transaction (race-safe)
 */
exports.consumeInvite = onCall(async (request) => {
  const payload = request.data || {};
  const inviteToken = String(payload.inviteToken || '').trim();
  const uid = request.auth?.uid;

  if (!uid) {
    throw new HttpsError('unauthenticated', 'User must be authenticated');
  }

  if (!inviteToken) {
    throw new HttpsError('invalid-argument', 'inviteToken is required');
  }

  const db = admin.firestore();
  let userEmail = null;
  if (request.auth?.token?.email) {
    userEmail = String(request.auth.token.email).toLowerCase();
  } else {
    try {
      const userRecord = await admin.auth().getUser(uid);
      userEmail = userRecord.email ? String(userRecord.email).toLowerCase() : null;
    } catch (error) {
      userEmail = null;
    }
  }

  const result = await db.runTransaction(async (tx) => {
    const inviteRef = db.collection('community_invites').doc(inviteToken);
    const inviteDoc = await tx.get(inviteRef);

    if (!inviteDoc.exists) {
      throw new HttpsError('not-found', 'Invitation not found or expired');
    }

    const inviteData = inviteDoc.data() || {};
    const expiresAt = inviteData.expiresAt && inviteData.expiresAt.toMillis
      ? inviteData.expiresAt.toMillis()
      : 0;
    if (!expiresAt || Date.now() > expiresAt) {
      throw new HttpsError('failed-precondition', 'This invitation has expired');
    }

    const maxUses = Math.max(1, Number(inviteData.maxUses || 1));
    const uses = Math.max(0, Number(inviteData.uses || 0));
    const remainingUsesRaw = inviteData.remainingUses;
    const remainingUses = Number.isFinite(Number(remainingUsesRaw))
      ? Number(remainingUsesRaw)
      : Math.max(0, maxUses - uses);

    const status = String(inviteData.status || '').toLowerCase();
    if (status === 'revoked') {
      throw new HttpsError('failed-precondition', 'This invitation has been revoked');
    }

    if (remainingUses <= 0 || status === 'consumed') {
      throw new HttpsError('failed-precondition', 'This invitation has already been consumed');
    }

    const invitedEmail = inviteData.invitedEmail ? String(inviteData.invitedEmail).toLowerCase() : null;
    if (invitedEmail && userEmail && invitedEmail !== userEmail) {
      throw new HttpsError('permission-denied', 'This invitation was sent to a different email address');
    }

    const communityId = String(inviteData.communityId || '').trim();
    if (!communityId) {
      throw new HttpsError('failed-precondition', 'Invitation missing community binding');
    }

    const communityRef = db.collection('communities').doc(communityId);
    const communityDoc = await tx.get(communityRef);
    if (!communityDoc.exists) {
      throw new HttpsError('not-found', 'Community not found');
    }

    const memberRef = communityRef.collection('members').doc(uid);
    const memberDoc = await tx.get(memberRef);

    if (!memberDoc.exists) {
      tx.set(memberRef, {
        userId: uid,
        email: userEmail,
        role: 'member',
        joinedAt: admin.firestore.FieldValue.serverTimestamp(),
        invitedBy: inviteData.invitedBy || null,
        inviteToken
      }, { merge: true });
    }

    tx.set(communityRef, {
      members: admin.firestore.FieldValue.arrayUnion(uid),
      memberIds: admin.firestore.FieldValue.arrayUnion(uid),
      memberCount: memberDoc.exists
        ? admin.firestore.FieldValue.increment(0)
        : admin.firestore.FieldValue.increment(1),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    const nextRemaining = remainingUses - 1;
    const nextUses = uses + 1;
    tx.update(inviteRef, {
      uses: nextUses,
      remainingUses: nextRemaining,
      clicks: admin.firestore.FieldValue.increment(1),
      consumedBy: admin.firestore.FieldValue.arrayUnion(uid),
      lastConsumedBy: uid,
      lastConsumedAt: admin.firestore.FieldValue.serverTimestamp(),
      status: nextRemaining <= 0 ? 'consumed' : 'pending'
    });

    return {
      communityId,
      communityName: String((communityDoc.data() || {}).name || communityId),
      remainingUses: nextRemaining,
      consumed: nextRemaining <= 0
    };
  });

  return {
    success: true,
    ...result
  };
});

/**
 * Send email invitation via Resend
 */
exports.inviteMemberByEmail = onCall(
  { secrets: [resendApiKey] },
  async (request) => {
    const { communityId, email, inviterName, communityName, message } = request.data;
    const uid = request.auth?.uid;

    // Validate authentication
    if (!uid) {
      throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    // Validate inputs
    if (!communityId || !email) {
      throw new HttpsError('invalid-argument', 'Community ID and email are required');
    }

    try {
      // Verify user is admin of the community
      const communityRef = admin.firestore().collection('communities').doc(communityId);
      const communityDoc = await communityRef.get();

      if (!communityDoc.exists) {
        throw new HttpsError('not-found', 'Community not found');
      }

      const communityData = communityDoc.data();

      // Check if user is admin or creator
      const isCreator = communityData.createdBy === uid;
      const membersRef = communityRef.collection('members').where('userId', '==', uid);
      const memberSnap = await membersRef.get();
      const isAdmin = !memberSnap.empty && memberSnap.docs[0].data().role === 'admin';

      if (!isCreator && !isAdmin) {
        throw new HttpsError('permission-denied', 'Only admins can invite members');
      }

      // Generate invite token
      const inviteToken = admin.firestore().collection('community_invites').doc().id;
      const inviteLink = `https://hlomo.com/join?invite=${inviteToken}`;

      // Store invite in Firestore
      await admin.firestore().collection('community_invites').doc(inviteToken).set({
        communityId,
        communityName: communityData.name,
        invitedEmail: email.toLowerCase(),
        invitedBy: uid,
        inviterName: inviterName || 'A community member',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        expiresAt: admin.firestore.Timestamp.fromDate(
          new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
        ),
        status: 'pending',
        clicks: 0
      });

      // Send email via Resend
      const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #1A2B44 0%, #2D4263 100%); color: white; padding: 40px 30px; text-align: center; border-radius: 12px 12px 0 0; }
    .header h1 { margin: 0; font-size: 28px; }
    .content { background: white; padding: 40px 30px; border: 1px solid #e5e7eb; border-top: none; }
    .message-box { background: #FEF3E2; border-left: 4px solid #F97316; padding: 20px; margin: 20px 0; border-radius: 8px; }
    .button { display: inline-block; background: #F97316; color: white; padding: 16px 32px; text-decoration: none; border-radius: 8px; font-weight: 600; margin: 20px 0; }
    .button:hover { background: #EA580C; }
    .footer { background: #F9FAFB; padding: 30px; text-align: center; border-radius: 0 0 12px 12px; border: 1px solid #e5e7eb; border-top: none; }
    .footer p { margin: 5px 0; color: #6B7280; font-size: 14px; }
    .link-box { background: #F3F4F6; padding: 15px; border-radius: 8px; word-break: break-all; font-size: 12px; color: #6B7280; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🎉 You're Invited!</h1>
    </div>
    <div class="content">
      <p><strong>${inviterName}</strong> has invited you to join <strong>${communityData.name}</strong> on hlomo.</p>
      
      ${message ? `<div class="message-box"><strong>Personal message:</strong><br>"${message}"</div>` : ''}
      
      <p><strong>What is hlomo?</strong></p>
      <p>hlomo is an AI-supported community platform that helps groups stay connected without the chaos. We integrate with WhatsApp and use intelligent digital Residents (Steward for logistics, Harmony for wellbeing) to keep your community organized and thriving.</p>
      
      <p><strong>What's in it for you?</strong></p>
      <ul>
        <li>🤝 Stay connected with ${communityData.name}</li>
        <li>🤖 Get help from AI assistants that understand your community</li>
        <li>📅 Never miss important events or updates</li>
        <li>💙 Wellbeing check-ins and genuine connection</li>
      </ul>
      
      <center>
        <a href="${inviteLink}" class="button">Accept Invitation</a>
      </center>
      
      <div class="link-box">
        Or copy this link: ${inviteLink}
      </div>
      
      <p style="margin-top: 30px; font-size: 14px; color: #6B7280;">This invitation expires in 7 days.</p>
    </div>
    <div class="footer">
      <p><strong>hlomo</strong> | Resident Intelligence for Communities</p>
      <p>Building stronger connections, one community at a time.</p>
      <p style="margin-top: 15px;">
        <a href="https://hlomo.com" style="color: #F97316; text-decoration: none;">Visit our website</a> | 
        <a href="https://hlomo.com/our-story.html" style="color: #F97316; text-decoration: none;">Our Story</a>
      </p>
    </div>
  </div>
</body>
</html>`;

      const emailText = `
You're invited to join ${communityData.name} on hlomo!

${inviterName} has invited you to join their community on hlomo, an AI-supported platform that helps groups stay connected.

${message ? `Personal message: "${message}"` : ''}

Accept your invitation here: ${inviteLink}

This invitation expires in 7 days.

---
hlomo | Resident Intelligence for Communities
https://hlomo.com
`;

      const resendResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${resendApiKey.value()}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: 'hlomo <noreply@hlomo.com>',
          to: [email],
          subject: `${inviterName} invited you to join ${communityData.name} on hlomo`,
          html: emailHtml,
          text: emailText
        })
      });

      if (!resendResponse.ok) {
        const errorData = await resendResponse.json();
        console.error('Resend API error:', errorData);
        throw new HttpsError('internal', `Failed to send email: ${errorData.message || 'Unknown error'}`);
      }

      const resendData = await resendResponse.json();

      // Log the invitation
      await admin.firestore().collection('community_invites').doc(inviteToken).update({
        emailSent: true,
        emailId: resendData.id,
        sentAt: admin.firestore.FieldValue.serverTimestamp()
      });

      return {
        success: true,
        inviteToken,
        inviteLink,
        emailId: resendData.id,
        message: 'Invitation sent successfully'
      };

    } catch (error) {
      console.error('Error inviting member:', error);
      
      if (error instanceof HttpsError) {
        throw error;
      }
      
      throw new HttpsError('internal', error.message || 'Failed to send invitation');
    }
  }
);

/**
 * Generate shareable invite link (no email)
 */
exports.generateInviteLink = onCall(
  async (request) => {
    const { communityId, expiryDays = 7 } = request.data;
    const uid = request.auth?.uid;

    if (!uid) {
      throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    if (!communityId) {
      throw new HttpsError('invalid-argument', 'Community ID is required');
    }

    try {
      // Verify user is admin of the community
      const communityRef = admin.firestore().collection('communities').doc(communityId);
      const communityDoc = await communityRef.get();

      if (!communityDoc.exists) {
        throw new HttpsError('not-found', 'Community not found');
      }

      const communityData = communityDoc.data();
      const isCreator = communityData.createdBy === uid;
      const membersRef = communityRef.collection('members').where('userId', '==', uid);
      const memberSnap = await membersRef.get();
      const isAdmin = !memberSnap.empty && memberSnap.docs[0].data().role === 'admin';

      if (!isCreator && !isAdmin) {
        throw new HttpsError('permission-denied', 'Only admins can generate invite links');
      }

      // Generate invite token
      const inviteToken = admin.firestore().collection('community_invites').doc().id;
      const inviteLink = `https://hlomo.com/join?invite=${inviteToken}`;

      // Store invite in Firestore
      await admin.firestore().collection('community_invites').doc(inviteToken).set({
        communityId,
        communityName: communityData.name,
        invitedBy: uid,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        expiresAt: admin.firestore.Timestamp.fromDate(
          new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000)
        ),
        status: 'pending',
        type: 'link', // vs 'email'
        clicks: 0,
        maxUses: 1,
        remainingUses: 1,
        mode: 'single'
      });

      return {
        success: true,
        inviteToken,
        inviteLink,
        expiresAt: new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString()
      };

    } catch (error) {
      console.error('Error generating invite link:', error);
      
      if (error instanceof HttpsError) {
        throw error;
      }
      
      throw new HttpsError('internal', 'Failed to generate invite link');
    }
  }
);

/**
 * Accept community invitation
 */
exports.acceptInvite = onCall(
  async (request) => {
    const { inviteToken } = request.data;
    const uid = request.auth?.uid;

    if (!uid) {
      throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    if (!inviteToken) {
      throw new HttpsError('invalid-argument', 'Invite token is required');
    }

    try {
      const inviteRef = admin.firestore().collection('community_invites').doc(inviteToken);
      const inviteDoc = await inviteRef.get();

      if (!inviteDoc.exists) {
        throw new HttpsError('not-found', 'Invitation not found or expired');
      }

      const inviteData = inviteDoc.data();

      // Check if invite is expired
      if (inviteData.expiresAt.toDate() < new Date()) {
        throw new HttpsError('failed-precondition', 'This invitation has expired');
      }

      // Check if invite was already used (for email invites)
      if (inviteData.status === 'accepted') {
        throw new HttpsError('failed-precondition', 'This invitation has already been used');
      }

      // Get user email
      const userRecord = await admin.auth().getUser(uid);
      const userEmail = userRecord.email?.toLowerCase();

      // If it's an email invite, verify the email matches
      if (inviteData.invitedEmail && inviteData.invitedEmail !== userEmail) {
        throw new HttpsError('permission-denied', 'This invitation was sent to a different email address');
      }

      const communityRef = admin.firestore().collection('communities').doc(inviteData.communityId);
      
      // Add user to community members array
      await communityRef.update({
        members: admin.firestore.FieldValue.arrayUnion(uid),
        memberCount: admin.firestore.FieldValue.increment(1),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // Add member document
      await communityRef.collection('members').add({
        userId: uid,
        email: userEmail,
        role: 'member',
        joinedAt: admin.firestore.FieldValue.serverTimestamp(),
        invitedBy: inviteData.invitedBy,
        inviteToken: inviteToken
      });

      // Update invite status
      await inviteRef.update({
        status: 'accepted',
        acceptedBy: uid,
        acceptedAt: admin.firestore.FieldValue.serverTimestamp(),
        clicks: admin.firestore.FieldValue.increment(1)
      });

      // Send welcome email
      try {
        const communityDoc = await communityRef.get();
        const communityData = communityDoc.data();
        
        const welcomeEmailHtml = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #F97316 0%, #EA580C 100%); color: white; padding: 40px 30px; text-align: center; border-radius: 12px 12px 0 0; }
    .header h1 { margin: 0; font-size: 28px; }
    .content { background: white; padding: 40px 30px; border: 1px solid #e5e7eb; border-top: none; }
    .highlight-box { background: #FEF3E2; border-left: 4px solid #F97316; padding: 20px; margin: 20px 0; border-radius: 8px; }
    .button { display: inline-block; background: #F97316; color: white; padding: 16px 32px; text-decoration: none; border-radius: 8px; font-weight: 600; margin: 20px 0; }
    .footer { background: #F9FAFB; padding: 30px; text-align: center; border-radius: 0 0 12px 12px; border: 1px solid #e5e7eb; border-top: none; }
    .footer p { margin: 5px 0; color: #6B7280; font-size: 14px; }
    .resident-card { background: white; border: 2px solid #e5e7eb; border-radius: 12px; padding: 20px; margin: 15px 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🎉 Welcome to ${communityData.name}!</h1>
      <p style="margin: 10px 0 0 0; opacity: 0.9; font-size: 18px;">You're now part of something special</p>
    </div>
    <div class="content">
      <p>Hi there! 👋</p>
      
      <p>Welcome to <strong>${communityData.name}</strong> on hlomo. We're excited to have you here!</p>
      
      <div class="highlight-box">
        <h3 style="margin-top: 0; color: #F97316;">What's hlomo?</h3>
        <p style="margin-bottom: 0;">hlomo is an AI-supported platform that helps communities stay connected without the chaos. Think of it as your community's intelligent assistant.</p>
      </div>
      
      <h3 style="color: #1A2B44;">Meet Your AI Residents</h3>
      <p>Every community on hlomo has two AI Residents who help keep things running smoothly:</p>
      
      <div class="resident-card">
        <div style="display: flex; align-items: center; margin-bottom: 15px;">
          <div style="font-size: 36px; margin-right: 15px;">🤙</div>
          <div>
            <h4 style="margin: 0; color: #F97316;">Steward - Your Logistics Legend</h4>
            <p style="margin: 5px 0 0 0; color: #6B7280; font-size: 14px;">Detects events, sends reminders, keeps plans organized</p>
          </div>
        </div>
        <p style="margin: 0; font-size: 14px; color: #4B5563;">Steward listens to group chats and automatically detects when someone mentions plans like "braai next Saturday" or "meeting at 2pm". He'll log the event and send reminders so nothing falls through the cracks.</p>
      </div>
      
      <div class="resident-card">
        <div style="display: flex; align-items: center; margin-bottom: 15px;">
          <div style="font-size: 36px; margin-right: 15px;">💙</div>
          <div>
            <h4 style="margin: 0; color: #F59E0B;">Harmony - Your Care Companion</h4>
            <p style="margin: 5px 0 0 0; color: #6B7280; font-size: 14px;">Checks in on wellbeing, nurtures connections, offers support</p>
          </div>
        </div>
        <p style="margin: 0; font-size: 14px; color: #4B5563;">Harmony keeps an eye on community health and reaches out when someone seems quiet or stressed. She's here for the important human stuff - making sure everyone feels included and supported.</p>
      </div>
      
      <h3 style="color: #1A2B44; margin-top: 30px;">Getting Started</h3>
      <ol style="color: #4B5563;">
        <li style="margin-bottom: 10px;"><strong>Visit your dashboard</strong> to see community activity and updates</li>
        <li style="margin-bottom: 10px;"><strong>Connect WhatsApp</strong> (if your community uses it) to let Steward and Harmony (your digital assistants) help with organization</li>
        <li style="margin-bottom: 10px;"><strong>Introduce yourself</strong> - say hi to the community!</li>
      </ol>
      
      <center>
        <a href="https://hlomo-8ba54.web.app/dashboard.html" class="button">Go to Dashboard</a>
      </center>
      
      <div style="background: #EFF6FF; border-radius: 8px; padding: 20px; margin-top: 30px;">
        <p style="margin: 0; font-size: 14px; color: #1E40AF;"><strong>💡 Pro Tip:</strong> The more the community uses hlomo, the better Steward and Harmony understand your group's culture and needs. They learn over time to serve you better!</p>
      </div>
    </div>
    <div class="footer">
      <p><strong>hlomo</strong> | Resident Intelligence for Communities</p>
      <p>Questions? Email <a href="mailto:hello@hlomo.com" style="color: #F97316; text-decoration: none;">hello@hlomo.com</a></p>
      <p style="margin-top: 15px;">
        <a href="https://hlomo.com" style="color: #F97316; text-decoration: none;">Visit our website</a> | 
        <a href="https://hlomo.com/our-story.html" style="color: #F97316; text-decoration: none;">Our Story</a>
      </p>
    </div>
  </div>
</body>
</html>`;

        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendApiKey.value()}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: 'hlomo <noreply@hlomo.com>',
            to: [userEmail],
            subject: `Welcome to ${communityData.name} on hlomo! 🎉`,
            html: welcomeEmailHtml
          })
        });
      } catch (emailError) {
        console.error('Failed to send welcome email:', emailError);
        // Don't fail the whole operation if email fails
      }

      return {
        success: true,
        communityId: inviteData.communityId,
        communityName: inviteData.communityName
      };

    } catch (error) {
      console.error('Error accepting invite:', error);
      
      if (error instanceof HttpsError) {
        throw error;
      }
      
      throw new HttpsError('internal', 'Failed to accept invitation');
    }
  }
);
