// Cloud Function to handle WhatsApp connection
// Deploy this to Firebase Functions

const functions = require('firebase-functions');
const admin = require('firebase-admin');

// Initialize if not already initialized
if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

/**
 * Connect a WhatsApp number to a community
 * Callable function from client
 */
exports.connectWhatsApp = functions.https.onCall(async (data, context) => {
  // Check authentication
  if (!context.auth) {
    throw new functions.https.HttpsError(
      'unauthenticated',
      'User must be authenticated to connect WhatsApp'
    );
  }

  const { communityId, whatsappPhone } = data;

  // Validate inputs
  if (!communityId || !whatsappPhone) {
    throw new functions.https.HttpsError(
      'invalid-argument',
      'Missing required fields: communityId and whatsappPhone'
    );
  }

  // Validate phone format
  const phoneRegex = /^\+?\d{10,15}$/;
  if (!phoneRegex.test(whatsappPhone.replace(/\s/g, ''))) {
    throw new functions.https.HttpsError(
      'invalid-argument',
      'Invalid phone number format. Use international format like +27824148292'
    );
  }

  try {
    // Get community document
    const communityRef = db.collection('communities').doc(communityId);
    const communityDoc = await communityRef.get();

    if (!communityDoc.exists) {
      throw new functions.https.HttpsError(
        'not-found',
        'Community not found'
      );
    }

    const communityData = communityDoc.data();

    // Check if user is the community creator/owner
    if (communityData.createdBy !== context.auth.uid) {
      throw new functions.https.HttpsError(
        'permission-denied',
        'Only the community owner can connect WhatsApp'
      );
    }

    // Update community with WhatsApp connection
    await communityRef.update({
      whatsappPhone: whatsappPhone,
      whatsappConnected: true,
      whatsappConnectedAt: admin.firestore.FieldValue.serverTimestamp(),
      whatsappConnectedBy: context.auth.uid
    });

    return {
      success: true,
      message: 'WhatsApp connected successfully',
      communityId: communityId
    };

  } catch (error) {
    console.error('Error connecting WhatsApp:', error);
    
    // Re-throw HttpsError as-is
    if (error instanceof functions.https.HttpsError) {
      throw error;
    }
    
    // Wrap other errors
    throw new functions.https.HttpsError(
      'internal',
      'Failed to connect WhatsApp: ' + error.message
    );
  }
});
