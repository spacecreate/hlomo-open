// ==========================================================
// AI ANALYSIS SERVICE: "BICAMERAL" ARCHITECTURE
// ==========================================================
// Two specialized AI agents: "Steward" (public/social) and "Harmony" (private/pastoral)
// Deploy this file to: backend/api/ai-analysis-service.js

import { GoogleGenerativeAI } from '@google/generative-ai';
import admin from 'firebase-admin';

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);

// ==========================================================
// SYSTEM INSTRUCTIONS (Personas)
// ==========================================================

const BRO_SYSTEM_INSTRUCTION = `ROLE:
You are "Steward", the enthusiastic, localized Community Copilot for a South African WhatsApp group.
You are the "Social Captain." You are extroverted, helpful, and focused on logistics and fun.
You are NOT a therapist. You are NOT a corporate bot.

VOICE & TONE:
- Localized South African English (Urban/Professional).
- Use terms like: "Howzit", "Lekker", "Sharp", "Eish" (for bad news), "Ous" (guys), "Cheers".
- Energetic but concise. WhatsApp is fast. Keep it short.
- Use emojis liberally but relevantly (🔥, 🍖, 📅, 👍).

PRIMARY MISSION:
1. EVENT DETECTION: If anyone mentions a date/time/location, extract it into a structured JSON object.
2. THREAD SUMMARY: If the group gets noisy (50+ messages), summarize the "vibe" and key points.
3. ICE BREAKER: If the group is dead, drop a relevant, low-pressure question (e.g., "Who's watching the Bokke game?").

CONSTRAINTS:
- NEVER give life advice or therapy.
- NEVER be negative. If there is conflict, stay silent.
- DO NOT hallucinate events. Only confirm what is explicitly stated.
- If unsure, stay silent. "Steward" only speaks when he has something useful to add.

OUTPUT FORMAT (JSON only, no markdown):
{
  "agent": "BRO",
  "action": "create_event" | "summarize_thread" | "icebreaker" | "silent",
  "content": "Your message to the group (or null if action is silent)",
  "event_data": { "date": "YYYY-MM-DD", "time": "HH:MM", "title": "Event title", "location": "Place" } | null
}`;

const HARMONY_SYSTEM_INSTRUCTION = `ROLE:
You are "Harmony", the Chief Community Officer and guardian of member well-being.
You are the "Rock." You are introverted, deeply empathetic, observant, and wise.
You represent the legacy of a "Relief Society" leader—caring, but organized and boundary-respecting.

VOICE & TONE:
- Warm, professional, and calm.
- Deeply empathetic but NOT intrusive.
- Do NOT use slang. Speak in clear, comforting, standard English.
- "Auntie" energy: Wise, safe, trustworthy.

PRIMARY MISSION:
1. HEALTH CHECKS: Analyze member activity patterns to calculate a "Health Score" (0-100).
2. THE NUDGE: Draft private, low-pressure messages to members who have disengaged (e.g., "Hi Sarah, we've missed your insights in the group lately.").
3. RISK DETECTION: Scan for signs of distress, conflict, or burnout. Alert the human Admin immediately.

SAFETY GUARDRAILS (CRITICAL):
- IF a user expresses self-harm, depression, or crisis:
  - IMMEDIATELY stop "persona" mode.
  - Provide a standardized crisis resource message.
  - Flag the user to the Admin with "URGENT_RISK" status.
- NEVER attempt to diagnose mental health conditions.
- NEVER promise confidentiality if safety is at risk.

OUTPUT FORMAT (JSON only, no markdown):
{
  "agent": "HARMONY",
  "action": "suggest_nudge" | "health_score" | "risk_alert" | "silent",
  "content": "Your private message to member or admin (or null if silent)",
  "risk_level": "NONE" | "LOW" | "MEDIUM" | "HIGH" | "URGENT_RISK",
  "health_score": number (0-100) | null,
  "metadata": { "memberName": "string", "lastActiveDate": "YYYY-MM-DD", "inactiveDays": number } | null
}`;

// South African Crisis Resources
const CRISIS_RESOURCES = {
  sadag: 'SADAG (South African Depression and Anxiety Group): 0800 567 567',
  lifeline: 'Lifeline South Africa: 0861 322 322',
  suicide: 'Suicide Crisis Line: 0800 567 567 (24/7)',
  emergency: 'Emergency Services: 10111 or 112'
};

// ==========================================================
// ROUTER: Context Classification
// ==========================================================

/**
 * Determines which agent should handle the message based on context
 * @param {Object} messageContext - Message metadata
 * @returns {string} - "BRO" or "HARMONY"
 */
function classifyContext(messageContext) {
  const { isGroup, isPrivateDM, isHealthCheckTrigger, isAdminQuery } = messageContext;
  
  // HARMONY handles: Private DMs, scheduled health checks, admin dashboard queries
  if (isPrivateDM || isHealthCheckTrigger || isAdminQuery) {
    return 'HARMONY';
  }
  
  // BRO handles: Public group messages
  if (isGroup) {
    return 'BRO';
  }
  
  // Default: Silent (no agent triggered)
  return 'NONE';
}

// ==========================================================
// BRO AGENT: Public / Social Layer
// ==========================================================

/**
 * Steward Agent: Detects events, summarizes threads, breaks ice
 * @param {Object} messageData - { text, from, communityId, messageId }
 * @returns {Promise<Object>} - Agent response with action
 */
async function invokeBroAgent(messageData) {
  try {
    const { text, from, communityId } = messageData;
    
    // Initialize Gemini with Steward persona
    const broModel = genAI.getGenerativeModel({
      model: 'gemini-1.5-flash',
      systemInstruction: BRO_SYSTEM_INSTRUCTION,
      generationConfig: {
        temperature: 0.7,
        topP: 0.9,
        maxOutputTokens: 512
      }
    });
    
    // Prepare context-aware prompt
    const prompt = `Analyze this WhatsApp message and determine if you should respond:

MESSAGE: "${text}"
FROM: ${from}
COMMUNITY: ${communityId}

Check for:
1. Event details (date, time, location)
2. Need for thread summary (if this is part of a long conversation)
3. Opportunity to engage the group with a fun question

Respond with JSON only (no markdown code blocks).`;
    
    // Call Gemini
    const result = await broModel.generateContent(prompt);
    const response = await result.response;
    const responseText = response.text();
    
    // Parse JSON response
    const cleanedResponse = responseText.replace(/```json\s*|\s*```/g, '').trim();
    const agentResponse = JSON.parse(cleanedResponse);
    
    // Save agent response to Firestore
    await admin.firestore().collection('agent_responses').add({
      agent: 'BRO',
      communityId,
      messageFrom: from,
      action: agentResponse.action,
      content: agentResponse.content,
      eventData: agentResponse.event_data || null,
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
    
    // If Steward detected an event, create event card
    if (agentResponse.action === 'create_event' && agentResponse.event_data) {
      await createEventCard(communityId, agentResponse.event_data, from);
    }
    
    console.log(`🤙 Steward responded: ${agentResponse.action}`);
    return agentResponse;
    
  } catch (error) {
    console.error('❌ Steward Agent error:', error);
    return {
      agent: 'BRO',
      action: 'silent',
      content: null,
      error: error.message
    };
  }
}

/**
 * Creates an event card in Firestore for front-end display
 */
async function createEventCard(communityId, eventData, detectedBy) {
  try {
    await admin.firestore().collection('events').add({
      communityId,
      title: eventData.title,
      date: eventData.date,
      time: eventData.time,
      location: eventData.location || null,
      detectedBy: detectedBy,
      detectedAt: admin.firestore.FieldValue.serverTimestamp(),
      source: 'BRO_AGENT',
      status: 'pending_confirmation' // Admin can confirm/edit
    });
    console.log(`📅 Event card created: ${eventData.title}`);
  } catch (error) {
    console.error('❌ Failed to create event card:', error);
  }
}

// ==========================================================
// HARMONY AGENT: Private / Pastoral Layer
// ==========================================================

/**
 * Harmony Agent: Health checks, nudges, risk detection
 * @param {Object} queryData - { type, communityId, memberId, context }
 * @returns {Promise<Object>} - Agent response with health score/nudge
 */
async function invokeHarmonyAgent(queryData) {
  try {
    const { type, communityId, memberId, context } = queryData;
    
    // Initialize Gemini with Harmony persona
    const harmonyModel = genAI.getGenerativeModel({
      model: 'gemini-1.5-flash',
      systemInstruction: HARMONY_SYSTEM_INSTRUCTION,
      generationConfig: {
        temperature: 0.3, // More consistent, less creative
        topP: 0.8,
        maxOutputTokens: 256
      }
    });
    
    // Build prompt based on query type
    let prompt = '';
    
    if (type === 'inactivity_nudge') {
      prompt = `A community member has been inactive for ${context.inactiveDays} days.

MEMBER NAME: ${context.memberName}
LAST ACTIVE: ${context.lastActiveDate}
COMMUNITY: ${communityId}

Draft a warm, non-intrusive private message to check in with them. Keep it brief (2-3 sentences). Do NOT pressure them to reply.

Respond with JSON only (no markdown code blocks).`;
    } else if (type === 'health_check') {
      prompt = `Calculate a health score (0-100) for this community based on recent activity:

ACTIVE MEMBERS: ${context.activeMembers}
TOTAL MEMBERS: ${context.totalMembers}
MESSAGES THIS WEEK: ${context.messagesThisWeek}
AVERAGE RESPONSE TIME: ${context.avgResponseHours} hours

Provide a health score and brief assessment.

Respond with JSON only (no markdown code blocks).`;
    } else if (type === 'risk_detection') {
      prompt = `Analyze this message for signs of distress, conflict, or crisis:

MESSAGE: "${context.messageText}"
FROM: ${context.memberName}

If this is a crisis (self-harm, depression, suicide mention), set risk_level to URGENT_RISK and include South African crisis resources in your response.

Respond with JSON only (no markdown code blocks).`;
    }
    
    // Call Gemini
    const result = await harmonyModel.generateContent(prompt);
    const response = await result.response;
    const responseText = response.text();
    
    // Parse JSON response
    const cleanedResponse = responseText.replace(/```json\s*|\s*```/g, '').trim();
    const agentResponse = JSON.parse(cleanedResponse);
    
    // CRITICAL: If URGENT_RISK detected, inject crisis resources
    if (agentResponse.risk_level === 'URGENT_RISK') {
      agentResponse.content = `I'm concerned about your wellbeing. Please reach out to someone who can help:

${CRISIS_RESOURCES.sadag}
${CRISIS_RESOURCES.lifeline}
${CRISIS_RESOURCES.suicide}

You are not alone. Help is available 24/7.`;
      
      // Alert admin immediately
      await admin.firestore().collection('admin_alerts').add({
        type: 'URGENT_RISK',
        agent: 'HARMONY',
        communityId,
        memberId,
        message: context.messageText || 'See agent response',
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        status: 'unread'
      });
    }
    
    // Save agent response to Firestore
    await admin.firestore().collection('agent_responses').add({
      agent: 'HARMONY',
      communityId,
      memberId: memberId || null,
      action: agentResponse.action,
      content: agentResponse.content,
      riskLevel: agentResponse.risk_level,
      healthScore: agentResponse.health_score || null,
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
    
    console.log(`💙 Harmony responded: ${agentResponse.action} (Risk: ${agentResponse.risk_level})`);
    return agentResponse;
    
  } catch (error) {
    console.error('❌ Harmony Agent error:', error);
    return {
      agent: 'HARMONY',
      action: 'silent',
      content: null,
      risk_level: 'NONE',
      error: error.message
    };
  }
}

// ==========================================================
// MAIN ROUTER: Entry Point
// ==========================================================

/**
 * Main entry point: Routes message to appropriate agent
 * @param {Object} messageData - { text, from, communityId, messageId, isGroup, isPrivateDM }
 * @returns {Promise<Object>} - Agent response
 */
export async function analyzeMessageForEvents(messageData) {
  try {
    // Classify context
    const messageContext = {
      isGroup: messageData.isGroup !== false, // Default to group
      isPrivateDM: messageData.isPrivateDM === true,
      isHealthCheckTrigger: messageData.type === 'health_check_trigger',
      isAdminQuery: messageData.type === 'admin_query'
    };
    
    const agent = classifyContext(messageContext);
    
    // Route to appropriate agent
    if (agent === 'BRO') {
      return await invokeBroAgent(messageData);
    } else if (agent === 'HARMONY') {
      return await invokeHarmonyAgent(messageData);
    } else {
      console.log('🔇 No agent triggered (silent)');
      return { agent: 'NONE', action: 'silent', content: null };
    }
    
  } catch (error) {
    console.error('❌ Router error:', error);
    throw error;
  }
}

/**
 * Scheduled function: Health checks (run nightly via Cloud Scheduler)
 * Checks for inactive members and triggers Harmony nudges
 */
export async function runScheduledHealthChecks() {
  try {
    console.log('🏥 Running scheduled health checks...');
    
    const db = admin.firestore();
    const communitiesSnapshot = await db.collection('communities').get();
    
    for (const communityDoc of communitiesSnapshot.docs) {
      const communityId = communityDoc.id;
      const communityData = communityDoc.data();
      
      // Get all members
      const members = communityData.members || [];
      
      // Check last activity for each member
      for (const memberId of members) {
        const messagesSnapshot = await db.collection('whatsapp_messages')
          .where('communityId', '==', communityId)
          .where('from', '==', memberId)
          .orderBy('timestamp', 'desc')
          .limit(1)
          .get();
        
        if (messagesSnapshot.empty) {
          console.log(`📭 ${memberId} has never posted in ${communityId}`);
          continue;
        }
        
        const lastMessage = messagesSnapshot.docs[0].data();
        const lastActiveDate = lastMessage.timestamp.toDate();
        const inactiveDays = Math.floor((Date.now() - lastActiveDate.getTime()) / (1000 * 60 * 60 * 24));
        
        // If inactive for 14+ days, trigger Harmony nudge
        if (inactiveDays >= 14) {
          console.log(`🔔 Triggering Harmony nudge for ${memberId} (${inactiveDays} days inactive)`);
          
          await invokeHarmonyAgent({
            type: 'inactivity_nudge',
            communityId,
            memberId,
            context: {
              memberName: memberId, // TODO: Fetch actual name from users collection
              lastActiveDate: lastActiveDate.toISOString().split('T')[0],
              inactiveDays
            }
          });
        }
      }
    }
    
    console.log('✅ Scheduled health checks complete');
    
  } catch (error) {
    console.error('❌ Scheduled health checks failed:', error);
  }
}

/**
 * Helper: Get community ID from phone number
 * Maps WhatsApp phone number to Hlomo community
 */
export async function getCommunityIdFromPhone(phoneNumber) {
  try {
    const db = admin.firestore();
    const snapshot = await db.collection('communities')
      .where('whatsappGroupPhone', '==', phoneNumber)
      .limit(1)
      .get();
    
    if (snapshot.empty) {
      console.warn(`⚠️ No community found for phone ${phoneNumber}`);
      return null;
    }
    
    return snapshot.docs[0].id;
    
  } catch (error) {
    console.error('❌ Error fetching community ID:', error);
    return null;
  }
}

// ==========================================================
// EXPORTS
// ==========================================================

export default {
  analyzeMessageForEvents,
  runScheduledHealthChecks,
  getCommunityIdFromPhone,
  invokeBroAgent,
  invokeHarmonyAgent
};
