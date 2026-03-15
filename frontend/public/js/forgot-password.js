// public/js/forgot-password.js
import { auth } from './firebase-init.js';
import { sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

function initializeForgotPassword() {
  const form = document.getElementById('forgot-password-form');
  const messageArea = document.getElementById('message-area');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailInput = document.getElementById('email');
    const email = emailInput ? emailInput.value.trim() : '';

    messageArea.textContent = '';
    messageArea.className = 'text-sm mt-4';

    if (!email) {
      messageArea.textContent = 'Please enter your email address.';
      messageArea.classList.add('text-red-600');
      return;
    }

    try {
      await sendPasswordResetEmail(auth, email);
      messageArea.textContent = 'If an account exists for that email, a reset link has been sent.';
      messageArea.classList.add('text-green-600');
    } catch (error) {
      console.error('Password reset error:', error);
      messageArea.textContent = 'Could not send reset email. Please try again later.';
      messageArea.classList.add('text-red-600');
    }
  });
}

document.addEventListener('firebase-ready', initializeForgotPassword);
