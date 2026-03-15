document.addEventListener("DOMContentLoaded", () => {
    const params = new URLSearchParams(window.location.search);
    const estateId = params.get("estate");

    // --- Sprint 15: Psychological Safety ---
    const mainTitle = document.getElementById("main-title");
    const mainSubtitle = document.getElementById("main-subtitle");
    const whyHlomoButton = document.getElementById("why-hlomo-button");
    const whyHlomoModal = document.getElementById("why-hlomo-modal");
    const closeModalButton = document.getElementById("close-modal");

    if (estateId) {
        console.log(`[Landing] Estate ID detected: ${estateId}`);
        
        // Store the estate ID in session storage to persist it across the session
        sessionStorage.setItem("estate_id", estateId);

        // Update the "Chat with Steward" button link
        const chatButton = document.getElementById("chat-button"); // Assuming the button has this ID
        if (chatButton) {
            const baseWaLink = "https://wa.me/14155238886?text=REGISTER";
            chatButton.href = `${baseWaLink}_${estateId.toUpperCase()}`;
            console.log(`[Landing] Updated 'Chat with Steward' link: ${chatButton.href}`);
        }

        // Update landing page text
        if (mainTitle && mainSubtitle) {
            if (estateId.toLowerCase() === 'twn') {
                mainTitle.textContent = "Welcome, Neighbour.";
                mainSubtitle.textContent = "You've been invited to join The Welgelegen Neighbourhood.";
            }
            // Add more estate-specific text here in the future
        }

    }

    // Modal logic
    if (whyHlomoButton && whyHlomoModal && closeModalButton) {
        whyHlomoButton.addEventListener("click", () => {
            whyHlomoModal.classList.remove("hidden");
        });

        closeModalButton.addEventListener("click", () => {
            whyHlomoModal.classList.add("hidden");
        });

        // Close modal if clicking outside of it
        whyHlomoModal.addEventListener("click", (e) => {
            if (e.target === whyHlomoModal) {
                whyHlomoModal.classList.add("hidden");
            }
        });
    }
});
