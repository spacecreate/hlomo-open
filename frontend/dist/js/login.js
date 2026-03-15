// public/js/login.js

// API Configuration
function getApiBaseUrl() {
    const hostname = window.location.hostname;
    if (hostname === 'hlomo.com' || hostname === 'www.hlomo.com') {
        return 'https://hlomo-backend.onrender.com';
    }
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
        return 'http://localhost:3000';
    }
    return '';
}
const API_BASE = getApiBaseUrl();

import { auth } from './firebase-init.js';
import { 
    signInWithEmailAndPassword, 
    GoogleAuthProvider, 
    signInWithPopup, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

function initializeLoginPage() {
    const loginForm = document.getElementById('login-form');
    const errorMessage = document.getElementById('error-message');
    const googleSignInButton = document.getElementById('google-signin-button');
    const loginContainer = document.getElementById('login-container');
    const passwordInput = document.getElementById('password');
    const togglePasswordButton = document.getElementById('toggle-password');
    const eyeOpen = document.getElementById('eye-open');
    const eyeClosed = document.getElementById('eye-closed');

    onAuthStateChanged(auth, (user) => {
        if (user) {
            window.location.href = '/dashboard.html';
        } else {
            if (loginContainer) {
                loginContainer.classList.remove('hidden');
            }
        }
    });

    // --- Handler for Email/Password Form ---
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            errorMessage.classList.add('hidden');
            const email = loginForm['email'].value;
            const password = loginForm['password'].value;

            try {
                const userCredential = await signInWithEmailAndPassword(auth, email, password);
                const idToken = await userCredential.user.getIdToken();

                const response = await fetch(`${API_BASE}/api/sessionLogin`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ idToken: idToken }),
                });

                if (!response.ok) { throw new Error('Backend session creation failed.'); }
                window.location.href = '/dashboard.html';
            } catch (error) {
                console.error("Login Error:", error);
                errorMessage.textContent = 'Invalid email or password. Please try again.';
                errorMessage.classList.remove('hidden');
            }
        });
    }

    // --- Handler for Google Sign-In Button ---
    if (googleSignInButton) {
        googleSignInButton.addEventListener('click', async () => {
            const provider = new GoogleAuthProvider();
            try {
                const result = await signInWithPopup(auth, provider);
                const idToken = await result.user.getIdToken();

                const response = await fetch(`${API_BASE}/api/sessionLogin`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ idToken: idToken }),
                });

                if (!response.ok) { throw new Error('Backend authentication failed.'); }
                window.location.href = '/dashboard.html';
            } catch (error) {
                console.error("Google Auth Failed:", error);
            }
        });
    }

    // --- Event Listener for the Eye Icon ---
    if (togglePasswordButton) {
        togglePasswordButton.addEventListener('click', () => {
            const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordInput.setAttribute('type', type);
            eyeOpen.classList.toggle('hidden');
            eyeClosed.classList.toggle('hidden');
        });
    }
}

document.addEventListener('firebase-ready', initializeLoginPage);