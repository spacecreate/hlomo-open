
// 1. THE SINGLE SOURCE OF TRUTH (Links & Content)
// 1. THE SINGLE SOURCE OF TRUTH (Updated to Firebase Uplink)
const BASE_URL = String(process.env.HLOMO_APP_URL || "https://hlomo.com").replace(/\/$/, '');

const PROTOCOLS = {
    manifesto: {
        link: `${BASE_URL}/sovereign-docs/01-manifesto.html`,
        desc: "The foundation of our movement. This is the first step toward the Estate."
    },
    compliance: {
        link: `${BASE_URL}/sovereign-docs/02-global-compliance.html`,
        desc: "Our jurisdictional framework. This ensures our independence from the Bazaar."
    },
    mechanics: {
        link: `${BASE_URL}/sovereign-docs/03-sovereign-mechanics.html`,
        desc: "The technical blueprint. This is how the Sovereign Estate functions at the core."
    },
    library: {
        link: `${BASE_URL}/articles.html`,
        desc: "The full repository of our heritage and collective intelligence."
    }
};

// 2. WEB REDIRECT LOGIC (The "Old" Librarian)
async function librarian(req, res) {
    const docId = req.query.doc;
    if (docId && PROTOCOLS[docId]) {
        return res.redirect(301, PROTOCOLS[docId].link);
    }
    return res.redirect(301, PROTOCOLS.library.link);
}

// 3. BRO'S UNIFIED BRAIN (The "New" Librarian)
async function getResponse(message, userId) {
    if (!message || typeof message !== 'string') return "I am Steward. Standing by.";
    
    const lower = message.trim().toLowerCase();

    // V: The "Landlord" Trigger
    if (lower.includes('kit') || lower.includes('start')) {
        return `*Sovereign Estate Starter Kit: Initial Provisioning*\n\n` +
               `1. *Define the Domain:* Determine the purpose (Family, Alum, Business).\n` +
               `2. *The Handshake:* Select your custom invite code.\n` +
               `3. *The Activation:* Forward your intent to Tracy. We will provision your private Ledger.\n\n` +
               `_You are moving from Resident to Landlord. Standing by for your directive._`;
    }

    // TRIGGER: Standard Protocols
    for (const [key, data] of Object.entries(PROTOCOLS)) {
        if (lower.includes(key)) {
            return `${data.desc}\n${data.link}`;
        }
    }

    // TRIGGER: Help
    if (lower.includes('help')) {
        return `I am Steward, your Chief of Staff. I can serve the following protocols: *Manifesto, Compliance, Mechanics, Library*, or the *Starter Kit*. Which do you require?`;
    }

    // FALLBACK: Guard Mode (No Echoing)
    return `I am Steward, your Chief of Staff. I am standing by to facilitate your entry into the Estate. I currently have the following protocols indexed: *Manifesto, Compliance, Mechanics, Library*, and the *Starter Kit*. Which would you like to review?`;
}

// 4. THE FIRST CONTACT (Only for the very first Handshake)
async function issueGreeting(phoneNumber) {
    return `👋 *Chief of Staff here!*\n\nWelcome to the Hlomo Desk, Pilot. I'm Steward. If you need a briefing on our protocols, just ask for the *Manifesto* or type *Help*.`;
}

const { sendWhatsAppMessage } = require("./concierge");
module.exports = { librarian, getResponse, issueGreeting, sendWhatsAppMessage };
