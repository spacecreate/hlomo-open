const admin = require('firebase-admin');
const { onCall, HttpsError } = require('firebase-functions/v2/https');

function normalizeString(value, max = 5000) {
  return String(value || '').trim().slice(0, max);
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

exports.submitEstateApplication = onCall({ region: 'us-central1' }, async (request) => {
  const fullName = normalizeString(request.data?.fullName, 160);
  const email = normalizeString(request.data?.email, 200).toLowerCase();
  const estateType = normalizeString(request.data?.estateType, 100);
  const memberCount = normalizeString(request.data?.memberCount, 40);
  const trajectoryStage = normalizeString(request.data?.trajectoryStage, 60);
  const context = normalizeString(request.data?.context, 4000);
  const source = normalizeString(request.data?.source, 120) || 'trajectory-article';

  if (!fullName) {
    throw new HttpsError('invalid-argument', 'Full name is required.');
  }
  if (!email || !isValidEmail(email)) {
    throw new HttpsError('invalid-argument', 'Valid email is required.');
  }
  if (!estateType || !memberCount || !trajectoryStage) {
    throw new HttpsError('invalid-argument', 'Please complete all required selection fields.');
  }

  const payload = {
    fullName,
    email,
    estateType,
    memberCount,
    trajectoryStage,
    context,
    source,
    status: 'new',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    createdAtMs: Date.now()
  };

  const created = await admin.firestore().collection('estate_applications').add(payload);

  return {
    success: true,
    id: created.id
  };
});
