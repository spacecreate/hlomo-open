exports.whatsappIntake = require("./whatsapp-intake").whatsappIntake;
/**
 * functions/index.js
 * The Dispatcher of Hlomo (Backend)
 */

const admin = require("firebase-admin");
const { onRequest } = require("firebase-functions/v2/https");

admin.initializeApp();

const { airlock } = require("./src/webhook");
const { librarian } = require("./src/librarian"); // NEW IMPORT

// THE AIRLOCK: Primary WhatsApp Traffic
// V: We are adding the 'invoker' property to the options object
exports.whatsappwebhook = onRequest({ 
    region: "us-central1", 
    secrets: ["GEMINI_API_KEY"],
    invoker: 'public' // 🚀 THIS UNLOCKS THE FRONT DOOR
}, async (req, res) => {
    return await airlock(req, res);
});


// THE LIBRARIAN: Document Serving Logic
exports.serveSovereignDocument = onRequest({
    region: "us-central1"
}, async (req, res) => {
    return await librarian(req, res);
});

// THE ADMIN SYNC: Master & Mirror Protocol
exports.updateEstateAdmins = require("./src/updateEstateAdmins").updateEstateAdmins;
exports.incinerateEstate = require("./incinerator").incinerateEstate;
exports.contentAirlock = require("./content-airlock").contentAirlock;
exports.morningLedgerPulse = require("./morningLedgerCron").morningLedgerPulse;
exports.queueKnowledgeIngestion = require("./knowledgeRag").queueKnowledgeIngestion;
exports.listKnowledgeDocuments = require("./knowledgeRag").listKnowledgeDocuments;
exports.ingestKnowledgePdf = require("./knowledgeRag").ingestKnowledgePdf;
exports.askKnowledgeBase = require("./knowledgeRag").askKnowledgeBase;
exports.generateInvite = require("./inviteMembers").generateInvite;
exports.consumeInvite = require("./inviteMembers").consumeInvite;
exports.revokeInvite = require("./inviteMembers").revokeInvite;
exports.inviteMemberByEmail = require("./inviteMembers").inviteMemberByEmail;
exports.generateInviteLink = require("./inviteMembers").generateInviteLink;
exports.submitEstateApplication = require("./estateApplications").submitEstateApplication;
exports.captureLead = require("./captureLead").captureLead;