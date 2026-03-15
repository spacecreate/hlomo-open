// public/js/firebase-init.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, setPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";
import { getFunctions } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-functions.js";

// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyAJMoUQlev9Y8q0wAugmrXpW1Xeq9bldWg",
    authDomain: "hlomo-8ba54.firebaseapp.com",
    projectId: "hlomo-8ba54",
    storageBucket: "hlomo-8ba54.firebasestorage.app",
    messagingSenderId: "112604489010",
    appId: "1:112604489010:web:d6187165ff75b2f1a2e32b",
    measurementId: "G-GSLKS5ZT1F"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app);

// Set persistence to local storage to avoid third-party cookie issues
setPersistence(auth, browserLocalPersistence)
    .then(() => {
        console.log('✓ Firebase initialized successfully');
        // Dispatch the event to let other scripts know Firebase is fully ready
        document.dispatchEvent(new Event('firebase-ready'));
    })
    .catch((error) => {
        console.error("Error setting auth persistence:", error);
    });