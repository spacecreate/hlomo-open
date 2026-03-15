// callable-test-admin.js: Use firebase-admin to call the incinerateEstate function via HTTP
const axios = require('axios');
const estateID = 'purgatory-test-01';

(async () => {
  try {
    const response = await axios.post(
      'https://us-central1-hlomo-8ba54.cloudfunctions.net/incinerateEstate',
      { data: { estateID } }
    );
    console.log('Incinerator Audit Hash:', response.data.hash || response.data);
  } catch (err) {
    if (err.response) {
      console.error('Incinerator call failed:', err.response.data);
    } else {
      console.error('Incinerator call failed:', err.message);
    }
  }
})();
