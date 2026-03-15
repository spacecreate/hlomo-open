// ==========================================
// 1. PRISTINE GLOBAL IMPORTS
// ==========================================
const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { v4: uuidv4 } = require('uuid');
const axios = require("axios");
const { ADMIN_PHONE_NUMBERS } = require('../config');

if (!admin.apps.length) {
    admin.initializeApp();
}
const db = admin.firestore();
const TRIAGE_BUCKET = 'hlomo-8ba54.appspot.com';
const MAX_MEDIA_BYTES = Number(process.env.WHATSAPP_MEDIA_MAX_BYTES || (16 * 1024 * 1024));
const STEWARD_PROCESS_TIMEOUT_MS = Number(process.env.STEWARD_PROCESS_TIMEOUT_MS || 60000);
const APP_BASE_URL = String(process.env.HLOMO_APP_URL || 'https://hlomo.com').replace(/\/$/, '');
const FALLBACK_LIBRARY_URL = `${APP_BASE_URL}/articles.html`;
const REGRET_PURGE_COLLECTIONS = [
    'gallery_pending',
    'events_pending',
    'tickets_pending',
    'catalogue_pending',
    'finance_pending'
];
const SOVEREIGN_KEY_REGEX = /(?:key\s*is:?\s*|invite=)([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/i;
const ADMIN_AUTHORIZE_REGEX = /^\s*(?:hey\s+)?steward[,:\s-]*authorize\s+(.+)$/i;
const DESK_LOGIN_REGEX = /^\s*(?:hey\s+)?steward[,:\s-]*(?:desk|login)(?:\s+(?:for\s+)?([a-z0-9_-]{2,64}))?\s*$/i;
const MEMBER_INVITE_REGEX = /^\s*(?:hey\s+)?steward[,:\s-]*(?:generate|create|make|send|issue)\s+(?:an?\s+)?invite(?:\s+link)?(?:\s+for\s+(.+))?\s*$/i;
const ESTATE_RULE_SET_REGEX = /^\s*(?:hey\s+)?steward[,:\s-]*(?:set|update)\s+(?:estate\s+)?rule(?:\s+for\s+([a-z0-9_-]{2,64}))?\s*:\s*(.+)$/i;
const ESTATE_RULE_CLEAR_REGEX = /^\s*(?:hey\s+)?steward[,:\s-]*(?:clear|remove)\s+(?:estate\s+)?rule(?:\s+for\s+([a-z0-9_-]{2,64}))?\s*$/i;
const DEFAULT_RULE_TTL_HOURS = Math.max(1, Number(process.env.ONBOARDING_RULE_TTL_HOURS || 72));

async function fetchMetaMediaMetadata(mediaId) {
    if (!mediaId) return null;
    if (!process.env.META_ACCESS_TOKEN) return null;

    const response = await axios.get(`https://graph.facebook.com/v18.0/${mediaId}`, {
        headers: { Authorization: `Bearer ${process.env.META_ACCESS_TOKEN}` },
        timeout: 12000
    });

    return response.data || null;
}

function withTimeout(promise, timeoutMs, timeoutErrorMessage) {
    return Promise.race([
        promise,
        new Promise((_, reject) => {
            setTimeout(() => reject(new Error(timeoutErrorMessage)), timeoutMs);
        })
    ]);
}

function isMediaTooLarge(fileSize) {
    const size = Number(fileSize || 0);
    if (!Number.isFinite(size) || size <= 0) return false;
    return size > MAX_MEDIA_BYTES;
}

function buildOversizeReply(messageType) {
    if (messageType === 'audio') {
        return 'Your voice note is a bit too large for my current bandwidth. Could you summarize it for me in a shorter note?';
    }
    if (messageType === 'video') {
        return 'This video file is larger than my current intake limit. Please resend a shorter clip or a text summary so I can route it immediately.';
    }
    return 'This file is larger than my current intake limit. Please resend a smaller version or include a short text summary so I can continue.';
}

function buildTimeoutReply(messageType) {
    if (messageType === 'audio') {
        return 'Your voice note is a bit too large for my current bandwidth. Could you summarize it for me?';
    }
    return 'I could not process that media in time on this pass. Please resend a smaller file or summarize the request in text.';
}

async function sendWhatsAppText(to, phoneId, body) {
    const messagePayload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'text',
        text: {
            preview_url: false,
            body
        }
    };

    await axios.post(`https://graph.facebook.com/v18.0/${phoneId}/messages`, messagePayload, {
        headers: { Authorization: `Bearer ${process.env.META_ACCESS_TOKEN}` },
        timeout: 30000
    });
}

function extractSovereignInviteToken(rawText) {
    const value = String(rawText || '');
    const match = value.match(SOVEREIGN_KEY_REGEX);
    return match ? String(match[1]).toLowerCase() : null;
}

async function resolveCanonicalCommunityId(rawCommunityId) {
    const communityId = String(rawCommunityId || '').trim();
    if (!communityId) return null;

    const communityDoc = await db.collection('communities').doc(communityId).get();
    if (!communityDoc.exists) return null;
    return communityId;
}

function normalizePhone(rawPhone) {
    return String(rawPhone || '').replace(/\D/g, '');
}

function parseAdminAuthorizeCommand(rawText) {
    const text = String(rawText || '').trim();
    const commandMatch = text.match(ADMIN_AUTHORIZE_REGEX);
    if (!commandMatch) return null;

    const payload = String(commandMatch[1] || '').trim();
    if (!payload) return null;

    let targetValue = payload;
    let communityHint = null;
    const scopedMatch = payload.match(/^(.+?)\s+(?:for|in)\s+([a-z0-9_-]{2,64})$/i);
    if (scopedMatch) {
        targetValue = String(scopedMatch[1] || '').trim();
        communityHint = String(scopedMatch[2] || '').trim().toLowerCase();
    }

    const targetPhone = normalizePhone(targetValue);
    const targetLabel = targetPhone ? targetPhone : targetValue;
    return {
        targetLabel,
        targetPhone,
        communityHint
    };
}

function parseDeskLoginCommand(rawText) {
    const text = String(rawText || '').trim();
    const match = text.match(DESK_LOGIN_REGEX);
    if (!match) return null;

    const estateHint = String(match[1] || '').trim().toLowerCase();
    return {
        estateHint: estateHint || null
    };
}

function parseMemberInviteCommand(rawText) {
    const text = String(rawText || '').trim();
    const match = text.match(MEMBER_INVITE_REGEX);
    if (!match) return null;

    const target = String(match[1] || '').trim() || null;
    const targetPhone = target ? normalizePhone(target) : null;
    return {
        targetLabel: (targetPhone && targetPhone.length >= 7) ? targetPhone : (target || 'a new member'),
        targetPhone: (targetPhone && targetPhone.length >= 7) ? targetPhone : null
    };
}

function parseEstateRuleCommand(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return null;

    const clearMatch = text.match(ESTATE_RULE_CLEAR_REGEX);
    if (clearMatch) {
        return {
            action: 'clear',
            communityHint: String(clearMatch[1] || '').trim().toLowerCase() || null,
            directive: '',
            ttlHours: 0
        };
    }

    const setMatch = text.match(ESTATE_RULE_SET_REGEX);
    if (!setMatch) return null;

    const communityHint = String(setMatch[1] || '').trim().toLowerCase() || null;
    const directiveRaw = String(setMatch[2] || '').trim();
    if (!directiveRaw) return null;

    const ttlMatch = directiveRaw.match(/\s+ttl\s*=\s*(\d{1,3})\s*h\s*$/i);
    const ttlHours = ttlMatch
        ? Math.max(1, Math.min(168, Number(ttlMatch[1] || DEFAULT_RULE_TTL_HOURS)))
        : DEFAULT_RULE_TTL_HOURS;
    const directive = ttlMatch
        ? directiveRaw.replace(/\s+ttl\s*=\s*\d{1,3}\s*h\s*$/i, '').trim()
        : directiveRaw;
    if (!directive) return null;

    return {
        action: 'set',
        communityHint,
        directive,
        ttlHours
    };
}

function toE164Phone(rawPhone) {
    const digits = normalizePhone(rawPhone);
    if (!digits) return null;
    return `+${digits}`;
}

async function ensureAuthUserForPhone(rawPhone) {
    const e164 = toE164Phone(rawPhone);
    if (!e164) throw new Error('invalid_phone_number');

    try {
        const existing = await admin.auth().getUserByPhoneNumber(e164);
        return existing;
    } catch (error) {
        if (error && error.code === 'auth/user-not-found') {
            const created = await admin.auth().createUser({
                phoneNumber: e164,
                displayName: 'Steward User'
            });
            return created;
        }
        throw error;
    }
}

async function resolveActiveEstateForMagicLink(senderPhone, estateHint) {
    const hinted = await resolveCanonicalCommunityId(estateHint);
    if (hinted) {
        return { communityId: hinted, options: [] };
    }

    const fromConversation = await resolveResidentEstate(senderPhone);
    if (fromConversation) {
        return { communityId: fromConversation, options: [] };
    }

    const phone = normalizePhone(senderPhone);
    if (!phone) {
        return { communityId: null, options: [] };
    }

    const found = new Set();
    const searchSpecs = [
        { field: 'adminPhone', value: phone },
        { field: 'phoneNumber', value: phone },
        { field: 'whatsappPhone', value: phone },
        { field: 'memberPhones', value: phone, array: true }
    ];

    for (const spec of searchSpecs) {
        const q = spec.array
            ? db.collection('communities').where(spec.field, 'array-contains', spec.value)
            : db.collection('communities').where(spec.field, '==', spec.value);
        const snap = await q.limit(10).get();
        snap.forEach((doc) => found.add(doc.id));
    }

    const residentDoc = await db.collection('residents').doc(phone).get();
    if (residentDoc.exists) {
        const residentData = residentDoc.data() || {};
        const joined = Array.isArray(residentData.joinedEstates) ? residentData.joinedEstates : [];
        joined.forEach((id) => found.add(String(id || '').trim()));
        const lastJoined = String(residentData.lastJoinedEstate || '').trim();
        if (lastJoined) found.add(lastJoined);
    }

    const options = Array.from(found).filter(Boolean);
    if (options.length === 1) {
        return { communityId: options[0], options };
    }

    return { communityId: null, options };
}

async function handleDeskLoginCommand({ senderPhone, phoneId, command }) {
    const sender = normalizePhone(senderPhone);
    if (!sender) {
        await sendWhatsAppText(senderPhone, phoneId, 'I could not verify your phone identity for Desk access.');
        return { status: 'desk_login_invalid_phone' };
    }

    const estateResolution = await resolveActiveEstateForMagicLink(sender, command.estateHint);
    if (!estateResolution.communityId) {
        if (estateResolution.options.length > 1) {
            await sendWhatsAppText(
                senderPhone,
                phoneId,
                `I found multiple estates on your keyring: ${estateResolution.options.join(', ')}. Reply: Steward, desk <communityId>.`
            );
            return { status: 'desk_login_ambiguous_estate', estates: estateResolution.options };
        }

        await sendWhatsAppText(
            senderPhone,
            phoneId,
            'I could not resolve your active estate. Reply: Steward, desk <communityId>.'
        );
        return { status: 'desk_login_missing_estate' };
    }

    const authUser = await ensureAuthUserForPhone(sender);
    const customToken = await admin.auth().createCustomToken(authUser.uid);
    const baseUrl = String(process.env.HLOMO_APP_URL || 'https://hlomo.com').replace(/\/$/, '');
    const magicLink = `${baseUrl}/magic?token=${encodeURIComponent(customToken)}&estate=${encodeURIComponent(estateResolution.communityId)}`;

    await db.collection('magic_login_audit').add({
        uid: authUser.uid,
        phone: sender,
        communityId: estateResolution.communityId,
        issuedAt: admin.firestore.FieldValue.serverTimestamp(),
        source: 'whatsapp_command'
    });

    await sendWhatsAppText(
        senderPhone,
        phoneId,
        `Here is your secure Desk access. Click this link on your desktop or tablet to enter the vault: ${magicLink}`
    );

    return {
        status: 'desk_login_link_issued',
        communityId: estateResolution.communityId,
        uid: authUser.uid
    };
}

function extractOnboardingMessage(sequenceData, communityId) {
    if (!sequenceData || typeof sequenceData !== 'object') {
        return `Understood. You are now authorized for ${communityId}. Welcome to the Desk.`;
    }

    if (typeof sequenceData.welcomeMessage === 'string' && sequenceData.welcomeMessage.trim()) {
        return sequenceData.welcomeMessage.trim();
    }
    if (typeof sequenceData.welcome_text === 'string' && sequenceData.welcome_text.trim()) {
        return sequenceData.welcome_text.trim();
    }
    if (typeof sequenceData.initialMessage === 'string' && sequenceData.initialMessage.trim()) {
        return sequenceData.initialMessage.trim();
    }
    if (typeof sequenceData.message === 'string' && sequenceData.message.trim()) {
        return sequenceData.message.trim();
    }
    if (Array.isArray(sequenceData.steps) && sequenceData.steps.length > 0) {
        const firstStep = sequenceData.steps[0] || {};
        const stepMessage = firstStep.message || firstStep.text || firstStep.content;
        if (typeof stepMessage === 'string' && stepMessage.trim()) {
            return stepMessage.trim();
        }
    }

    return `Understood. You are now authorized for ${communityId}. Welcome to the Desk.`;
}

async function getCommunityOnboardingNarrative(communityId) {
    const fallback = `Understood. You are now authorized for ${communityId}. Welcome to the Desk.`;
    if (!communityId) return fallback;

    try {
        const refs = [
            db.collection('communities').doc(communityId).collection('onboarding_sequence').doc('default'),
            db.collection('communities').doc(communityId).collection('onboarding_sequence').doc('welcome'),
            db.collection('onboarding_sequences').doc(communityId),
            db.collection('onboarding_sequence').doc(communityId)
        ];

        for (const ref of refs) {
            const snap = await ref.get();
            if (snap.exists) {
                return extractOnboardingMessage(snap.data() || {}, communityId);
            }
        }
    } catch (error) {
        console.warn('Onboarding narrative fetch failed:', error.message || error);
    }

    return fallback;
}

async function resolveCommunityForAdminCommand(senderPhone, communityHint) {
    const canonicalHint = await resolveCanonicalCommunityId(communityHint);
    if (canonicalHint) return canonicalHint;

    const phone = normalizePhone(senderPhone);
    if (!phone) return null;

    const searchSpecs = [
        { field: 'adminPhone', value: phone },
        { field: 'phoneNumber', value: phone },
        { field: 'whatsappPhone', value: phone }
    ];

    for (const spec of searchSpecs) {
        const snap = await db.collection('communities').where(spec.field, '==', spec.value).limit(1).get();
        if (!snap.empty) return snap.docs[0].id;
    }

    return null;
}

async function findTrustedAdminUid(communityId) {
    const communityDoc = await db.collection('communities').doc(communityId).get();
    if (!communityDoc.exists) return null;
    const data = communityDoc.data() || {};
    const admins = Array.isArray(data.admins) ? data.admins : [];
    const adminUIDs = Array.isArray(data.adminUIDs) ? data.adminUIDs : [];
    const uid = String(adminUIDs[0] || admins[0] || '').trim();
    return uid || null;
}

async function handleAdminAuthorizeCommand({ senderPhone, phoneId, command }) {
    const normalizedSender = normalizePhone(senderPhone);
    const isWhitelistedAdmin = Array.isArray(ADMIN_PHONE_NUMBERS)
        ? ADMIN_PHONE_NUMBERS.map(normalizePhone).includes(normalizedSender)
        : false;

    if (!isWhitelistedAdmin) {
        await sendWhatsAppText(
            senderPhone,
            phoneId,
            'Authorization denied. This command is reserved for estate admins on the Sovereign allow list.'
        );
        return { status: 'admin_authorize_denied' };
    }

    const communityId = await resolveCommunityForAdminCommand(normalizedSender, command.communityHint);
    if (!communityId) {
        await sendWhatsAppText(
            senderPhone,
            phoneId,
            'I could not resolve a canonical community ID for this authorization command. Use: Steward, authorize <name or number> for <communityId>.'
        );
        return { status: 'admin_authorize_missing_community' };
    }

    const trustedAdminUid = await findTrustedAdminUid(communityId);
    if (!trustedAdminUid) {
        await sendWhatsAppText(
            senderPhone,
            phoneId,
            `I found ${communityId}, but no trusted admin UID is configured yet. Patch admins/adminUIDs and retry.`
        );
        return { status: 'admin_authorize_missing_uid' };
    }

    const { generateWhatsAppInvite } = require('../inviteMembers.js');
    const invite = await generateWhatsAppInvite(communityId, trustedAdminUid, { ttlHours: 48 });
    await db.collection('community_invites').doc(invite.inviteToken).set({
        requestedByPhone: normalizedSender,
        requestedForLabel: command.targetLabel || null,
        requestedForPhone: command.targetPhone || null,
        source: 'whatsapp_admin_command'
    }, { merge: true });

    const shareLink = invite.whatsAppShareLink || `https://wa.me/27722017574?text=${encodeURIComponent(`Hello Steward. My Sovereign Key is: ${invite.inviteToken}`)}`;
    await sendWhatsAppText(
        senderPhone,
        phoneId,
        `Key issued for ${command.targetLabel}. Share this WhatsApp link:\n${shareLink}\n\nToken: ${invite.inviteToken}`
    );

    return {
        status: 'admin_authorize_success',
        communityId,
        inviteToken: invite.inviteToken
    };
}

async function handleMemberInviteCommand({ senderPhone, phoneId, command }) {
    const normalizedSender = normalizePhone(senderPhone);

    // Per-estate admin check: resolve via Firestore community lookup, not global allowlist.
    const communityId = await resolveCommunityForAdminCommand(normalizedSender, null);
    if (!communityId) {
        await sendWhatsAppText(
            senderPhone,
            phoneId,
            'I could not find an estate linked to your number. Only registered estate admins can generate invite links via WhatsApp.'
        );
        return { status: 'member_invite_denied_no_estate' };
    }

    const trustedAdminUid = await findTrustedAdminUid(communityId);
    if (!trustedAdminUid) {
        await sendWhatsAppText(
            senderPhone,
            phoneId,
            `Found your estate (${communityId}), but no admin UID is configured yet. Please contact Hlomo support.`
        );
        return { status: 'member_invite_missing_uid' };
    }

    const { generateWhatsAppInvite } = require('../inviteMembers.js');
    const invite = await generateWhatsAppInvite(communityId, trustedAdminUid, { ttlHours: 48 });
    await db.collection('community_invites').doc(invite.inviteToken).set({
        requestedByPhone: normalizedSender,
        requestedForLabel: command.targetLabel || null,
        requestedForPhone: command.targetPhone || null,
        source: 'whatsapp_natural_language_invite'
    }, { merge: true });

    const shareLink = invite.whatsAppShareLink || `https://wa.me/27722017574?text=${encodeURIComponent(`Hello Steward. My Sovereign Key is: ${invite.inviteToken}`)}`;
    await sendWhatsAppText(
        senderPhone,
        phoneId,
        `Understood. Invite link generated for ${command.targetLabel}. Share this link:\n${shareLink}\n\nToken expires in 48 hours.`
    );

    return {
        status: 'member_invite_success',
        communityId,
        inviteToken: invite.inviteToken
    };
}

async function handleEstateRuleCommand({ senderPhone, phoneId, command }) {
    const normalizedSender = normalizePhone(senderPhone);
    const isWhitelistedAdmin = Array.isArray(ADMIN_PHONE_NUMBERS)
        ? ADMIN_PHONE_NUMBERS.map(normalizePhone).includes(normalizedSender)
        : false;

    if (!isWhitelistedAdmin) {
        await sendWhatsAppText(
            senderPhone,
            phoneId,
            'Rule update denied. This command is reserved for estate admins on the Sovereign allow list.'
        );
        return { status: 'estate_rule_denied' };
    }

    const communityId = await resolveCommunityForAdminCommand(normalizedSender, command.communityHint);
    if (!communityId) {
        await sendWhatsAppText(
            senderPhone,
            phoneId,
            'I could not resolve a canonical community ID for this rule command. Use: Steward, set rule for <communityId>: <directive>.'
        );
        return { status: 'estate_rule_missing_community' };
    }

    const communityRef = db.collection('communities').doc(communityId);
    const now = Date.now();

    if (command.action === 'clear') {
        await communityRef.set({
            onboarding_directive: admin.firestore.FieldValue.delete(),
            onboarding_directive_expires_at: 0,
            onboarding_directive_updated_at: now,
            onboarding_directive_updated_by_phone: normalizedSender
        }, { merge: true });

        await db.collection('estate_rule_audit').add({
            action: 'clear',
            communityId,
            updatedByPhone: normalizedSender,
            source: 'whatsapp_desk_command',
            timestamp: now
        });

        await sendWhatsAppText(
            senderPhone,
            phoneId,
            `Understood. Estate rule cleared for ${communityId}. The Steward will now run on default Estate Law only.`
        );

        return {
            status: 'estate_rule_cleared',
            communityId
        };
    }

    const expiresAt = now + (Number(command.ttlHours || DEFAULT_RULE_TTL_HOURS) * 60 * 60 * 1000);
    await communityRef.set({
        onboarding_directive: String(command.directive),
        onboarding_directive_expires_at: expiresAt,
        onboarding_directive_updated_at: now,
        onboarding_directive_updated_by_phone: normalizedSender
    }, { merge: true });

    await db.collection('estate_rule_audit').add({
        action: 'set',
        communityId,
        directive: String(command.directive),
        ttlHours: Number(command.ttlHours || DEFAULT_RULE_TTL_HOURS),
        expiresAt,
        updatedByPhone: normalizedSender,
        source: 'whatsapp_desk_command',
        timestamp: now
    });

    await sendWhatsAppText(
        senderPhone,
        phoneId,
        `Understood. Estate rule updated for ${communityId} and active for ${Number(command.ttlHours || DEFAULT_RULE_TTL_HOURS)} hours.`
    );

    return {
        status: 'estate_rule_updated',
        communityId,
        expiresAt
    };
}

function formatEstateLabel(estateId) {
    const value = String(estateId || '').trim();
    if (!value || value === 'unknown_estate') return '';
    return value.toLowerCase();
}

function buildLibraryLink(estateId) {
    const label = formatEstateLabel(estateId);
    if (!label) return FALLBACK_LIBRARY_URL;
    return `${APP_BASE_URL}/e/${encodeURIComponent(label)}/articles`;
}

async function resolveResidentEstate(threadId) {
    if (!threadId) return null;

    const conversationDoc = await db.collection('conversations').doc(threadId).get();
    if (!conversationDoc.exists) return null;

    const data = conversationDoc.data() || {};
    const directEstate = data.estateId || data.estate_id || null;
    if (directEstate) {
        const canonicalId = await resolveCanonicalCommunityId(directEstate);
        if (canonicalId) return canonicalId;
    }

    return null;
}

async function purgeQueueArtifactsBySource({ threadId, sourceMessageId, pendingAssetId }) {
    const deletedPaths = new Set();

    for (const collectionName of REGRET_PURGE_COLLECTIONS) {
        const refs = [];

        if (sourceMessageId) {
            const sourceSnap = await db.collection(collectionName)
                .where('threadId', '==', String(threadId || ''))
                .where('source_message_id', '==', String(sourceMessageId))
                .limit(10)
                .get();
            sourceSnap.forEach((doc) => refs.push(doc.ref));

            const storySnap = await db.collection(collectionName)
                .where('threadId', '==', String(threadId || ''))
                .where('story_source_message_id', '==', String(sourceMessageId))
                .limit(10)
                .get();
            storySnap.forEach((doc) => refs.push(doc.ref));
        }

        if (pendingAssetId) {
            const mediaSnap = await db.collection(collectionName)
                .where('threadId', '==', String(threadId || ''))
                .where('mediaId', '==', String(pendingAssetId))
                .limit(10)
                .get();
            mediaSnap.forEach((doc) => refs.push(doc.ref));
        }

        for (const ref of refs) {
            const doc = await ref.get();
            if (!doc.exists) continue;
            const payload = doc.data() || {};
            if (payload.triageVaultPath) {
                deletedPaths.add(String(payload.triageVaultPath));
            }
            await ref.delete();
        }
    }

    return Array.from(deletedPaths);
}

async function processRegretTrigger(threadId, phoneId, options = {}) {
    if (!threadId) return false;

    const conversationRef = db.collection('conversations').doc(threadId);
    const conversationDoc = await conversationRef.get();
    if (!conversationDoc.exists) return false;

    const data = conversationDoc.data() || {};
    const targetSourceMessageId = String(options.targetSourceMessageId || '').trim() || null;
    const explicitTarget = Boolean(targetSourceMessageId);
    const pendingTimestamp = Number(data.pending_timestamp || 0);
    const withinWindow = pendingTimestamp > 0 && (Date.now() - pendingTimestamp) <= 60000;
    if (!withinWindow && !explicitTarget) return false;

    const pendingAssetId = data.pending_asset_id;
    const interactionHistory = Array.isArray(data.interactionHistory) ? data.interactionHistory : [];

    const keptInteractions = interactionHistory.filter((item) => {
        if (!explicitTarget) return false;
        const sourceId = String(item && item.source_message_id ? item.source_message_id : '').trim();
        if (sourceId && sourceId === targetSourceMessageId) return false;
        return true;
    });

    const purgedPaths = await purgeQueueArtifactsBySource({
        threadId,
        sourceMessageId: targetSourceMessageId,
        pendingAssetId
    });

    for (const path of purgedPaths) {
        await admin.storage().bucket(TRIAGE_BUCKET).file(path).delete({ ignoreNotFound: true });
    }

    if (pendingAssetId) {
        await admin.storage().bucket(TRIAGE_BUCKET).file(`triage-vault/${pendingAssetId}`).delete({
            ignoreNotFound: true
        });
    }

    await conversationRef.set({
        interactionHistory: explicitTarget ? keptInteractions : [],
        pending_validation: false,
        pending_asset_id: admin.firestore.FieldValue.delete(),
        pending_caption_asset_id: admin.firestore.FieldValue.delete(),
        pending_timestamp: admin.firestore.FieldValue.delete(),
        triage_vault_path: admin.firestore.FieldValue.delete(),
        triage_vault_gs_url: admin.firestore.FieldValue.delete(),
        temp_rag_buffer: admin.firestore.FieldValue.delete(),
        temporary_rag_buffer: admin.firestore.FieldValue.delete(),
        last_wiped_source_message_id: targetSourceMessageId || admin.firestore.FieldValue.delete(),
        last_wipe_deleted_queue_paths: purgedPaths,
        incinerated_at: Date.now()
    }, { merge: true });

    await sendWhatsAppText(
        threadId,
        phoneId,
        'Consider it forgotten. I have incinerated that file and cleared it from the record. Your space is clean.'
    );

    return true;
}

// ==========================================
// TOKEN PERSISTENCE ENGINE
// ==========================================
async function createSessionToken({ threadId, estateId, phone }) {
    const token = uuidv4();
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
    await db.collection('session_tokens').doc(token).set({
        token: token,
        threadId: threadId || "unknown_thread",
        estateId: estateId || "unknown_estate",
        phone: phone || "unknown_phone",
        expiresAt: expiresAt
    });
    return token;
}

async function createResidentViewToken({ residentPhone, viewType }) {
    const token = uuidv4();
    const expiresAt = Date.now() + (12 * 60 * 60 * 1000);
    await db.collection('resident_view_tokens').doc(token).set({
        token,
        residentPhone: residentPhone || 'unknown_phone',
        viewType: viewType || 'bazaar',
        expiresAt
    });
    return token;
}

async function verifySessionToken(req, res) {
    const token = req.query.t;
    if (!token) return res.status(400).json({ error: 'Missing token' });
    const doc = await db.collection('session_tokens').doc(token).get();
    if (!doc.exists) return res.status(404).json({ error: 'Token not found' });
    const data = doc.data();
    if (Date.now() > data.expiresAt) return res.status(410).json({ error: 'Token expired' });
    return res.status(200).json({ threadId: data.threadId });
}

async function verifyResidentViewToken(req, res) {
    const token = req.query.t;
    if (!token) return res.status(400).json({ error: 'Missing token' });
    const doc = await db.collection('resident_view_tokens').doc(token).get();
    if (!doc.exists) return res.status(404).json({ error: 'Token not found' });
    const data = doc.data() || {};
    if (Date.now() > Number(data.expiresAt || 0)) return res.status(410).json({ error: 'Token expired' });
    return res.status(200).json({
        residentPhone: data.residentPhone,
        viewType: data.viewType
    });
}

exports.verifySessionToken = onRequest(verifySessionToken);
exports.verifyResidentViewToken = onRequest(verifyResidentViewToken);

// ==========================================
// 2. THE ENGINE
// ==========================================
const airlock = async (req, res) => {
    
    // --- THE META HANDSHAKE (GET REQUEST) ---
    if (req.method === "GET") {
        const mode = req.query["hub.mode"];
        const token = req.query["hub.verify_token"];
        const challenge = req.query["hub.challenge"];

        // TRACY: Type your exact verify token inside these quotes:
        const myVerifyToken = "hlomo_webhook_verify_token"; 

        if (mode === "subscribe" && token === myVerifyToken) {
            // LEDGER INJECTION: Write stabilization doc to Firestore
            await db.collection('HLOMO_OS_STATUS_LEDGER').doc('STABILIZATION_050326').set({
                status: "OPERATIONAL",
                version: "Sovereign_v1.0_Standard",
                milestone: "Meta Webhook Handshake & Synchronous Media Pipeline Secured.",
                active_brain_stem: "functions/src/webhook.js (Frontend Sub-directory)",
                timestamp: Date.now()
            }, { merge: true });
            console.log("✅ Meta Handshake Successful!");
            return res.status(200).send(challenge);
        } else {
            console.error("❌ Meta Handshake Failed. Wrong Token.");
            return res.sendStatus(403);
        }
    }

    try {


        let lowerMsg = undefined;
        let omniMediaPayloads = [];
        let regretTriggerDetected = false;
        let regretThreadId = null;
        let regretTargetSourceMessageId = null;
        let sovereignInviteToken = null;
        let sovereignInviteSender = null;
        let adminAuthorizeCommand = null;
        let adminAuthorizeSender = null;
        let memberInviteCommand = null;
        let memberInviteSender = null;
        let estateRuleCommand = null;
        let estateRuleSender = null;
        let deskLoginCommand = null;
        let deskLoginSender = null;
        let textForAi = null;
        const recentMessageBySender = new Map();
        const inboundConversationUpdates = [];

        // --- A. META PARSING LOGIC ---
        if (
            req.body &&
            req.body.object === "whatsapp_business_account" &&
            Array.isArray(req.body.entry) &&
            req.body.entry[0]?.changes?.[0]?.value?.messages
        ) {
            const messages = req.body.entry[0].changes[0].value.messages;
            for (const msg of messages) {
                const messageType = msg.type;
                const sender = msg.from;
                const messageId = msg.id || null;
                if (messageType === "text" && msg.text && msg.text.body) {
                    const rawText = msg.text.body.trim();
                    lowerMsg = rawText.toLowerCase();
                    textForAi = {
                        text: rawText,
                        sender,
                        messageId
                    };
                    const inviteToken = extractSovereignInviteToken(rawText);
                    if (inviteToken) {
                        sovereignInviteToken = inviteToken;
                        sovereignInviteSender = msg.from;
                    }

                    const authorizeCommand = parseAdminAuthorizeCommand(rawText);
                    if (authorizeCommand) {
                        adminAuthorizeCommand = authorizeCommand;
                        adminAuthorizeSender = msg.from;
                    }

                    if (!adminAuthorizeCommand) {
                        const inviteCommand = parseMemberInviteCommand(rawText);
                        if (inviteCommand) {
                            memberInviteCommand = inviteCommand;
                            memberInviteSender = msg.from;
                        }
                    }

                    const ruleCommand = parseEstateRuleCommand(rawText);
                    if (ruleCommand) {
                        estateRuleCommand = ruleCommand;
                        estateRuleSender = msg.from;
                    }

                    const loginCommand = parseDeskLoginCommand(rawText);
                    if (loginCommand) {
                        deskLoginCommand = loginCommand;
                        deskLoginSender = sender;
                    }
                    const isRegretCommand = /\b(delete|cancel|mistake|wipe)\b/i.test(rawText);
                    if (isRegretCommand) {
                        regretTriggerDetected = true;
                        regretThreadId = sender;
                        regretTargetSourceMessageId = recentMessageBySender.get(sender) || null;
                    } else if (sender && messageId) {
                        inboundConversationUpdates.push(
                            db.collection('conversations').doc(sender).set({
                                last_inbound_message_id: messageId,
                                last_inbound_received_at: Date.now()
                            }, { merge: true })
                        );
                    }
                }

                // Phase II multimodal hook: only dispatch supported media with resolvable ids.
                if (["image", "video", "audio", "location"].includes(messageType)) {
                    const mediaNode = msg[messageType];
                    if ((mediaNode && mediaNode.id) || messageType === 'location') {
                        omniMediaPayloads.push(msg);
                    }
                }

                if (sender && messageId) {
                    recentMessageBySender.set(sender, messageId);
                }
            }
        }

        const phoneId = req.body?.entry?.[0]?.changes?.[0]?.value?.metadata?.phone_number_id;

        if (inboundConversationUpdates.length > 0) {
            await Promise.allSettled(inboundConversationUpdates);
        }

        if (regretTriggerDetected && phoneId) {
            if (!regretTargetSourceMessageId && regretThreadId) {
                const convoSnap = await db.collection('conversations').doc(regretThreadId).get();
                const convoData = convoSnap.exists ? (convoSnap.data() || {}) : {};
                const fallbackSourceId = String(convoData.last_inbound_message_id || '').trim();
                if (fallbackSourceId) {
                    regretTargetSourceMessageId = fallbackSourceId;
                }
            }

            const incinerated = await processRegretTrigger(regretThreadId, phoneId, {
                targetSourceMessageId: regretTargetSourceMessageId
            });
            if (incinerated) {
                return res.status(200).json({ status: 'regret_trigger_incinerated' });
            }
        }

        // --- A0. DESK MAGIC-LINK FAST-LANE ---
        if (deskLoginCommand && deskLoginSender && phoneId) {
            const result = await handleDeskLoginCommand({
                senderPhone: deskLoginSender,
                phoneId,
                command: deskLoginCommand
            });
            return res.status(200).json(result);
        }

        // --- A1. ADMIN AUTHORIZE FAST-LANE ---
        if (adminAuthorizeCommand && adminAuthorizeSender && phoneId) {
            const result = await handleAdminAuthorizeCommand({
                senderPhone: adminAuthorizeSender,
                phoneId,
                command: adminAuthorizeCommand
            });
            return res.status(200).json(result);
        }

        // --- A1b. MEMBER INVITE (NATURAL LANGUAGE) FAST-LANE ---
        if (memberInviteCommand && memberInviteSender && phoneId) {
            const result = await handleMemberInviteCommand({
                senderPhone: memberInviteSender,
                phoneId,
                command: memberInviteCommand
            });
            return res.status(200).json(result);
        }

        // --- A1c. ESTATE RULE UPDATE FAST-LANE ---
        if (estateRuleCommand && estateRuleSender && phoneId) {
            const result = await handleEstateRuleCommand({
                senderPhone: estateRuleSender,
                phoneId,
                command: estateRuleCommand
            });
            return res.status(200).json(result);
        }

        // --- A2. SOVEREIGN KEY FAST-LANE (PHASE 1) ---
        if (sovereignInviteToken && sovereignInviteSender && phoneId) {
            try {
                const { consumeWhatsAppInvite } = require('../inviteMembers.js');
                const consumeResult = await consumeWhatsAppInvite(
                    sovereignInviteToken,
                    sovereignInviteSender,
                    { displayName: req.body?.entry?.[0]?.changes?.[0]?.value?.contacts?.[0]?.profile?.name || 'Resident' }
                );
                const onboardingNarrative = await getCommunityOnboardingNarrative(consumeResult.communityId);

                await sendWhatsAppText(
                    sovereignInviteSender,
                    phoneId,
                    onboardingNarrative
                );

                return res.status(200).json({
                    status: 'sovereign_key_consumed',
                    communityId: consumeResult.communityId,
                    remainingUses: consumeResult.remainingUses
                });
            } catch (consumeError) {
                await sendWhatsAppText(
                    sovereignInviteSender,
                    phoneId,
                    `I could not validate that key: ${consumeError.message || 'invalid token'}. Please request a fresh key from your estate admin.`
                );

                return res.status(200).json({
                    status: 'sovereign_key_rejected',
                    error: consumeError.message || 'unknown_error'
                });
            }
        }

        // --- B. SYNCHRONOUS MEDIA PIPELINE ---
        if (omniMediaPayloads.length > 0) {
            for (const msg of omniMediaPayloads) {
                const messageType = msg.type;
                const mediaNode = msg[messageType] || null;
                const mediaId = mediaNode && mediaNode.id ? mediaNode.id : null;

                if (mediaId) {
                    try {
                        const mediaMeta = await fetchMetaMediaMetadata(mediaId);
                        const fileSize = mediaMeta && (mediaMeta.file_size || mediaMeta.size);
                        if (isMediaTooLarge(fileSize)) {
                            await sendWhatsAppText(msg.from, phoneId, buildOversizeReply(messageType));
                            console.warn(`⚠️ Media rejected for size limit. type=${messageType} size=${fileSize}`);
                            continue;
                        }
                    } catch (metaError) {
                        console.warn('⚠️ Media metadata check failed, proceeding with guarded processing:', metaError.message || metaError);
                    }
                }

                // 1. AWAIT the Emoji Reaction instantly
                const reactionPayload = {
                    messaging_product: "whatsapp",
                    recipient_type: "individual",
                    to: msg.from,
                    type: "reaction",
                    reaction: { message_id: msg.id, emoji: "📥" }
                };
                try {
                    await axios.post(`https://graph.facebook.com/v18.0/${phoneId}/messages`, reactionPayload, {
                        headers: { Authorization: `Bearer ${process.env.META_ACCESS_TOKEN}` }
                    });
                } catch (e) {
                    console.error("Emoji Reaction Failed:", e.message);
                }

                // 2. AWAIT the Steward's Processing
                const { stewardBatchProcess } = require("../ai-analysis-service.js");
                try {
                    await withTimeout(
                        stewardBatchProcess([msg], msg.from, phoneId),
                        STEWARD_PROCESS_TIMEOUT_MS,
                        'STEWARD_PROCESS_TIMEOUT'
                    );
                } catch (stewardError) {
                    const isTimeout = String(stewardError && stewardError.message || '').includes('STEWARD_PROCESS_TIMEOUT');
                    if (isTimeout) {
                        await sendWhatsAppText(msg.from, phoneId, buildTimeoutReply(messageType));
                        console.warn(`⚠️ Steward processing timeout for media type=${messageType}`);
                        continue;
                    }

                    console.error('Steward media processing failed:', stewardError.message || stewardError);
                    await sendWhatsAppText(
                        msg.from,
                        phoneId,
                        'I hit a processing issue on that file just now. Please resend a smaller file or give me a short text summary and I will route it.'
                    );
                    continue;
                }
            }
            return res.status(200).json({ status: "multimodal_processed_synchronously" });
        }

        // --- C. CRM DUAL-ROUTING LOGIC ---
        const commandIntents = ["sovereign_key_delivery", "launch", "handshake"];
        const incomingAction = (req.body && req.body.action) ? req.body.action.toLowerCase() : null;

        if (incomingAction && commandIntents.includes(incomingAction)) {
            const canonicalEstateId = await resolveCanonicalCommunityId(req.body.estate_id);
            if (!canonicalEstateId) {
                return res.status(400).json({ error: 'invalid_community_id' });
            }

            const estateId = canonicalEstateId;
            const residentPhone = req.body.phone || req.body.to || req.body.whatsapp || req.body.phoneNumber;
            const residentAlias = req.body.resident_alias || "Member";
            const formalName = req.body.formal_name || "Estate";
            const quickReply = req.body.quick_reply || req.body.button_reply;

            if (quickReply === "Silence Messages") {
                await db.collection("communities").doc(estateId).set({ opt_out: true }, { merge: true });
                return res.status(200).json({ status: "messages_silenced" });
            }
            if (quickReply === "Ask Steward") {
                return res.status(200).json({ status: "onboarding_routed" });
            }

            const { sendSovereignTemplate } = require("./concierge");
            if (incomingAction === "sovereign_key_delivery") {
                await sendSovereignTemplate(residentPhone, "sovereign_key_delivery", { resident_alias: residentAlias, formal_name: formalName, estate_id: estateId });
            } else if (incomingAction === "handshake") {
                const sessionToken = await createSessionToken({ threadId: estateId, estateId, phone: residentPhone });
                await sendSovereignTemplate(residentPhone, "sovereign_concierge_v1", {
                    resident_alias: residentAlias,
                    formal_name: formalName,
                    estate_id: sessionToken
                });
            } else if (incomingAction === "launch") {
                await sendSovereignTemplate(residentPhone, "sovereign_launch_v1", { resident_alias: residentAlias, formal_name: formalName, estate_id: estateId });
            }
            return res.status(200).json({ status: "success", action: incomingAction });
        }

        // --- C2. RESIDENT SELF-SERVICE VAULT LINKS (STRIKE 13) ---
        if (typeof lowerMsg !== 'undefined' && phoneId) {
            const residentPhone = req.body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.from;
            const asksCurrentEstate = /(which\s+estate|current\s+estate|what\s+estate|am\s+i\s+currently\s+in)/i.test(lowerMsg);

            if (asksCurrentEstate && residentPhone) {
                const estateId = await resolveResidentEstate(residentPhone);
                const estateLabel = formatEstateLabel(estateId);

                if (estateLabel) {
                    await sendWhatsAppText(
                        residentPhone,
                        phoneId,
                        `Understood. You are currently in estate: ${estateLabel}.`
                    );
                } else {
                    await sendWhatsAppText(
                        residentPhone,
                        phoneId,
                        'Understood. I cannot confirm your estate context yet. Please send your canonical community ID and I will lock your session.'
                    );
                }

                return res.status(200).json({ status: 'estate_context_reply_sent', estateId: estateId || null });
            }

            const wantsBazaar = /show\s+me\s+(the\s+)?(bazaar|catalogue|catalog)/i.test(lowerMsg);
            const wantsGallery = /show\s+me\s+(the\s+)?(gallery|heritage|album)/i.test(lowerMsg);
            const wantsLibrary = /\b(?:open|show|take\s+me\s+to|view|read|browse|where\s+is)\b[^\n]{0,40}\b(?:library|insights|articles|docs?)\b|\b(?:library|insights|articles|docs?)\b/i.test(lowerMsg);
            const wantsPaymentHandshake = /(buy|purchase|pay|pledge|proof of payment|\bpop\b|payment)/i.test(lowerMsg);

            if (wantsBazaar || wantsGallery) {
                const viewType = wantsGallery ? 'gallery' : 'bazaar';
                const token = await createResidentViewToken({ residentPhone, viewType });
                const baseUrl = process.env.RESIDENT_VAULT_BASE_URL || 'https://hlomo.com/estate/vault';
                const secureLink = `${baseUrl}?t=${token}&view=${viewType}`;
                await sendWhatsAppText(residentPhone, phoneId, `Understood. Here is your secure ${viewType} view: ${secureLink}`);
                return res.status(200).json({ status: 'resident_vault_link_sent', viewType });
            }

            if (wantsLibrary) {
                const estateId = await resolveResidentEstate(residentPhone);
                const libraryLink = buildLibraryLink(estateId);
                console.log(`[library_fastlane] sender=${residentPhone || 'unknown'} estate=${estateId || 'unknown_estate'} url=${libraryLink}`);
                await sendWhatsAppText(
                    residentPhone,
                    phoneId,
                    `Understood. Here is the Library: ${libraryLink}`
                );
                return res.status(200).json({ status: 'library_link_sent', estateId: estateId || null });
            }

            if (wantsPaymentHandshake) {
                const paymentLink = process.env.PAYMENT_HANDSHAKE_URL || 'https://hlomo.com/estate/pay';
                const estateId = await resolveResidentEstate(residentPhone);

                await db.collection('finance_pending').add({
                    threadId: residentPhone || 'unknown_thread',
                    estateId: estateId || 'unknown_estate',
                    intent: 'payment_pledge',
                    summary: 'Resident requested payment handshake via text intent.',
                    transcript: lowerMsg,
                    confidence: 0.88,
                    is_emergency: false,
                    emergency_bypass: false,
                    modelUsed: 'webhook-keyword-route',
                    createdAt: Date.now(),
                    status: 'pending'
                });

                await sendWhatsAppText(
                    residentPhone,
                    phoneId,
                    `Understood. Your payment pledge is logged at the Desk. Complete the handshake here: ${paymentLink}. Reply with your POP once paid so I can submit it for verification.`
                );

                return res.status(200).json({ status: 'payment_handshake_started' });
            }
        }

        // --- D. TEXT FALLBACK ---
        if (typeof lowerMsg !== 'undefined' && phoneId && textForAi && textForAi.sender) {
            const { stewardTextProcess } = require("../ai-analysis-service.js");

            try {
                const result = await withTimeout(
                    stewardTextProcess({
                        text: textForAi.text,
                        threadId: textForAi.sender,
                        phoneId,
                        sourceMessageId: textForAi.messageId
                    }),
                    STEWARD_PROCESS_TIMEOUT_MS,
                    'STEWARD_TEXT_TIMEOUT'
                );

                return res.status(200).json(result || { status: 'text_processed' });
            } catch (textError) {
                const isTimeout = String(textError && textError.message || '').includes('STEWARD_TEXT_TIMEOUT');
                if (isTimeout) {
                    await sendWhatsAppText(
                        textForAi.sender,
                        phoneId,
                        'I could not process that message in time on this pass. Please resend or shorten the request and I will route it.'
                    );
                    return res.status(200).json({ status: 'text_processing_timeout' });
                }

                console.error('Steward text processing failed:', textError.message || textError);
                await sendWhatsAppText(
                    textForAi.sender,
                    phoneId,
                    'I hit a routing issue on that message. Please resend in one short sentence and I will process it now.'
                );
                return res.status(200).json({ status: 'text_processing_error' });
            }
        }

        return res.status(400).json({ error: "invalid_action_v4", received: "unknown" });

    } catch (error) {
        console.error("Airlock Fatal Error:", error);
        
        // THE TRACER: Write the fatal crash to the database
        try {
            await db.collection("communities").doc("CRASH_REPORT").set({
                error_message: error.message,
                timestamp: new Date().toISOString()
            });
        } catch (dbErr) {
            // Ignore if DB fails
        }
        
        return res.status(500).send("Internal Server Error");
    }
};

exports.airlock = airlock;