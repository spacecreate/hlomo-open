// Phase 4: 24-Hour Security Ping Cron Job
const { onSchedule } = require('firebase-functions/v2/scheduler');
const admin = require('firebase-admin');
if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();
const axios = require('axios');

exports.securityPing = onSchedule('every 1 hours', async (event) => {
    const now = new Date();
    // SAST timezone lock
    const johannesburgOffset = 2 * 60; // SAST is UTC+2
    const localHour = now.getUTCHours() + 2;
    if (localHour < 8 || localHour > 20) {
        console.log('Security ping aborted: outside operational hours.');
        return;
    }
    const twoHoursFromNow = Date.now() + 2 * 60 * 60 * 1000;
    const snapshot = await db.collection('session_tokens')
        .where('expiresAt', '>=', twoHoursFromNow - 1000)
        .where('expiresAt', '<=', twoHoursFromNow + 1000)
        .get();
    for (const doc of snapshot.docs) {
        const { phone, threadId } = doc.data();
        // Fire Meta API security ping
        await axios.post('https://graph.facebook.com/v18.0/messages', {
            to: phone,
            threadId,
            text: 'Logistical note: This secure communication window will close in 2 hours. Reply to this message if you require the desk to remain open. Otherwise, the session will cleanly terminate.'
        }, {
            headers: { Authorization: `Bearer ${process.env.META_ACCESS_TOKEN}` }
        });
    }
    console.log('Security pings sent for expiring sessions.');
});
