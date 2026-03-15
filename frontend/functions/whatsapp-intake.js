// whatsapp-intake.js: WhatsApp Intake Webhook for Hlomo
const functions = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();
const storage = admin.storage();

// Map sender IDs to admin roles and estates
const ADMIN_MAP = {
  'tracy-wa-id': { persona: 'Steward', name: 'Tracy' },
  // Add more sender mappings as needed
};

// Helper: Extract estateID from message text
function extractEstateID(message) {
  const match = String(message || '').match(/#([a-z0-9_-]{2,64})/i);
  return match ? match[1].toLowerCase() : null;
}

function canonicalEstateId(value) {
  return String(value || '').trim().toLowerCase();
}

async function isCanonicalCommunityId(estateID) {
  if (!estateID) return false;
  const doc = await db.collection('communities').doc(estateID).get();
  return doc.exists;
}

exports.whatsappIntake = functions.https.onRequest(async (req, res) => {
  // Meta Webhook Verification Handshake
  if (req.method === 'GET') {
    const VERIFY_TOKEN = 'hlomo2026';
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    if (mode && token && mode === 'subscribe' && token === VERIFY_TOKEN) {
      res.status(200).send(challenge);
      return;
    } else {
      res.status(403).send('Verification failed');
      return;
    }
  }
  // WhatsApp POST Intake
  try {
    const { message, senderID, fileName, media_id, mediaUrl } = req.body;
    if (!senderID || !message) {
      return res.status(400).json({ error: 'Missing senderID or message' });
    }
    // --- NLP Extraction: RSVP, Dietary, #Superpower, Privacy/Data ---
    let nlp = {};
    // RSVP intent ("I'm in", "count me in", "attending", etc.)
    if (/\b(i'?m in|count me in|attending|i will attend|i'm coming|i will come|yes,? i'?m (in|coming|attending))\b/i.test(message)) {
      nlp.rsvp = 'yes';
    } else if (/\b(can't make it|not attending|won't be there|i'?m out|not coming|no,? i'?m (out|not attending))\b/i.test(message)) {
      nlp.rsvp = 'no';
    }
    // Dietary extraction ("gluten-free", "vegetarian", "halal", etc.)
    const dietaryMatch = message.match(/(gluten[- ]?free|vegetarian|vegan|halal|kosher|nut allergy|dairy[- ]?free|no pork|no nuts|allergy to [a-z]+)/i);
    if (dietaryMatch) {
      nlp.dietary = dietaryMatch[0];
    }
    // #Superpower extraction (e.g., "#Legal", "#Finance", "#Coach")
    const superpowerTags = Array.from(message.matchAll(/#([a-zA-Z0-9_\-]+)/g)).map(m => m[1]);
    if (superpowerTags.length > 0) {
      nlp.superpowers = superpowerTags;
    }
    // Privacy/Data keyword detection
    const privacyKeywords = /(privacy|my data|personal data|delete my data|data request|gdpr|popia|remove my info|erase my data|data dashboard|data control|data access|data rights|data protection|data policy|data settings|data account|data download|data export|data summary|data statement|data report|data history|data log|data record|data audit|data transparency|data visibility|data usage|data retention|data removal|data deletion|data erase|data wipe|data clear|data consent|data preferences|data sharing|data breach|data leak|data security|data ownership|data privacy|privacy dashboard|privacy settings|privacy control|privacy request|privacy report|privacy summary|privacy log|privacy audit|privacy statement|privacy export|privacy download|privacy access|privacy removal|privacy deletion|privacy erase|privacy wipe|privacy clear|privacy consent|privacy preferences|privacy sharing|privacy breach|privacy leak|privacy security|privacy ownership)/i;
    if (privacyKeywords.test(message)) {
      nlp.privacy = true;
      // Concierge auto-reply: offer Privacy Dashboard link
      const dashboardLink = 'https://hlomo-8ba54.web.app/privacy-dashboard.html';
      const reply = `Would you like to view your personal dashboard?\n\nYou can review or manage your data here:\n${dashboardLink}`;
      // Send WhatsApp reply (imported below)
      const { sendWhatsAppMessage } = require('./src/concierge');
      await sendWhatsAppMessage(senderID, reply, true);
    }
    // 1. Identify sender and admin roles
    // Persona Dignity: Proper case for persona
    let adminProfile = ADMIN_MAP[senderID];
    if (adminProfile && adminProfile.persona && adminProfile.persona.toLowerCase() === 'sophie') {
      adminProfile = { ...adminProfile, persona: 'Steward' };
    }
    if (!adminProfile) {
      return res.status(403).json({ error: 'Sender not authorized' });
    }
    // 2. Sticky Session: Estate Locking
    let estateID = canonicalEstateId(extractEstateID(message));
    const sessionRef = db.collection('stickySessions').doc(senderID);
    if (estateID && await isCanonicalCommunityId(estateID)) {
      // Lock session for 10 minutes
      await sessionRef.set({ estateID, lockedAt: Date.now() }, { merge: true });
      // Feedback loop: notify resident
      const personaName = adminProfile.persona;
      const feedback = `${personaName} says: Session locked to ${estateID}. Send your batch now.`;
      await db.collection('residentNotifications').add({
        to: senderID,
        message: feedback,
        estateID,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        type: 'session-lock'
      });
    } else {
      // Check for sticky session
      const sessionSnap = await sessionRef.get();
      if (sessionSnap.exists) {
        const sessionData = sessionSnap.data();
        const now = Date.now();
        if (sessionData.estateID && sessionData.lockedAt && (now - sessionData.lockedAt < 10 * 60 * 1000)) {
          const stickyEstateId = canonicalEstateId(sessionData.estateID);
          estateID = await isCanonicalCommunityId(stickyEstateId) ? stickyEstateId : null;
        }
      }
    }
    if (!estateID || !(await isCanonicalCommunityId(estateID))) {
      return res.status(400).json({ error: 'Invalid or non-canonical communityId' });
    }
    // 3. Handle media retrieval
    let fileBuffer, contentType, safeFileName;
    const axios = require('axios');
    if (media_id) {
      // Fetch download URL from Meta Media API
      const accessToken = process.env.WABA_ACCESS_TOKEN || '';
      const mediaApiUrl = `https://graph.facebook.com/v19.0/${media_id}`;
      const mediaRes = await axios.get(mediaApiUrl, {
        params: { access_token: accessToken },
      });
      const downloadUrl = mediaRes.data.url;
      // Download the file
      const fileRes = await axios.get(downloadUrl, { responseType: 'arraybuffer' });
      fileBuffer = fileRes.data;
      contentType = fileRes.headers['content-type'] || 'application/octet-stream';
      safeFileName = fileName ? fileName.replace(/[^a-zA-Z0-9._-]/g, '_') : `upload_${Date.now()}`;
    } else if (mediaUrl) {
      // Fallback for direct mediaUrl
      const fileRes = await axios.get(mediaUrl, { responseType: 'arraybuffer' });
      fileBuffer = fileRes.data;
      contentType = fileRes.headers['content-type'] || 'application/pdf';
      safeFileName = fileName ? fileName.replace(/[^a-zA-Z0-9._-]/g, '_') : `upload_${Date.now()}.pdf`;
    }
    // 4. Upload to correct bucket
    if (fileBuffer) {
      const bucket = storage.bucket();
      const filePath = `communities/${estateID}/vault/${safeFileName}`;
      await bucket.file(filePath).save(fileBuffer, {
        contentType,
        metadata: { sender: senderID, estateID }
      });
      // 5. PDF Parsing & Recognition (if PDF)
      let extracted = {};
      let rawText = '';
      if (contentType === 'application/pdf' || safeFileName.endsWith('.pdf')) {
        try {
          const pdfParse = require('pdf-parse');
          const data = await pdfParse(fileBuffer);
          rawText = data.text;
          // Simple pattern recognition for service/item
          const serviceMatch = rawText.match(/Service:\s*(.+)/i);
          const itemMatch = rawText.match(/Item:\s*(.+)/i);
          extracted.service = serviceMatch ? serviceMatch[1].trim() : null;
          extracted.item = itemMatch ? itemMatch[1].trim() : null;
        } catch (err) {
          console.error('PDF parse error:', err);
        }
      }
      // 6. Log intake
      const intakeRef = await db.collection('whatsappIntakeLogs').add({
        estateID,
        sender: senderID,
        filePath,
        extracted,
        rawText,
        nlp, // RSVP, dietary, superpower tags
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        status: 'vaulted'
      });

      // --- Superpower Matching Logic ---
      if (nlp.superpowers && nlp.superpowers.length > 0) {
        // For each superpower, look for a match in other residents' needs/skills
        const logsSnap = await db.collection('whatsappIntakeLogs')
          .where('estateID', '==', estateID)
          .where('sender', '!=', senderID)
          .get();
        const matches = [];
        logsSnap.forEach(doc => {
          const other = doc.data();
          if (other.nlp && other.nlp.superpowers) {
            // Simple match: skill <-> need (e.g., "Legal" <-> "Lawyer")
            for (const tag of nlp.superpowers) {
              for (const otherTag of other.nlp.superpowers) {
                if (
                  tag.toLowerCase().includes(otherTag.toLowerCase()) ||
                  otherTag.toLowerCase().includes(tag.toLowerCase())
                ) {
                  matches.push({
                    matchType: 'Potential Handshake',
                    skill: tag,
                    request: otherTag,
                    with: other.sender,
                    logId: doc.id
                  });
                }
              }
            }
          }
        });
        // Log matches for admin review
        for (const match of matches) {
          await db.collection('potentialHandshakes').add({
            estateID,
            skill: match.skill,
            request: match.request,
            residentA: senderID,
            residentB: match.with,
            logA: intakeRef.id,
            logB: match.logId,
            status: 'pending',
            timestamp: admin.firestore.FieldValue.serverTimestamp()
          });
        }
      }
      // 7. AI Notification (persona buzz)
      const personaName = adminProfile.persona;
      const notification = `${personaName} has archived the strategy document in the ${estateID} library.`;
      await db.collection('residentNotifications').add({
        to: senderID,
        message: notification,
        estateID,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        type: 'acknowledgement'
      });
      return res.status(200).json({ status: 'success', filePath, notification, extracted });
    } else {
      return res.status(400).json({ error: 'No media found to save.' });
    }
  } catch (err) {
    console.error('WhatsApp Intake error:', err);
    return res.status(500).json({ error: err.message });
  }
});
