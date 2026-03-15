import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getFunctions } from "firebase/functions";

// TODO: Replace this entire object with your actual Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyBjTD1XFzJouXp9inxBOJKRX-yO-BDMo4I",
  authDomain: "hlomo-8ba54.firebaseapp.com",
  projectId: "hlomo-8ba54",
  storageBucket: "hlomo-8ba54.appspot.com",
  messagingSenderId: "112604489010",
  appId: "1:112604489010:web:e47494ff4bf94936a2e32b",
  measurementId: "G-MLG2QBP3YX"
};

// Initialize the core Firebase framework
const app = initializeApp(firebaseConfig);

// Initialize the Firestore database and export it for V's dashboard to use
export const db = getFirestore(app);

// Initialize and export Firebase Auth for Sovereign login gate
export const auth = getAuth(app);
export const storage = getStorage(app);
export const functions = getFunctions(app);