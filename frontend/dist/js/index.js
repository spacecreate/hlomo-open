// public/js/index.js
import { auth } from './firebase-init.js';
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

function initializeIndexPage() {
    // If a user is already logged in, send them straight to their dashboard.
    onAuthStateChanged(auth, (user) => {
        if (user) {
            console.log('User is already logged in. Redirecting to dashboard...');
            window.location.href = '/dashboard.html';
        }
    });

    // Handle the main "Get Started" button click
    const mainSignupButton = document.getElementById('signup-button-main');
    if (mainSignupButton) {
        mainSignupButton.addEventListener('click', () => {
            // Redirect to the signup page
            window.location.href = '/signup.html';
        });
    }
}

// Wait for Firebase to be ready before running the logic
document.addEventListener('firebase-ready', initializeIndexPage);