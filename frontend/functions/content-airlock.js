// content-airlock.js: WhatsApp Content Intake Webhook for Hlomo
const functions = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();
const storage = admin.storage();

/**
 * Content Airlock Webhook
 * Listens for WhatsApp messages/PDFs forwarded from TWN group.
 * Parses estateID from sender metadata and deposits file in /communities/twn/vault/
 */
exports.contentAirlock = functions.https.onRequest(async (req, res) => {
  try {
    // 1. Parse incoming WhatsApp webhook payload
    const { message, mediaUrl, senderMetadata } = req.body;
    if (!mediaUrl || !senderMetadata) {
      return res.status(400).json({ error: 'Missing mediaUrl or senderMetadata' });
    }
    // 2. Extract estateID from sender metadata
    const estateID = senderMetadata.estateID || 'twn';
    // 3. Download the file from mediaUrl
    const axios = require('axios');
    const response = await axios.get(mediaUrl, { responseType: 'arraybuffer' });
    const fileBuffer = response.data;
    // 4. Upload to Firebase Storage bucket
    const bucket = storage.bucket();
    const filePath = `communities/${estateID}/vault/${Date.now()}_${senderMetadata.sender}.pdf`;
    await bucket.file(filePath).save(fileBuffer, {
      contentType: 'application/pdf',
      metadata: { sender: senderMetadata.sender, estateID }
    });
    // 5. Log intake
    await db.collection('contentAirlockLogs').add({
      estateID,
      sender: senderMetadata.sender,
      filePath,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      status: 'deposited'
    });
    // Post-upload: Trigger AI analysis for governance update
    try {
      const { analyzePdfAndUpdateManifesto } = require('./ai-analysis-service.js');
      await analyzePdfAndUpdateManifesto(filePath, estateID);
    } catch (aiErr) {
      console.error('AI Analysis trigger failed:', aiErr);
      // Continue, do not block main upload
    }
    return res.status(200).json({ status: 'success', filePath });
  } catch (err) {
    console.error('Content Airlock error:', err);
    return res.status(500).json({ error: err.message });
  }
});
