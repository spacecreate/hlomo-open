// callable-test-firebase-admin.js: Use firebase-admin to call the incinerateEstate callable function
const admin = require('firebase-admin');
const { getFunctions } = require('firebase-admin/functions');

admin.initializeApp({
  projectId: 'hlomo-8ba54',
});

(async () => {
  try {
    const functions = getFunctions('us-central1');
    const result = await functions.callable('incinerateEstate')({ estateID: 'purgatory-test-01' });
    console.log('Incinerator Audit Hash:', result.hash);
  } catch (err) {
    console.error('Incinerator call failed:', err.message, err.code, err.details);
  }
})();
