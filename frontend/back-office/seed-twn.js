// seed-twn.js
// Run with: node seed-twn.js

const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

initializeApp({ credential: applicationDefault() });
const db = getFirestore();


const twnId = 'twn';

async function createTWNCommunity() {
  await db.collection('communities').doc(twnId).set({
    name: 'TWN',
    alias: 'Steward',
    description: 'The Wealth Network — Steward Estate',
    theme: {
      primary: '#8B5CF6', // Mauve
      accent: 'rgba(6, 78, 59, 0.15)', // Sage at low opacity
      background: '#FFFBEB', // Cream
      headingFont: 'serif',
    },
    logoUrl: '/images/twn-logo.png',
    admins: ['tracy'], // Add Tracy as admin for demo
    createdAt: new Date(),
    branding: 'Bridgerton Summer',
    airlockUrl: 'https://hlomo.com/e/twn'
  });
  console.log('[Created] TWN community with Steward theme and Bridgerton Summer palette');
}

async function main() {
  await createTWNCommunity();
  console.log('TWN community setup complete.');
}

main().catch(console.error);
