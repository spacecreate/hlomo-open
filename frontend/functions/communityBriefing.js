const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Generate community setup from chat briefing conversation
 */
exports.generateCommunityBriefing = onCall(
  async (request) => {
    const { communityId, conversationHistory } = request.data;
    const uid = request.auth?.uid;

    if (!uid) {
      throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    if (!communityId || !conversationHistory) {
      throw new HttpsError('invalid-argument', 'Community ID and conversation history required');
    }

    try {
      // Verify user is the creator of this community
      const communityRef = admin.firestore().collection('communities').doc(communityId);
      const communityDoc = await communityRef.get();

      if (!communityDoc.exists) {
        throw new HttpsError('not-found', 'Community not found');
      }

      const communityData = communityDoc.data();
      if (communityData.createdBy !== uid) {
        throw new HttpsError('permission-denied', 'Only community creator can run briefing');
      }

      // Initialize Gemini
      const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);
      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });

      // Build conversation transcript for Gemini
      const transcript = conversationHistory
        .map(msg => `${msg.role === 'assistant' ? 'AI' : 'User'}: ${msg.content}`)
        .join('\n\n');

      // Prompt for generating community setup
      const prompt = `You are a community setup assistant. Based on this conversation with a community admin, generate a complete community setup.

CONVERSATION TRANSCRIPT:
${transcript}

GENERATE THE FOLLOWING (as valid JSON):
{
  "charter": {
    "tagline": "A one-sentence description (max 100 chars)",
    "description": "A welcoming 2-3 paragraph description of the community",
    "values": ["3-5 core values as short phrases"],
    "guidelines": ["3-5 community guidelines"]
  },
  "events": [
    {
      "title": "Event name",
      "description": "What happens at this event",
      "when": "Frequency (e.g., 'First Saturday monthly', 'Every Tuesday 7pm')",
      "where": "Location or 'Online' or 'TBD'",
      "isRecurring": true/false
    }
    // Generate 3-5 relevant events based on their activities and frequency
  ],
  "seedContent": [
    {
      "type": "message",
      "title": "Welcome message title",
      "content": "A warm welcome message to post when members join"
    },
    {
      "type": "template",
      "title": "Useful template title",
      "content": "Template content (e.g., RSVP format, agenda template)"
    }
    // Generate 2-3 seed content items
  ],
  "nudgePreferences": {
    "unansweredQuestionsHours": 4, // How long before nudging about unanswered questions
    "silentMembersDays": 7, // How long before nudging about silent members
    "rsvpReminderHours": 24, // Hours before event to send RSVP reminder
    "enableNudges": true/false // Based on their vibe (false if very casual)
  },
  "residentInvites": {
    "bro": true/false, // Based on their answer about Residents
    "harmony": true/false
  }
}

IMPORTANT:
- Make it personal based on their answers (use their language, vibe, activities)
- Events should be realistic and match their frequency
- Description should feel warm and authentic, not corporate
- Guidelines should be practical, not preachy
- If they mentioned specific activities, reference them
- Match the tone to their "vibe" answer (casual/organized/deep/action)

Return ONLY the JSON, no other text.`;

      console.log('Sending prompt to Gemini...');
      const result = await model.generateContent(prompt);
      const responseText = result.response.text();
      
      console.log('Gemini response:', responseText);

      // Parse JSON response (strip markdown code blocks if present)
      let setupData;
      try {
        const jsonMatch = responseText.match(/```json\n?([\s\S]*?)\n?```/) || 
                         responseText.match(/```\n?([\s\S]*?)\n?```/);
        const jsonText = jsonMatch ? jsonMatch[1] : responseText;
        setupData = JSON.parse(jsonText);
      } catch (parseError) {
        console.error('Failed to parse Gemini response:', responseText);
        throw new HttpsError('internal', 'Failed to parse AI response');
      }

      // Update community with charter
      await communityRef.update({
        description: setupData.charter.description,
        tagline: setupData.charter.tagline || '',
        values: setupData.charter.values || [],
        guidelines: setupData.charter.guidelines || [],
        briefingCompleted: true,
        briefingCompletedAt: admin.firestore.FieldValue.serverTimestamp(),
        briefingConversation: conversationHistory,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // Create events
      const eventsPromises = setupData.events.map(async (event) => {
        return admin.firestore().collection('events').add({
          communityId,
          title: event.title,
          description: event.description,
          when: event.when,
          where: event.where || 'TBD',
          isRecurring: event.isRecurring || false,
          createdBy: uid,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          rsvps: {},
          status: 'upcoming'
        });
      });

      await Promise.all(eventsPromises);

      // Add seed content to vault
      const vaultPromises = setupData.seedContent.map(async (content) => {
        return admin.firestore().collection('vault').add({
          communityId,
          type: content.type,
          title: content.title,
          content: content.content,
          uploadedBy: uid,
          uploadedByName: communityData.creatorName || 'Community Admin',
          uploadedAt: admin.firestore.FieldValue.serverTimestamp(),
          isTemplate: content.type === 'template'
        });
      });

      await Promise.all(vaultPromises);

      // Update nudge preferences
      if (setupData.nudgePreferences) {
        await communityRef.update({
          nudgePreferences: setupData.nudgePreferences
        });
      }

      // Auto-invite Residents if requested
      if (setupData.residentInvites) {
        const residentsUpdate = {};
        
        if (setupData.residentInvites.bro) {
          residentsUpdate['residents.bro'] = {
            invited: true,
            invitedAt: admin.firestore.FieldValue.serverTimestamp(),
            invitedBy: uid,
            active: false
          };
        }
        
        if (setupData.residentInvites.harmony) {
          residentsUpdate['residents.harmony'] = {
            invited: true,
            invitedAt: admin.firestore.FieldValue.serverTimestamp(),
            invitedBy: uid,
            active: false
          };
        }

        if (Object.keys(residentsUpdate).length > 0) {
          await communityRef.update(residentsUpdate);
        }
      }

      console.log('✓ Community setup completed for:', communityId);

      return {
        success: true,
        charter: setupData.charter,
        eventsCreated: setupData.events.length,
        seedContentCreated: setupData.seedContent.length,
        residentsInvited: setupData.residentInvites
      };

    } catch (error) {
      console.error('Error generating community briefing:', error);
      
      if (error instanceof HttpsError) {
        throw error;
      }
      
      throw new HttpsError('internal', 'Failed to generate community setup');
    }
  }
);
