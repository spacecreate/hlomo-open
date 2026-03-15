// src/ledger.js
// The Community Record: Firestore writes to the Estate Ledger and Resident Vault.

const admin = require("firebase-admin");
const db = admin.firestore();

// Exported logic will be implemented after extraction from index.js

// Unified logic for identifying residents, leads, and visitors
async function getContact(phoneNumber) {
    try {
        // Check in priority order: residents → members → leads → coldLeads → communities
        const residentDoc = await db.collection("residents").doc(phoneNumber).get();
        if (residentDoc.exists) {
            const data = residentDoc.data();
            return {
                ...data,
                status: 'resident',
                isActive: (data.sovereignAgreementAccepted || data.isActiveResident) ? true : false,
                state: data.state || 'ACTIVE',
                tags: data.tags || [],
                inviteCode: data.inviteCode || null,
                firstName: data.name || 'Resident',
                estateName: data.potentialEstateName || 'Your Estate'
            };
        }
        const memberDoc = await db.collection("members").doc(phoneNumber).get();
        if (memberDoc.exists) {
            const data = memberDoc.data();
            return {
                ...data,
                status: 'member',
                isActive: true,
                state: data.state || 'ACTIVE',
                tags: data.tags || [],
                inviteCode: null,
                firstName: data.displayName || 'Member',
                estateName: null
            };
        }
        const leadDoc = await db.collection("leads").doc(phoneNumber).get();
        if (leadDoc.exists) {
            const data = leadDoc.data();
            return {
                ...data,
                status: 'outreach',
                isActive: false,
                state: data.state || 'PENDING',
                tags: data.tags || [],
                inviteCode: data.inviteCode || null,
                firstName: data.name || 'Pilot',
                estateName: data.estateName || null
            };
        }
        const coldLeadDoc = await db.collection("coldLeads").doc(phoneNumber).get();
        if (coldLeadDoc.exists) {
            const data = coldLeadDoc.data();
            return {
                ...data,
                status: 'visitor',
                isActive: false,
                state: 'VISITOR',
                tags: [],
                inviteCode: null,
                firstName: null,
                estateName: null
            };
        }
        // NEW: Check communities collection for a matching phoneNumber field
        const communitiesSnapshot = await db.collection("communities").where("phoneNumber", "==", phoneNumber).limit(1).get();
        if (!communitiesSnapshot.empty) {
            const doc = communitiesSnapshot.docs[0];
            const data = doc.data();
            return {
                ...data,
                communityId: doc.id, // Capture the Document ID (e.g., BHG001)
                estateName: data.name || data.estateName // Preserve for legacy UI
            };
        }
        return {
            status: 'unknown',
            isActive: false,
            state: 'VISITOR',
            tags: [],
            inviteCode: null,
            firstName: null,
            estateName: null
        };
    } catch (error) {
        console.error("Error getting contact:", error);
        return {
            status: 'unknown',
            isActive: false,
            state: 'VISITOR',
            tags: [],
            inviteCode: null,
            firstName: null,
            estateName: null
        };
    }
}

// Retrieval logic for sovereign profile data
async function getResident(phoneNumber) {
    const doc = await db.collection("residents").doc(phoneNumber).get();
    return doc.exists ? doc.data() : null;
}

// Primary engine for saving "Gold" to the community record
async function logToLedger(phoneNumber, message, meta) {
    await db.collection("residentLedger").add({
        residentId: phoneNumber,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        entry: message,
        ...(meta ? { metadata: meta } : {})
    });
}

// Audit-trail logic for estate safety
async function logToSecurityLedger(phoneNumber, message, communityId) {
    await db.collection("securityLedger").add({
        residentId: phoneNumber,
        communityId,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        entry: message
    });
}

// Timestamp-management logic
async function updateLastInteraction(phoneNumber) {
    await db.collection("members").doc(phoneNumber).set({
        lastInteractionTimestamp: new Date()
    }, { merge: true });
}

// Protocol for resetting the 24-hour WhatsApp window
async function resetMessagingWindow(phoneNumber) {
    await db.collection("members").doc(phoneNumber).set({
        lastInteractionTimestamp: new Date(0)
    }, { merge: true });
}

module.exports = {
    getContact,
    getResident,
    logToLedger,
    logToSecurityLedger,
    updateLastInteraction,
    resetMessagingWindow
};
