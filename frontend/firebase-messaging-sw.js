// This file must be in the public folder.

// Import and initialize the Firebase SDK
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

// Initialize Firebase in the Service Worker context with minimal config if needed.
// Note: Replace the placeholder with your messagingSenderId if Firebase Cloud Messaging is used.
let messaging = null;
try {
  if (!firebase.apps || !firebase.apps.length) {
    // Minimal initialization for FCM in SW (messagingSenderId is required)
    firebase.initializeApp({
      messagingSenderId: 'REPLACE_WITH_MESSAGING_SENDER_ID'
    });
  }
  // Retrieve an instance of Firebase Messaging so that it can handle background messages.
  messaging = firebase.messaging();
} catch (e) {
  // Messaging not configured; skip SW background handling
  console.warn('[firebase-messaging-sw] Firebase Messaging not initialized:', e);
}

// Optional: background notification handling (runs only if messaging is configured)
if (messaging && messaging.onBackgroundMessage) {
  messaging.onBackgroundMessage((payload) => {
    console.log('[firebase-messaging-sw.js] Received background message ', payload);

    const notificationTitle = payload?.notification?.title || 'New message';
    const notificationOptions = {
      body: payload?.notification?.body || '',
      icon: '/images/hlomo-logo1.jpeg'
    };

    self.registration.showNotification(notificationTitle, notificationOptions);
  });
}
