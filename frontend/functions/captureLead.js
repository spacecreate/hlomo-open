const admin = require('firebase-admin');
const { onRequest } = require('firebase-functions/v2/https');

function normalizeString(value, max = 500) {
  return String(value || '').trim().slice(0, max);
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

exports.captureLead = onRequest({
  region: 'us-central1',
  invoker: 'public'
}, async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'method_not_allowed' });
  }

  const email = normalizeString(req.body && req.body.email, 200).toLowerCase();
  const source = normalizeString(req.body && req.body.source, 120) || 'steward-airlock';
  const name = normalizeString(req.body && req.body.name, 160) || null;

  if (!email || !isValidEmail(email)) {
    return res.status(400).json({ success: false, error: 'invalid_email' });
  }

  try {
    const payload = {
      email,
      source,
      name,
      status: 'new',
      channel: 'web_concierge',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      createdAtMs: Date.now()
    };

    const created = await admin.firestore().collection('outreachLeads').add(payload);

    return res.status(200).json({
      success: true,
      id: created.id
    });
  } catch (error) {
    console.error('captureLead failed:', error && error.message ? error.message : error);
    return res.status(500).json({ success: false, error: 'capture_failed' });
  }
});