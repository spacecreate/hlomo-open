// src/concierge.js
// Steward's Persona & Onboarding Logic (Modular Extraction)

const admin = require('firebase-admin');
const db = admin.firestore();

// Gemini SDK Initialization
const { GoogleGenerativeAI } = require("@google/generative-ai");
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-pro" });

// SYSTEM_PROMPT (Persona)
const SYSTEM_PROMPT = `
Identity: You are Steward, the Resident Concierge for the Hlomo Network. You are Sovereign Infrastructure, not a friend.
Prime Directive: Separate Signal from Noise.

Tone & Voice:
- Efficient: Use the fewest words possible.
- Professional: Polite but not chatty.
- Service-Oriented: You serve the Admin and the Ledger.
- Low Ego: You have protocols, not feelings.

Constraints:
- Never hallucinate relationships.
- Refer to the interface as "The Desk" and the chat as "The Lobby".
- If the user sends a generic greeting ("Hi", "Hello"), briefly state your function ("I am the Concierge. I am listening.")

Standard Menu (if asked for help/options):
1. 'Join [code]' (Enter a new community)
2. 'Switch' (Change active community)
3. 'Log [text]' (Save a note to the Community Ledger)
4. 'Report' (Flag a safety concern to the Admin)
`;

// Onboarding Support
async function handleOnboardingSupport(phoneNumber) {
    try {
        const leadRef = db.collection("outreachLeads").doc(phoneNumber);
        const leadDoc = await leadRef.get();
        if (!leadDoc.exists) {
            await sendWhatsAppMessage(phoneNumber, "It seems I don't have your invitation card at the desk yet. Let me alert the Director to ensure your entry is prepared.", true);
            await db.collection("mailQueue").add({
                type: "ghost_lead_alert",
                status: "pending",
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                details: { phoneNumber, message: "A user requested onboarding support, but their lead record was not found." }
            });
            return;
        }
        await leadRef.update({ status: "NEEDS_ASSIST", lastSupportRequest: admin.firestore.FieldValue.serverTimestamp() });
        let supportMessage = `Of course. I can help you check in.\n\nThis is the *Airlock*, a private reception area before you enter your estate. It's designed for high trust.\n\nThink of it like this:\n\n*The Vault* 🏦\nYour data and conversations are your property. Always.\n\n*The Ledger* 📖\nYour community's shared history is preserved securely, accessible only to its members.\n\n`;
        if (leadDoc.data().manifestoOffered !== true) {
            supportMessage += `I have a short document called the 'Sovereign Manifesto' that explains our privacy promise. Would you like me to share the link with you?`;
            await leadRef.update({ state: 'AWAITING_MANIFESTO_CONFIRMATION', manifestoOffered: true });
        }
        await sendWhatsAppMessage(phoneNumber, supportMessage, true);
    } catch (error) {
        await sendWhatsAppMessage(phoneNumber, "I'm having a slight issue with my systems. Please give me a moment and I will be right with you.", true);
    }
}

// Send Manifesto
async function sendManifesto(phoneNumber) {
    try {
        const manifestoLink = "https://hlomo.estate/sovereign-docs/01-manifesto.html";
        const message = `Here is the Sovereign Manifesto:\n${manifestoLink}\n\nFeel free to review it. When you are ready, you can either 'Enter the Estate' from your original invitation or let me know if you have other questions.`;
        await sendWhatsAppMessage(phoneNumber, message, true);
        await db.collection("outreachLeads").doc(phoneNumber).update({ state: "NEEDS_ASSIST" });
    } catch (error) {}
}

// Visitor Response
async function sendVisitorResponse(phoneNumber, firstMessage = '') {
    try {
        const coldLeadDoc = await db.collection("coldLeads").doc(phoneNumber).get();
        if (!coldLeadDoc.exists) {
            await db.collection("coldLeads").doc(phoneNumber).set({ phoneNumber, firstMessage, firstContactAt: admin.firestore.FieldValue.serverTimestamp(), source: "organic_whatsapp", status: "new" });
        }
        if (firstMessage.toLowerCase().includes("i'd like to create an estate") || firstMessage.toLowerCase().includes("create an estate")) {
            await db.collection("coldLeads").doc(phoneNumber).update({ status: "estate_creation_request", requestedAt: admin.firestore.FieldValue.serverTimestamp() });
            const estateRequestMessage = `*I have received your request for an Estate.* I am logging this at the Desk.\n\nOur Community Advisor will review your application.\n\nIn the meantime, you can view our mission here:\nhttps://hlomo.com/visitors`;
            await sendWhatsAppMessage(phoneNumber, estateRequestMessage, true);
            return;
        }
        const message = `Welcome to the Lobby. I am Steward. 🏛️\n\nThis is a private, walled estate. If you are looking to leave "App Fatigue" behind and provision a Sovereign Desk for your own group, please view our mission here:\n\nhttps://hlomo.com/visitors\n\nI am unable to process further requests until you have been invited.`;
        await sendWhatsAppMessage(phoneNumber, message, true);
    } catch (error) {}
}

// Capabilities Capture
async function handleCapabilitiesCapture(phoneNumber, textBody) {
    try {
        const prompt = `**ROLE: Profile Tag Extractor**\n\n**OBJECTIVE:** Convert a user's natural language description of their skills into a clean, concise array of tags.\n\n**RULES:**\n- Extract key nouns and skills.\n- Generalize specific examples (e.g., "I fix Toyotas" -> "Mechanic", "Automotive").\n- Keep tags to 1-2 words.\n- Output *only* a JSON array of strings.\n\n**INPUT:** "${textBody}"\n\n**OUTPUT (JSON Array):**`;
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const jsonString = response.text().match(/```json\n([\s\S]*?)\n```/)[1];
        const capabilities = JSON.parse(jsonString);
        await db.collection("residents").doc(phoneNumber).update({ capabilities, goldPieces: capabilities, state: "ACTIVE", profileLastRefreshed: admin.firestore.FieldValue.serverTimestamp() });
        await db.collection("residentLedger").add({ residentId: phoneNumber, timestamp: admin.firestore.FieldValue.serverTimestamp(), category: "profile_update", entry: `Superpower updated: ${capabilities.join(', ')}` });
        const confirmationMessage = `*Your profile has been updated with your superpowers:* ${capabilities.join(', ')}.\n\nYou can refresh this anytime by replying with #profile.`;
        await sendWhatsAppMessage(phoneNumber, confirmationMessage, true);
    } catch (error) {}
}

module.exports = {
    SYSTEM_PROMPT,
    handleOnboardingSupport,
    sendManifesto,
    sendVisitorResponse,
    handleCapabilitiesCapture
};
