// get-incinerator-log.js: Retrieve the latest incinerator log for purgatory-test-01
const admin = require('firebase-admin');
admin.initializeApp({ projectId: 'hlomo-8ba54' });
const db = admin.firestore();

(async () => {
  const snapshot = await db.collection('incineratorLogs')
    .where('estateID', '==', 'purgatory-test-01')
    .orderBy('timestamp', 'desc')
    .limit(1)
    .get();
  if (snapshot.empty) {
    console.log('No incinerator log found for purgatory-test-01');
    process.exit(1);
  }
  snapshot.forEach(doc => {
    console.log('Incinerator Log:', doc.data());
  });
  process.exit(0);
})();
