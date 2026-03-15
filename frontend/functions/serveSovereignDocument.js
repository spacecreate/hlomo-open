const functions = require("firebase-functions");
const admin = require("firebase-admin");
const path = require("path");
const fs = require("fs");

// Correctly initialize admin if not already initialized
if (admin.apps.length === 0) {
  admin.initializeApp();
}

exports.serveSovereignDocument = functions.https.onRequest(async (req, res) => {
    const docId = req.query.doc;

    if (!docId) {
        return res.status(400).send("Bad Request: Missing 'doc' query parameter.");
    }

    const manifestPath = path.join(__dirname, "..", "public", "index.json");

    try {
        const manifestData = fs.readFileSync(manifestPath, "utf8");
        const manifest = JSON.parse(manifestData);
        const documentUrl = manifest[docId];

        if (documentUrl) {
            console.log(`Redirecting docId '${docId}' to: ${documentUrl}`);
            // Perform a 302 Found redirect
            return res.redirect(302, documentUrl);
        } else {
            console.warn(`docId '${docId}' not found in manifest.`);
            return res.status(404).send("Not Found: The requested document ID does not exist.");
        }
    } catch (error) {
        console.error("Error processing document request:", error);
        if (error.code === 'ENOENT') {
            return res.status(500).send("Internal Server Error: The document manifest is missing.");
        }
        return res.status(500).send("Internal Server Error: Could not process your request.");
    }
});
