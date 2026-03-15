// Use the shared Firebase configuration from firebase-init.js
// This file should be loaded as a module or via script tag after firebase-init.js

// Ensure Firebase is initialized from the main config
if (typeof firebase === 'undefined') {
    console.error('Firebase not loaded. Include firebase-init.js first.');
}

const db = firebase.firestore();

// List communities
async function loadCommunities() {
  const list = document.getElementById('communityList');
  list.innerHTML = '';
  const snapshot = await db.collection('communities').get();
  snapshot.forEach(doc => {
    const data = doc.data();
    const div = document.createElement('div');
    div.className = 'community-card';
    div.innerHTML = `<h3>${data.name}</h3><p>${data.description || ''}</p><button onclick="joinCommunity('${doc.id}')">Join</button>`;
    list.appendChild(div);
  });
}

window.joinCommunity = async function(id) {
  alert('Joined community: ' + id);
  // Add logic to update user profile or membership
};

window.onload = loadCommunities;
