// geminiFlash.js
// Gemini 1.5 Flash API integration for Steward Brain Hook

const { GoogleGenerativeAI } = require('@google/generative-ai');
const admin = require('firebase-admin');
const db = admin.firestore();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

/**
 * Calls Gemini 1.5 Flash with the provided prompt and context.
 * @param {string} messageText - The user message.
 * @param {string} hashedWhatsAppId - The tokenized WhatsApp ID.
 * @param {string} estateId - The community/estate ID.
 * @param {string} estateName - The name of the estate.
 * @returns {Promise<string>} Gemini response.
 */
async function stewardBrainHook({ messageText, hashedWhatsAppId, estateId, estateName }) {
  // Retrieve Manifesto from Firestore
  const manifestoSnap = await db.doc(`communities/${estateId}/vault/manifesto`).get();
  const manifesto = manifestoSnap.exists ? manifestoSnap.data().text || '' : '';

  // Compose system prompt
  const systemPrompt = `You are Steward, the high-status concierge for ${estateName}. Use Simple-talk: short, declarative sentences. Your only source of truth is the provided Manifesto. If the answer is missing, flag it for the Council. Never use jargon.`;

  // Compose Gemini input
  const prompt = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `Manifesto:\n${manifesto}\n\nUser: ${messageText}` }
  ];

  // Call Gemini 1.5 Flash
  let response = 'No response.';
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    const result = await model.generateContent({ contents: prompt });
    response = result?.response?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response.';
  } catch (err) {
    response = 'No response.';
  }

  // Escalation logic: Council Fallback
  const refusalPatterns = [
    /^no response\.?$/i,
    /i (?:don'?t|cannot|can't|am unable to) (?:answer|help|provide|find|respond)/i,
    /as an ai language model/i,
    /i do not have enough information/i,
    /i am not able to/i,
    /i'm sorry/i
  ];
  const isRefusal = refusalPatterns.some((pat) => pat.test(response.trim()));
  if (isRefusal) {
    // Write escalation to Firestore
    await db.collection(`communities/${estateId}/vault/escalations`).add({
      user: hashedWhatsAppId,
      message: messageText,
      timestamp: new Date().toISOString(),
      event: 'admin_escalation',
      status: 'open'
    });
    return 'I am unable to find that in the Manifesto. I have flagged this for the Council to review. They will get back to you shortly.';
  }
  return response;
}

module.exports = { stewardBrainHook };