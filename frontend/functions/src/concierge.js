// src/concierge.js
// The Concierge: Outbound Communications & Template Management

const axios = require('axios');
const admin = require("firebase-admin");
// Check if app is already initialized to avoid "Duplicate App" errors
if (!admin.apps.length) {
    admin.initializeApp();
}
const db = admin.firestore();

// Library URL for serving documents (Updated to Firebase Uplink)
const LIBRARY_URL = String(process.env.HLOMO_APP_URL || 'https://hlomo.com').replace(/\/$/, '');

// 1. GENERIC WHATSAPP SENDER (The Muscle)
async function sendWhatsAppMessage(phoneNumber, message, previewUrl = false) {
    const WHATSAPP_API_URL = process.env.WHATSAPP_API_URL;
    const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
    const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;

    const payload = {
        messaging_product: "whatsapp",
        to: phoneNumber,
        type: "text",
        text: {
            body: message,
            preview_url: previewUrl
        }
    };

    try {
        const response = await axios.post(
            `${WHATSAPP_API_URL}/${WHATSAPP_PHONE_NUMBER_ID}/messages`,
            payload,
            {
                headers: {
                    'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
                    'Content-Type': 'application/json'
                }
            }
        );
        console.log("✅ WhatsApp message sent:", response.data);
        return { success: true, data: response.data };
    } catch (error) {
        console.error("❌ WhatsApp send error:", error.response?.data || error.message);
        return { success: false, error: error.response?.data || error.message };
    }
}

// 2. TEMPLATE SENDER (The Handshake)
async function sendSovereignTemplate(phoneNumber, templateName, variables) {
    const WHATSAPP_API_URL = process.env.WHATSAPP_API_URL;
    const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
    const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;

    // Force phone number to digits only (no +, no spaces)
    const cleanPhone = (phoneNumber || "").toString().replace(/\D/g, "");

    let metaTemplate;
    if (templateName === "sovereign_concierge_v1") {
        metaTemplate = {
            name: "sovereign_concierge_v1",
            language: { code: "en" },
            components: [
                {
                    type: "button",
                    sub_type: "url",
                    index: "0",
                    parameters: [
                        { type: "text", text: variables.estate_id }
                    ]
                }
            ]
        };
    } else {
        // Default legacy template logic
        const resident_alias = variables?.resident_alias || "Member";
        const formal_name = variables?.formal_name || "Estate";
        const estate_id = variables?.estate_id || "estate";
        metaTemplate = {
            name: templateName,
            language: { code: "en" },
            components: [
                {
                    type: "body",
                    parameters: [
                        { type: "text", text: resident_alias },
                        { type: "text", text: formal_name }
                    ]
                },
                {
                    type: "button",
                    sub_type: "url",
                    index: "0",
                    parameters: [
                        { type: "text", text: estate_id }
                    ]
                }
            ]
        };
    }

    const payload = {
        messaging_product: "whatsapp",
        to: cleanPhone,
        type: "template",
        template: metaTemplate
    };

    try {
        const response = await axios.post(
            `${WHATSAPP_API_URL}/${WHATSAPP_PHONE_NUMBER_ID}/messages`,
            payload,
            {
                headers: {
                    'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
                    'Content-Type': 'application/json'
                }
            }
        );
        // Node.js logging only
        try {
            console.log("MetaAPI Response", JSON.stringify(response.data));
        } catch (logErr) {
            // Failsafe: do not block Meta send on logging error
        }
        console.log(`✅ Template sent to ${cleanPhone}`);
        return { metaResponse: response.data };
    } catch (error) {
        try {
            console.error("MetaAPI Error", JSON.stringify(error.response?.data || error.message));
        } catch (logErr) {
            // Failsafe: do not block error return on logging error
        }
        console.error(`❌ Failed to send template to ${cleanPhone}:`, error.response?.data);
        return { metaResponse: error.response?.data };
    }
    // 3. The "Sandboxed" Reality: If in WABA dev mode, only test numbers will work. Check Meta Dashboard.
}

// 3. SPECIFIC DOCUMENT HANDLERS
async function sendManifesto(phoneNumber) {
    try {
        // FIX: Passing an OBJECT, not an ARRAY
        await sendSovereignTemplate(phoneNumber, 'sovereign_launch_v1', {
            resident_alias: "Friend", // {{1}}
            formal_name: "Sovereign Estate" // {{2}}
        });
        
        await db.collection("outreachLeads").doc(phoneNumber).update({ state: "NEEDS_ASSIST" });
    } catch (error) {
        console.error("Librarian Handshake Error:", error);
    }
}

async function sendMechanicsPaper(phoneNumber) {
    const docLink = `${LIBRARY_URL}/sovereign-docs/03-sovereign-mechanics.html`;
    const response = `I have retrieved the *Sovereign Mechanics* white paper from the Desk.\n\n` +
                     `It details our protocol for **Identity Sovereignty** (The Key Ring) and the distinction between the **Community Ledger** and your **Private Vault**.\n\n` +
                     `${docLink}`;
                     
    await sendWhatsAppMessage(phoneNumber, response, true);
}

// 4. INBOUND ROUTER (For legacy support if needed)
async function handleConciergeMessage(phoneNumber, textBody) {
    const lower = textBody.trim().toLowerCase();
    if (lower.includes('mechanics')) {
        await sendMechanicsPaper(phoneNumber);
    }
}

// 5. EXPORTS (At the bottom, creating a sealed module)
module.exports = {
    sendWhatsAppMessage,   // <--- The Critical Missing Link
    sendSovereignTemplate,
    sendManifesto,
    sendMechanicsPaper,
    handleConciergeMessage
};
