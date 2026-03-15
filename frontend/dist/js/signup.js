// public/js/signup.js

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
import { signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

function initializeSignupPage() {
    const signupForm = document.getElementById('signup-form');
    const errorMessage = document.getElementById('signup-error-message');

    if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            errorMessage.classList.add('hidden');
            
            const email = document.getElementById('signup-email').value;
            const password = document.getElementById('signup-password').value;
            const confirmPassword = document.getElementById('confirm-password').value;

            // Validate passwords match
            if (password !== confirmPassword) {
                errorMessage.textContent = 'Passwords do not match';
                errorMessage.classList.remove('hidden');
                return;
            }

            // Use email as displayName for now (can be updated later in profile)
            const displayName = email.split('@')[0];

            try {
                // Step 1: Ask our backend to create the user account and profile
                const createResponse = await fetch(`${API_BASE}/api/signup`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ displayName, email, password })
                });

                if (!createResponse.ok) {
                    const errorData = await createResponse.json();
                    throw new Error(errorData.error || 'Failed to create account.');
                }

                // Step 2: If creation is successful, log the new user in on the client-side
                const userCredential = await signInWithEmailAndPassword(auth, email, password);
                const idToken = await userCredential.user.getIdToken();

                // Step 3: Send the token to the backend to create a secure session
                const sessionResponse = await fetch(`${API_BASE}/api/sessionLogin`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ idToken: idToken }),
                });

                if (!sessionResponse.ok) { throw new Error('Backend session creation failed.'); }

                // Step 4: Redirect to the dashboard
                window.location.href = '/dashboard.html';

            } catch (error) {
                console.error("Signup Error:", error);
                errorMessage.textContent = error.message;
                errorMessage.classList.remove('hidden');
            }
        });
    }
}

document.addEventListener('firebase-ready', initializeSignupPage);