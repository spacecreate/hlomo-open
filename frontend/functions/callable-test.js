// callable-test.js: Directly invoke the incinerateEstate callable function for audit hash
const { getFunctions, httpsCallable } = require('firebase/functions');
const { initializeApp } = require('firebase/app');

const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY,
  authDomain: process.env.FIREBASE_AUTH_DOMAIN,
  projectId: 'hlomo-8ba54',
};

const app = initializeApp(firebaseConfig);
const functions = getFunctions(app, 'us-central1');

(async () => {
  try {
    const incinerateEstate = httpsCallable(functions, 'incinerateEstate');
    const result = await incinerateEstate({ estateID: 'purgatory-test-01' });
    console.log('Incinerator Audit Hash:', result.data.hash);
  } catch (err) {
    console.error('Incinerator call failed:', err.message, err.code, err.details);
  }
})();
