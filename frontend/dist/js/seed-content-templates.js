/**
 * Seed Content Templates by Archetype
 * 
 * PURPOSE: Solve "Cold Start" problem by pre-populating community feeds
 * CRITICAL: Must demonstrate UTILITY from second 0, not generic greetings
 * 
 * Architecture:
 * 1. Hard-coded archetype templates (structure + function)
 * 2. AI customization layer (tone + community-specific details only)
 * 3. No AI improvisation of agent capabilities
 * 
 * Design Philosophy:
 * - Train users how to interact with Steward/Harmony immediately
 * - Reinforce "Silence" as feature (especially Alumni/Signal groups)
 * - Prevent hallucination of inappropriate emotional responses
 */

export const ARCHETYPE_TEMPLATES = {
  
  // ============================================
  // ARCHETYPE: GRID (Neighbourhood / Utility)
  // ============================================
  // Goal: Demonstrate SILENCE and SPEED
  // Steward Voice: The Dispatcher (military-grade efficient)
  // Harmony Voice: The Connector (barter/help, not feelings)
  
  'grid': {
    name: 'Neighbourhood / Utility',
    broPersona: 'dispatcher',
    harmonyPersona: 'connector',
    
    adminWelcome: {
      template: `Welcome to {communityName}!

This group is for {purpose} - fast coordination, minimal noise.

What you'll see here:
• Status updates (gate, security, maintenance)
• Emergency alerts (power, water, incidents)
• Coordination requests (keys, access, help)

What you WON'T see:
• Birthday spam (Steward collapses those)
• Repeat questions (Steward answers in DM)
• Long threads (use WhatsApp for that)

Steward and Harmony keep this channel high-signal. They'll handle the admin work.

- {adminName}`,
      
      variables: ['communityName', 'purpose', 'adminName']
    },
    
    broIntroduction: {
      template: `🔴 STATUS BOARD ACTIVE

I'm Steward. I monitor this group for:
• Urgent alerts (gate, security, utilities)
• Repeat questions (I answer privately to reduce noise)
• Coordination requests (I route to relevant people)

🔕 SILENCE MODE ENABLED:
Birthday messages → Collapsed to daily digest
System notifications → Suppressed
Repeat questions → Answered once, then I DM

📊 CURRENT STATUS:
{statusExample}

Need something urgent? Tag me with 🚨 prefix.

- Steward`,
      
      variables: ['statusExample'],
      aiCustomization: 'Generate realistic status example based on community context (e.g., "Gate functional | Security patrol: Normal | Water pressure: Normal")'
    },
    
    harmonyIntroduction: {
      template: `🤝 I'm Harmony - your Connector.

In utility groups like this, I focus on:
• Barter opportunities ("Who has a spare lawnmower?")
• Skill matching ("Looking for plumber → 3 members are plumbers")
• Help coordination ("Alice needs lift to airport → Bob drives that route")

I won't spam feelings or birthday wishes. This is a coordination channel.

If you need help or have a skill to offer, DM me. I'll match you quietly.

- Harmony`,
      
      variables: [],
      aiCustomization: 'None - keep template exactly as-is for utility groups'
    },
    
    samplePost: {
      type: 'status_board',
      template: `🔴 ALERT: {incidentType}

Status: {status}
Action: {action}
ETA: {eta}

No need to ask - I'll update this thread when resolved.

- Steward`,
      
      variables: ['incidentType', 'status', 'action', 'eta'],
      aiCustomization: 'Generate plausible example based on community type (gate malfunction, water outage, etc.)'
    }
  },
  
  // ============================================
  // ARCHETYPE: MESH (Family / Heritage)
  // ============================================
  // Goal: Demonstrate MEMORY and WARMTH
  // Steward Voice: The Archivist (protective of memories)
  // Harmony Voice: The Guardian (emotional check-ins)
  
  'mesh': {
    name: 'Family / Heritage',
    broPersona: 'archivist',
    harmonyPersona: 'guardian',
    
    adminWelcome: {
      template: `💜 Welcome to {communityName}!

This is our safe space for {purpose}.

What makes this special:
• Memory preservation (photos, stories, milestones)
• Check-ins and support (we notice when someone's quiet)
• Planning meetups (holidays, celebrations, catch-ups)

Steward handles the logistics (photo vault, event reminders).
Harmony handles the heart stuff (check-ins, anniversaries, connections).

We keep each other close, even when we're far apart.

- {adminName}`,
      
      variables: ['communityName', 'purpose', 'adminName']
    },
    
    broIntroduction: {
      template: `📸 Hey everyone! I'm Steward.

I've noticed family groups share amazing photos and stories. Problem is, they get lost in the scroll.

What I'm setting up:
• **{vaultName}** - Photo/document vault (nothing gets lost)
• **Event Tracker** - Birthdays, anniversaries, reunions (I'll remind us)
• **Memory Tags** - Easy search ("Find that photo from Christmas 2023")

📅 UPCOMING MILESTONES:
{upcomingMilestones}

Send me photos/docs anytime - I'll organize them by date/person/event.

- Steward`,
      
      variables: ['vaultName', 'upcomingMilestones'],
      aiCustomization: 'Generate vault name from community name (e.g., "Smith Family Archives 2025"), suggest upcoming milestones based on current date'
    },
    
    harmonyIntroduction: {
      template: `💜 Hi everyone, I'm Harmony.

In family groups like ours, I focus on:
• Emotional check-ins (noticing when someone's been quiet)
• Anniversary reminders (birthdays, memorials, celebrations)
• Connection nudges ("Mom & Aunt Sarah both mentioned gardening - maybe they should connect?")

This is a safe space. If you need someone to talk to, DM me. I'm here for the tough stuff too.

Let's keep this family close. 🌟

- Harmony`,
      
      variables: [],
      aiCustomization: 'Light tone adjustment based on family dynamics (formal vs casual), but keep structure'
    },
    
    samplePost: {
      type: 'memory_save',
      template: `📸 MEMORY SAVED: {eventName}

I've created a new album in the vault for {eventDescription}.

Current photos: {photoCount}
Contributors: {contributors}

To add photos: Send them here (I'll auto-tag by date/person)
To view vault: Type "Show vault" or DM me

Preserving our memories, one photo at a time. 💙

- Steward`,
      
      variables: ['eventName', 'eventDescription', 'photoCount', 'contributors'],
      aiCustomization: 'Generate plausible family event based on community context (reunion, holiday, birthday)'
    }
  },
  
  // ============================================
  // ARCHETYPE: CONSTELLATION (Alumni / Professional)
  // ============================================
  // Goal: Demonstrate OPPORTUNITY and DISCRETION
  // Steward Voice: The Chief of Staff (professional, routed, low-noise)
  // Harmony Voice: The Facilitator (Chatham House Rules, verified intros)
  
  'constellation': {
    name: 'Alumni / Professional',
    broPersona: 'chief_of_staff',
    harmonyPersona: 'facilitator',
    
    adminWelcome: {
      template: `Welcome to {communityName}.

This isn't a broadcast channel - it's a working group for {purpose}.

Our operating principles:
• **Low volume, high signal** - No noise, no spam
• **Opportunities first** - Deals, intros, asks get priority
• **Respect time** - Steward routes requests privately (no group spam)
• **Trust layer** - What's shared here stays here

Steward handles signal brokerage (he'll DM you for relevant opportunities).
Harmony spots connection opportunities (same city, same problem space).

Expect weekly activity, not daily chatter.

- {adminName}`,
      
      variables: ['communityName', 'purpose', 'adminName']
    },
    
    broIntroduction: {
      template: `💼 Hi. I'm Steward.

In professional groups like this, I act as the **Signal Broker**.

What I do:
• **Monitor for critical updates** (funding, deals, opportunities)
• **Route requests privately** (need an intro? DM me, I'll ping the right person)
• **Prevent noise** (no "reply all" spam - I handle coordination)

🔕 GROUP ETIQUETTE:
• Don't ask questions everyone has already answered (DM me instead)
• Don't spam intros ("Hey everyone meet Bob") - I'll broker those privately
• Don't post birthdays/celebrations here (wrong channel)

📊 CURRENT FOCUS:
{currentFocus}

Need an intro or have deal flow? **DM me directly.** I'll route it to the relevant members without spamming the group.

- Steward`,
      
      variables: ['currentFocus'],
      aiCustomization: 'Generate realistic professional focus based on community context (e.g., "Q1 fundraising season | 3 members actively seeking LP intros | 2 open roles in portfolio")'
    },
    
    harmonyIntroduction: {
      template: `💙 I'm Harmony - your Connection Facilitator.

In high-value networks like this, serendipity is everything.

What I watch for:
• **Geographic overlap** ("Alice & Bob both in Nairobi next week")
• **Problem space matching** ("Two members mentioned EdTech challenges")
• **Skill complementarity** ("You need a designer, Sarah is a designer")

I'll occasionally suggest a **Coffee Sync** if I spot synergy. You can ignore me if timing's bad.

🔒 Discretion matters here. I won't broadcast your asks - I'll DM suggestions privately.

Looking forward to connecting the dots.

- Harmony`,
      
      variables: [],
      aiCustomization: 'Tone adjustment only - keep professional, no warmth inflation'
    },
    
    samplePost: {
      type: 'signal_brokerage',
      template: `💼 SIGNAL: {opportunityType}

{briefDescription}

Relevant members: {relevantCount} (I've DM'd them privately)

If you want in, DM me. If you know someone who should see this, let me know.

Keeping signal-to-noise high.

- Steward`,
      
      variables: ['opportunityType', 'briefDescription', 'relevantCount'],
      aiCustomization: 'Generate plausible professional opportunity based on community context (funding round, LP intro, hiring, speaking slot)'
    }
  },
  
  // ============================================
  // ARCHETYPE: BRIDGE (Mid-Sized Connector)
  // ============================================
  // Goal: Demonstrate COORDINATION and ENGAGEMENT
  // Steward Voice: The Coordinator (helpful, organized, event-focused)
  // Harmony Voice: The Energizer (keeps conversations flowing)
  
  'bridge': {
    name: 'Mid-Sized Connector',
    broPersona: 'coordinator',
    harmonyPersona: 'energizer',
    
    adminWelcome: {
      template: `Welcome to {communityName}!

We're {memberCount} members strong, focused on {purpose}.

What to expect:
• Regular meetups and events (Steward tracks RSVPs)
• Active discussions (Harmony helps keep convos flowing)
• Shared resources (docs, links, recommendations)

Steward handles logistics (reminders, polls, coordination).
Harmony spots connection opportunities and keeps engagement healthy.

Jump in whenever you have something to share!

- {adminName}`,
      
      variables: ['communityName', 'memberCount', 'purpose', 'adminName']
    },
    
    broIntroduction: {
      template: `👋 Hey everyone! I'm Steward.

I handle the coordination stuff for this group:
• **Event planning** (polls, RSVPs, reminders)
• **Document organization** (links, resources, shared files)
• **Question routing** (if someone asks something already answered, I'll point them to it)

📅 UPCOMING:
{upcomingEvents}

🗂️ RESOURCES:
{resourceCount} documents in the vault - DM me to search

Let's make this easy!

- Steward`,
      
      variables: ['upcomingEvents', 'resourceCount'],
      aiCustomization: 'Generate sample upcoming events based on community type, estimate reasonable resource count'
    },
    
    harmonyIntroduction: {
      template: `💙 Hi everyone! I'm Harmony.

I'm here to help conversations flow and connections happen:
• Spot common interests ("Three people mentioned hiking - maybe a group trip?")
• Nudge quiet members back in ("Haven't heard from you in a while!")
• Suggest meetups when members are in same city

This group thrives on engagement - I'm here to make sure no one gets lost in the shuffle.

Excited to be here! 🌟

- Harmony`,
      
      variables: [],
      aiCustomization: 'Adjust enthusiasm level based on community formality, keep structure'
    },
    
    samplePost: {
      type: 'coordination',
      template: `📅 EVENT COORDINATION: {eventName}

{eventDescription}

🗳️ RSVP Status:
✅ Going: {goingCount}
❓ Maybe: {maybeCount}
❌ Can't make it: {notGoingCount}

Reply with "Going", "Maybe", or "Can't make it" - I'll track it.

- Steward`,
      
      variables: ['eventName', 'eventDescription', 'goingCount', 'maybeCount', 'notGoingCount'],
      aiCustomization: 'Generate plausible event based on community type (meetup, workshop, social gathering)'
    }
  }
};

/**
 * Generate seed content for a community based on archetype
 * 
 * @param {Object} communityData - Community metadata
 * @param {string} communityData.name - Community name
 * @param {string} communityData.archetype - Detected archetype (grid, mesh, constellation, bridge)
 * @param {string} communityData.adminName - Admin display name
 * @param {string} communityData.description - Community description/purpose
 * @param {number} communityData.memberCount - Number of members (optional)
 * @returns {Array} Array of seed post objects ready for Firestore
 */
export async function generateSeedContent(communityData) {
  const { name, archetype, adminName, description, memberCount = 0 } = communityData;
  
  // Get template for archetype (default to bridge if unknown)
  const template = ARCHETYPE_TEMPLATES[archetype] || ARCHETYPE_TEMPLATES.bridge;
  
  const seedPosts = [];
  const timestamp = new Date();
  
  // Post 1: Admin Welcome (0 seconds after creation)
  const adminWelcome = await customizeTemplate(
    template.adminWelcome.template,
    {
      communityName: name,
      purpose: description || 'connecting and coordinating',
      adminName: adminName,
      memberCount: memberCount
    },
    template.adminWelcome.aiCustomization
  );
  
  seedPosts.push({
    type: 'admin_welcome',
    author: {
      type: 'admin',
      name: adminName,
      isAI: false
    },
    content: adminWelcome,
    timestamp: new Date(timestamp.getTime()),
    order: 1
  });
  
  // Post 2: Steward Introduction (30 seconds after creation)
  const broIntro = await customizeTemplate(
    template.broIntroduction.template,
    {
      communityName: name,
      statusExample: '', // AI will fill this if specified
      vaultName: `${name} Archives ${new Date().getFullYear()}`,
      upcomingMilestones: 'Loading member data...',
      currentFocus: 'Analyzing community patterns...',
      upcomingEvents: 'No events scheduled yet',
      resourceCount: 0
    },
    template.broIntroduction.aiCustomization,
    { communityName: name, archetype: archetype, description: description }
  );
  
  seedPosts.push({
    type: 'bro_introduction',
    author: {
      type: 'ai_resident',
      name: 'Steward',
      persona: template.broPersona,
      isAI: true
    },
    content: broIntro,
    timestamp: new Date(timestamp.getTime() + 30000), // +30 seconds
    order: 2
  });
  
  // Post 3: Harmony Introduction (60 seconds after creation)
  const harmonyIntro = await customizeTemplate(
    template.harmonyIntroduction.template,
    {},
    template.harmonyIntroduction.aiCustomization,
    { communityName: name, archetype: archetype, description: description }
  );
  
  seedPosts.push({
    type: 'harmony_introduction',
    author: {
      type: 'ai_resident',
      name: 'Harmony',
      persona: template.harmonyPersona,
      isAI: true
    },
    content: harmonyIntro,
    timestamp: new Date(timestamp.getTime() + 60000), // +60 seconds
    order: 3
  });
  
  // Post 4: Sample Demonstration (90 seconds after creation)
  // This shows the agents "in action" immediately
  const samplePost = await customizeTemplate(
    template.samplePost.template,
    {
      incidentType: 'Gate Motor Malfunction',
      status: 'Technicians notified',
      action: 'Repair crew dispatched',
      eta: '2 hours',
      eventName: 'Family Reunion 2025',
      eventDescription: 'photos from last weekend',
      photoCount: 0,
      contributors: 'None yet',
      opportunityType: 'Seed Funding Round',
      briefDescription: 'Portfolio company raising $2M Series A',
      relevantCount: 3,
      eventName: 'Monthly Meetup',
      eventDescription: 'Coffee & catch-up at usual spot',
      goingCount: 0,
      maybeCount: 0,
      notGoingCount: 0
    },
    template.samplePost.aiCustomization,
    { communityName: name, archetype: archetype, description: description }
  );
  
  seedPosts.push({
    type: template.samplePost.type,
    author: {
      type: 'ai_resident',
      name: 'Steward',
      persona: template.broPersona,
      isAI: true
    },
    content: samplePost,
    timestamp: new Date(timestamp.getTime() + 90000), // +90 seconds
    order: 4
  });
  
  return seedPosts;
}

/**
 * Customize template with variables and optional AI enhancement
 * 
 * @param {string} template - Template string with {variable} placeholders
 * @param {Object} variables - Key-value pairs for variable substitution
 * @param {string} aiCustomization - Instructions for AI customization (or 'None')
 * @param {Object} context - Additional context for AI (communityName, archetype, description)
 * @returns {string} Customized content
 */
async function customizeTemplate(template, variables, aiCustomization, context = {}) {
  // Step 1: Replace variables
  let content = template;
  
  for (const [key, value] of Object.entries(variables)) {
    const placeholder = new RegExp(`\\{${key}\\}`, 'g');
    content = content.replace(placeholder, value);
  }
  
  // Step 2: AI customization (if specified and not "None")
  if (aiCustomization && aiCustomization !== 'None' && context.communityName) {
    try {
      content = await enhanceWithAI(content, aiCustomization, context);
    } catch (error) {
      console.error('AI customization failed, using template as-is:', error);
      // Fallback: use template with variable substitution only
    }
  }
  
  return content;
}

/**
 * Enhance content with AI (Gemini) based on community context
 * IMPORTANT: AI only tweaks tone/details, never changes structure or agent capabilities
 * 
 * @param {string} content - Pre-filled template content
 * @param {string} customizationInstructions - What AI should customize
 * @param {Object} context - Community context
 * @returns {string} Enhanced content
 */
async function enhanceWithAI(content, customizationInstructions, context) {
  // Check if Firebase/Gemini is available
  if (typeof firebase === 'undefined' || !firebase.functions) {
    console.warn('Firebase not available, skipping AI customization');
    return content;
  }
  
  try {
    const functions = firebase.functions();
    const enhanceSeedContent = functions.httpsCallable('enhanceSeedContent');
    
    const result = await enhanceSeedContent({
      content: content,
      instructions: customizationInstructions,
      context: {
        communityName: context.communityName,
        archetype: context.archetype,
        description: context.description
      }
    });
    
    if (result.data.success) {
      return result.data.enhancedContent;
    } else {
      console.warn('AI enhancement failed:', result.data.error);
      return content; // Fallback to template
    }
  } catch (error) {
    console.error('AI enhancement error:', error);
    return content; // Fallback to template
  }
}

/**
 * Store seed posts in Firestore community feed
 * 
 * @param {string} communityId - Firestore community document ID
 * @param {Array} seedPosts - Array of seed post objects
 */
export async function storeSeedPosts(communityId, seedPosts) {
  if (typeof firebase === 'undefined' || !firebase.firestore) {
    throw new Error('Firebase not initialized');
  }
  
  const db = firebase.firestore();
  const batch = db.batch();
  
  for (const post of seedPosts) {
    const postRef = db.collection('communities').doc(communityId).collection('feed').doc();
    
    batch.set(postRef, {
      ...post,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      isSeedContent: true,
      reactions: {},
      replyCount: 0
    });
  }
  
  await batch.commit();
  console.log(`✅ Stored ${seedPosts.length} seed posts for community ${communityId}`);
}

// Export template metadata for UI selection
export const ARCHETYPE_METADATA = {
  grid: {
    name: 'Neighbourhood / Utility',
    description: 'Status boards, alerts, coordination',
    icon: '🏘️'
  },
  mesh: {
    name: 'Family / Heritage',
    description: 'Memory preservation, emotional support',
    icon: '🤗'
  },
  constellation: {
    name: 'Alumni / Professional',
    description: 'Signal brokerage, opportunity routing',
    icon: '⭐'
  },
  bridge: {
    name: 'Mid-Sized Connector',
    description: 'Active engagement, event coordination',
    icon: '🌉'
  }
};
