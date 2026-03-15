// Phase 3: Dignity Protocol Cron Job
const { onSchedule } = require('firebase-functions/v2/scheduler');
const admin = require('firebase-admin');
if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();
const axios = require('axios');

exports.dignityFailSafe = onSchedule('every 30 minutes', async (event) => {
    const now = Date.now();
    const fourHoursAgo = now - 4 * 60 * 60 * 1000;
    const snapshot = await db.collection('communities')
        .where('pending_validation', '==', true)
        .where('pending_timestamp', '<=', fourHoursAgo)
        .get();
    for (const doc of snapshot.docs) {
        await doc.ref.set({ category: 'unsorted', pending_validation: false }, { merge: true });
        const { phone, threadId } = doc.data();
        await axios.post('https://graph.facebook.com/v18.0/messages', {
            to: phone,
            threadId,
            text: "I've placed that file in the 'Unsorted' folder on your Desk for now so we don't lose it. You can move it whenever you're ready."
        }, {
            headers: { Authorization: `Bearer ${process.env.META_ACCESS_TOKEN}` }
        });
    }
    console.log('Dignity fail-safe executed for overdue validations.');
});
