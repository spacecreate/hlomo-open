// public/js/auth.js

document.addEventListener('DOMContentLoaded', () => {

    // Get references to the HTML elements
    const googleLoginButton = document.getElementById('google-login-button');
    const loggedOutView = document.getElementById('logged-out-view');
    const loggedInView = document.getElementById('logged-in-view');
    const userWelcomeMessage = document.getElementById('user-welcome-message');

    // --- Handle Google Login button click ---
    googleLoginButton.addEventListener('click', () => {
        const provider = new firebase.auth.GoogleAuthProvider();
        auth.signInWithPopup(provider)
            .then((result) => {
                // This gives you a Google Access Token. You can use it to access the Google API.
                const credential = result.credential;
                const token = credential.accessToken;
                // The signed-in user info.
                const user = result.user;
                console.log('Successfully signed in with Google:', user.displayName);
            })
            .catch((error) => {
                // Handle Errors here.
                const errorCode = error.code;
                const errorMessage = error.message;
                console.error(`Google sign-in error (${errorCode}):`, errorMessage);
            });
    });


    // --- Listen for auth state changes ---
    // This function runs when the page loads and anytime the user logs in or out.
    auth.onAuthStateChanged(user => {
        if (user) {
            // User is signed in.
            // Hide the login button and show the welcome message.
            loggedOutView.classList.add('hidden');
            loggedInView.classList.remove('hidden');
            userWelcomeMessage.textContent = `Welcome, ${user.displayName}!`;

        } else {
            // User is signed out.
            // Show the login button and hide the welcome message.
            loggedOutView.classList.remove('hidden');
            loggedInView.classList.add('hidden');
        }
    });

});