// updateEstateAdmins.js - FIX
// V: Secure admin sync using SOVEREIGN_SYNC_TOKEN from Secret Manager (v2/https only)
const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");

const admin = require("firebase-admin");
const { getPersonaConfig } = require("./persona_assets");

// Ensure the Admin SDK is initialized in this scope
if (admin.apps.length === 0) {
  admin.initializeApp();
}

const syncToken = defineSecret("SOVEREIGN_SYNC_TOKEN");

async function resolveUidFromAdminObject(adminObj) {
  if (!adminObj) return null;
  if (adminObj.uid) return String(adminObj.uid);
  if (adminObj.adminUID) return String(adminObj.adminUID);
  if (adminObj.userId) return String(adminObj.userId);

  const email = String(adminObj.email || '').trim().toLowerCase();
  if (!email) return null;

  try {
    const userRecord = await admin.auth().getUserByEmail(email);
    return String(userRecord.uid || '');
  } catch (error) {
    return null;
  }
}

// Use global admin instance from index.js (do not redeclare db)
exports.updateEstateAdmins = onRequest({ secrets: [syncToken] }, async (req, res) => {
  if (req.method !== 'POST') {
    // Always return JSON for method errors
    return res.status(405).json({ error: 'Method Not Allowed' });
  }
  const providedKey = req.headers['x-api-key'];
  if (providedKey !== syncToken.value()) {
    return res.status(401).json({ error: "Sovereign Violation: Invalid Key" });
  }

  // Handle sync_admins action
  if (req.body.action === 'sync_admins') {
    const { admins } = req.body;
    if (!Array.isArray(admins)) {
      return res.status(400).json({ status: 'error', error: 'Missing or invalid admins array' });
    }
    try {
      const db = admin.firestore();
      const unresolved = [];

      for (const adminObj of admins) {
        const email = String(adminObj.email || '').trim().toLowerCase();
        const estates = Array.isArray(adminObj.estates) ? adminObj.estates : [];
        if (!estates.length) continue;

        const resolvedUid = await resolveUidFromAdminObject(adminObj);

        for (const estateID of estates) {
          const normalizedEstateID = String(estateID || '').toLowerCase().trim();
          if (!normalizedEstateID) continue;

          const updatePayload = {
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          };

          if (email) {
            updatePayload.adminEmails = admin.firestore.FieldValue.arrayUnion(email);
          }

          if (resolvedUid) {
            // `admins` remains UID-based for Firestore rules compatibility.
            updatePayload.admins = admin.firestore.FieldValue.arrayUnion(resolvedUid);
            updatePayload.adminUIDs = admin.firestore.FieldValue.arrayUnion(resolvedUid);
          } else if (email) {
            unresolved.push({ estateID: normalizedEstateID, email });
          }

          await db.collection('communities').doc(normalizedEstateID).set(updatePayload, { merge: true });
        }
      }

      return res.status(200).json({
        status: 'success',
        message: 'Admins synchronized',
        unresolvedAdminIdentities: unresolved
      });
    } catch (err) {
      return res.status(500).json({ status: 'error', error: err.message });
    }
  }
  // Handle sync_community action
  if (req.body.action === 'sync_community') {
    const { estateID, formalName, residentAlias, claimCodes } = req.body;
    if (!estateID || !Array.isArray(claimCodes)) {
      return res.status(400).json({ error: 'Missing estateID or claimCodes' });
    }
    const normalizedEstateID = estateID.toLowerCase();
    try {
      await admin.firestore().collection('communities').doc(normalizedEstateID).set({
        name: formalName, // OVERWRITE legacy name field
        resident_alias: residentAlias, // ADD/UPDATE
        claimCodes: claimCodes, // ADD/UPDATE
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      return res.status(200).json({ status: 'success', message: `Estate ${normalizedEstateID} synchronized.` });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }
  // Handle audit_community action
  if (req.body.action === 'audit_community') {
    const { estateID, adminEmail } = req.body;
    if (!estateID || !adminEmail) {
      return res.status(400).json({ error: 'Missing estateID or adminEmail' });
    }
    const normalizedEstateID = estateID.toLowerCase();
    try {
      // Fetch community doc and log the audit
      const doc = await admin.firestore().collection('communities').doc(normalizedEstateID).get();
      if (!doc.exists) {
        return res.status(404).json({ error: 'Community not found', estateID: normalizedEstateID });
      }
      await admin.firestore().collection('admin_audit_log').add({
        estateID: normalizedEstateID,
        adminEmail,
        auditedAt: new Date(),
        source: 'GAS_CRM'
      });
      const data = doc.data();
      // Persona config for Gatehouse UI
      const personaConfig = getPersonaConfig(data.resident_alias);
      return res.status(200).json({ ...data, personaConfig });
    } catch (err) {
      return res.status(500).json({ status: 'error', error: err.message });
    }
  }
  // If no action matched, always return JSON error
  return res.status(400).json({ error: "Unknown Action", received: req.body.action });
// Note: firebase-functions v2 automatically parses JSON bodies for HTTPS functions.
});
