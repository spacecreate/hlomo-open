/**
 * Discord Bot Handler
 * 
 * PURPOSE: Handle Discord server events and bot lifecycle
 * 
 * CRITICAL FLOWS:
 * 1. Bot added to server → Post "Waiting Room" message → Trigger briefing DM
 * 2. Admin DM responses → AI Tagging Engine analyzes server DNA
 * 3. Charter approval → Post to server and activate bot with seed content
 * 4. Message monitoring → Event detection, @mentions, crisis alerts
 * 
 * ARCHITECTURE:
 * - Discord.js client with WebSocket connection
 * - Mirrors WhatsApp webhook architecture
 * - Same AI Tagging Engine (SIGNAL/HERITAGE/UTILITY/BAZAAR)
 * - Same briefing state machine
 * - Firestore for conversation state and community data
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const { Client, GatewayIntentBits, Events, EmbedBuilder, PermissionFlagsBits, REST, Routes } = require('discord.js');
const { GoogleGenerativeAI } = require('@google/generative-ai');

// Initialize Firebase Admin (if not already initialized)
if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

// Discord Bot Configuration (use environment variables)
const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID;

// Gemini AI Configuration (same as WhatsApp)
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });

// Initialize Discord Client
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,              // Server events
    GatewayIntentBits.GuildMessages,       // Read messages
    GatewayIntentBits.MessageContent,      // Access message text
    GatewayIntentBits.GuildMembers,        // Member join/leave
    GatewayIntentBits.DirectMessages       // DM briefing conversations
  ]
});

// ============================================
// DISCORD BOT STARTUP
// ============================================

exports.startDiscordBot = functions.https.onRequest(async (req, res) => {
  try {
    if (client.isReady()) {
      res.status(200).send('Discord bot already running');
      return;
    }

    await client.login(DISCORD_BOT_TOKEN);
    
    res.status(200).send('Discord bot started successfully');
  } catch (error) {
    console.error('❌ Discord bot startup error:', error);
    res.status(500).send(`Error: ${error.message}`);
  }
});

// ============================================
// BOT LIFECYCLE EVENTS
// ============================================

/**
 * Bot added to Discord server
 */
client.on(Events.GuildCreate, async (guild) => {
  try {
    console.log(`✅ Bot added to server: ${guild.name} (${guild.id})`);
    await handleBotAddedToServer(guild);
  } catch (error) {
    console.error('❌ Error handling bot added to server:', error);
  }
});

/**
 * Bot removed from Discord server
 */
client.on(Events.GuildDelete, async (guild) => {
  try {
    console.log(`❌ Bot removed from server: ${guild.name} (${guild.id})`);
    await handleBotRemovedFromServer(guild.id);
  } catch (error) {
    console.error('❌ Error handling bot removed from server:', error);
  }
});

/**
 * Message received in server or DM
 */
client.on(Events.MessageCreate, async (message) => {
  try {
    // Ignore messages from bots (including ourselves)
    if (message.author.bot) return;

    // Route based on message type
    if (message.guild) {
      // Server message
      await handleServerMessage(message);
    } else {
      // Direct message (briefing conversation or general DM)
      await handleDirectMessage(message);
    }
  } catch (error) {
    console.error('❌ Error handling message:', error);
  }
});

/**
 * Bot ready event
 */
client.on(Events.ClientReady, () => {
  console.log(`✅ Discord bot logged in as ${client.user.tag}`);
  
  // Register slash commands
  registerSlashCommands();
});

// ============================================
// BOT ADDED TO SERVER HANDLER
// ============================================

async function handleBotAddedToServer(guild) {
  try {
    // Check if community already exists (re-added scenario)
    const existingCommunity = await db.collection('communities')
      .where('discordServerId', '==', guild.id)
      .limit(1)
      .get();

    if (!existingCommunity.empty) {
      const communityData = existingCommunity.docs[0].data();
      
      // If previously configured, reactivate
      if (communityData.status === 'active') {
        const systemChannel = guild.systemChannel;
        if (systemChannel) {
          await systemChannel.send(
            `👋 **Welcome back!** I'm still configured for this server. Type \`@hlomo help\` if you need anything.`
          );
        }
        return;
      }
    }

    // Get server owner
    const owner = await guild.fetchOwner();

    // Create new community document (pending briefing)
    const communityRef = await db.collection('communities').add({
      name: guild.name,
      platform: 'discord',
      discordServerId: guild.id,
      discordServerName: guild.name,
      discordMemberCount: guild.memberCount,
      configuredBy: owner.id,
      configuredByUsername: `${owner.user.username}#${owner.user.discriminator}`,
      status: 'briefing_pending',
      briefingState: 'waiting_for_admin',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      memberIds: []
    });

    console.log(`✅ Created community document: ${communityRef.id}`);

    // Post "Waiting Room" message in system channel
    const systemChannel = guild.systemChannel;
    if (systemChannel) {
      const waitingRoomEmbed = new EmbedBuilder()
        .setColor(0x00D4FF) // hlomo-blue
        .setTitle('👋 Hi! I\'m hlomo\'s Community Assistant')
        .setDescription(
          `**Server admin:** Please check your DMs - I need a quick **3-question briefing** to set me up properly.\n\n` +
          `This takes about **2 minutes** and helps me understand how you want me to help this server.\n\n` +
          `I'll be quiet here until you complete the briefing. ⏸️`
        )
        .setFooter({ text: 'hlomo • Community Intelligence Platform' })
        .setTimestamp();

      await systemChannel.send({ embeds: [waitingRoomEmbed] });
    }

    // Send briefing DM to server owner
    try {
      await sendBriefingStartDM(owner, guild.name, communityRef.id);
    } catch (dmError) {
      console.error('❌ Could not DM server owner (DMs may be closed):', dmError);
      
      // Fallback: Post in system channel
      if (systemChannel) {
        await systemChannel.send(
          `<@${owner.id}> I tried to DM you for the briefing, but your DMs are closed. ` +
          `Please enable DMs from server members and type \`@hlomo setup\` to start.`
        );
      }
    }

  } catch (error) {
    console.error('❌ Error in handleBotAddedToServer:', error);
  }
}

// ============================================
// BOT REMOVED FROM SERVER HANDLER
// ============================================

async function handleBotRemovedFromServer(guildId) {
  try {
    const communityQuery = await db.collection('communities')
      .where('discordServerId', '==', guildId)
      .limit(1)
      .get();

    if (!communityQuery.empty) {
      const communityDoc = communityQuery.docs[0];
      await communityDoc.ref.update({
        status: 'inactive',
        deactivatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      console.log(`✅ Community marked inactive: ${communityDoc.id}`);
    }
  } catch (error) {
    console.error('❌ Error handling bot removal:', error);
  }
}

// ============================================
// BRIEFING STATE MACHINE (SAME AS WHATSAPP)
// ============================================

async function sendBriefingStartDM(owner, serverName, communityId) {
  const dmChannel = await owner.createDM();

  const embed = new EmbedBuilder()
    .setColor(0x00D4FF)
    .setTitle('🎯 Let\'s Set Up Your hlomo Assistant')
    .setDescription(
      `Thanks for adding me to **${serverName}**!\n\n` +
      `I need to understand your server to help properly. This takes **3 quick questions** (~2 minutes).\n\n` +
      `**Question 1 of 3:**\n` +
      `What do you do in **${serverName}**?\n\n` +
      `*Examples:*\n` +
      `• "Gaming guild for WoW raids and social hangouts"\n` +
      `• "Study group for CS students at MIT"\n` +
      `• "Professional network for AI researchers"\n` +
      `• "Family server for staying connected"`
    )
    .setFooter({ text: 'Reply here with your answer' })
    .setTimestamp();

  await dmChannel.send({ embeds: [embed] });

  // Update community document with briefing state
  await db.collection('communities').doc(communityId).update({
    briefingState: 'q1_purpose',
    briefingStartedAt: admin.firestore.FieldValue.serverTimestamp()
  });
}

async function handleDirectMessage(message) {
  // Check if this is part of an ongoing briefing
  const communityQuery = await db.collection('communities')
    .where('configuredBy', '==', message.author.id)
    .where('status', '==', 'briefing_pending')
    .orderBy('createdAt', 'desc')
    .limit(1)
    .get();

  if (communityQuery.empty) {
    // No active briefing - handle as general DM
    await handleGeneralDM(message);
    return;
  }

  // Active briefing found
  const communityDoc = communityQuery.docs[0];
  const communityData = communityDoc.data();
  const communityId = communityDoc.id;

  // Route based on briefing state
  switch (communityData.briefingState) {
    case 'q1_purpose':
      await handleQ1Purpose(message, communityId, communityData);
      break;

    case 'q2_noise':
      await handleQ2Noise(message, communityId, communityData);
      break;

    case 'q3_vault':
      await handleQ3Vault(message, communityId, communityData);
      break;

    case 'charter_approval':
      await handleCharterApproval(message, communityId, communityData);
      break;

    default:
      await message.reply('Something went wrong with the briefing. Type `restart` to start over.');
  }
}

/**
 * Q1: What do you do in this server? (AI Tagging Engine)
 */
async function handleQ1Purpose(message, communityId, communityData) {
  const purpose = message.content.trim();

  // Call AI Tagging Engine (same as WhatsApp)
  const tags = await analyzeServerDNA(purpose, communityData.name);

  // Store purpose and tags
  await db.collection('communities').doc(communityId).update({
    purpose: purpose,
    dnaAnalysis: tags,
    briefingState: 'q2_noise'
  });

  // Send Q2
  const embed = new EmbedBuilder()
    .setColor(0x00D4FF)
    .setTitle('Question 2 of 3: Noise Handling')
    .setDescription(
      `Got it! **${communityData.name}** is:\n` +
      `> ${purpose}\n\n` +
      `**How should I handle noise?**\n\n` +
      `**A) High intervention** - I'll collapse memes, birthday spam, and off-topic chatter\n` +
      `**B) Low intervention** - I'll only detect events and crisis situations\n\n` +
      `Reply with **A** or **B**`
    )
    .setFooter({ text: '2 of 3 questions' });

  await message.reply({ embeds: [embed] });
}

/**
 * Q2: Noise handling preference
 */
async function handleQ2Noise(message, communityId, communityData) {
  const answer = message.content.trim().toUpperCase();

  let interventionLevel = 'low';
  if (answer.includes('A') || answer.toLowerCase().includes('high')) {
    interventionLevel = 'high';
  }

  await db.collection('communities').doc(communityId).update({
    interventionLevel: interventionLevel,
    briefingState: 'q3_vault'
  });

  // Send Q3
  const embed = new EmbedBuilder()
    .setColor(0x00D4FF)
    .setTitle('Question 3 of 3: File Vault')
    .setDescription(
      `Perfect! I'll use **${interventionLevel} intervention** mode.\n\n` +
      `**Should I save shared files to your hlomo Vault?**\n\n` +
      `The Vault is a searchable archive of all files/links shared in your server. ` +
      `Files are stored securely and never expire (unlike Discord's 8MB limit on free tier).\n\n` +
      `**A) Yes** - Archive everything\n` +
      `**B) No** - Discord storage is fine\n\n` +
      `Reply with **A** or **B**`
    )
    .setFooter({ text: 'Last question!' });

  await message.reply({ embeds: [embed] });
}

/**
 * Q3: Vault preference
 */
async function handleQ3Vault(message, communityId, communityData) {
  const answer = message.content.trim().toUpperCase();

  let vaultEnabled = false;
  if (answer.includes('A') || answer.toLowerCase().includes('yes')) {
    vaultEnabled = true;
  }

  await db.collection('communities').doc(communityId).update({
    vaultEnabled: vaultEnabled,
    briefingState: 'charter_approval'
  });

  // Generate charter preview
  const charter = await generateCharter(communityData, vaultEnabled);

  const embed = new EmbedBuilder()
    .setColor(0x00D4FF)
    .setTitle('📜 Community Charter Preview')
    .setDescription(
      `Here's your community charter based on your answers:\n\n` +
      `${charter}\n\n` +
      `**Reply with:**\n` +
      `• \`APPROVE\` - Post this charter to your server and activate me\n` +
      `• \`EDIT\` - Make changes (I'll ask what to revise)`
    )
    .setFooter({ text: 'This will be posted in your server once approved' });

  await message.reply({ embeds: [embed] });

  // Store charter
  await db.collection('communities').doc(communityId).update({
    charter: charter
  });
}

/**
 * Charter Approval
 */
async function handleCharterApproval(message, communityId, communityData) {
  const response = message.content.trim().toUpperCase();

  if (response === 'APPROVE') {
    // Activate community
    await db.collection('communities').doc(communityId).update({
      status: 'active',
      briefingState: 'completed',
      activatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    // Post charter to server
    const guild = client.guilds.cache.get(communityData.discordServerId);
    if (guild) {
      const systemChannel = guild.systemChannel;
      if (systemChannel) {
        const charterEmbed = new EmbedBuilder()
          .setColor(0x00D4FF)
          .setTitle(`📜 ${communityData.name} Community Charter`)
          .setDescription(communityData.charter)
          .setFooter({ text: 'hlomo • Community Intelligence Platform' })
          .setTimestamp();

        await systemChannel.send({ embeds: [charterEmbed] });
        
        // Post activation message
        await systemChannel.send(
          `✅ **hlomo is now active!**\n\n` +
          `I'll monitor this server for events, help with coordination, and keep things organized.\n\n` +
          `Type \`@hlomo help\` to see what I can do.`
        );
      }
    }

    // Confirm to admin
    const confirmEmbed = new EmbedBuilder()
      .setColor(0x10B981) // green
      .setTitle('✅ Charter Approved!')
      .setDescription(
        `Your community is now **live** on hlomo!\n\n` +
        `I've posted the charter to your server and I'm now monitoring for:\n` +
        `• 📅 Event mentions\n` +
        `• 🚨 Crisis keywords\n` +
        `• 💬 Unanswered questions\n` +
        `• 📁 Shared files${communityData.vaultEnabled ? ' (saved to Vault)' : ''}\n\n` +
        `Visit your dashboard: https://hlomo.com/community.html?id=${communityId}`
      );

    await message.reply({ embeds: [confirmEmbed] });

  } else if (response === 'EDIT') {
    await message.reply(
      `What would you like to change? Please describe your edits and I'll regenerate the charter.`
    );
    // TODO: Implement charter editing flow
  } else {
    await message.reply(
      `Please reply with \`APPROVE\` to activate your community, or \`EDIT\` to make changes.`
    );
  }
}

// ============================================
// SERVER MESSAGE HANDLER
// ============================================

async function handleServerMessage(message) {
  // Get community from Firestore
  const communityQuery = await db.collection('communities')
    .where('discordServerId', '==', message.guild.id)
    .where('status', '==', 'active')
    .limit(1)
    .get();

  if (communityQuery.empty) {
    // Community not configured yet
    return;
  }

  const communityDoc = communityQuery.docs[0];
  const communityData = communityDoc.data();
  const communityId = communityDoc.id;

  // Store message in Firestore (30-day TTL)
  await storeDiscordMessage(message, communityId);

  // Check for @mentions of the bot
  if (message.mentions.has(client.user.id)) {
    await handleBotMention(message, communityData);
    return;
  }

  // Event detection (same logic as WhatsApp)
  await detectEvent(message, communityId, communityData);

  // Crisis detection
  await detectCrisis(message, communityId, communityData);
}

// ============================================
// AI TAGGING ENGINE (SAME AS WHATSAPP)
// ============================================

async function analyzeServerDNA(description, serverName) {
  const prompt = `You are an AI assistant analyzing a Discord server's purpose to categorize it with 4 boolean tags.

Server Name: ${serverName}
Admin Description: "${description}"

Analyze this server and determine if it exhibits these characteristics:

SIGNAL: Is this a professional/networking server? (deal flow, intros, career opportunities, industry networking)
Keywords: professional, networking, investors, founders, deals, opportunities, industry, career, business development

HERITAGE: Is this a family/memory server? (family updates, photos, nostalgia, emotional bonds)
Keywords: family, relatives, memories, photos, nostalgia, childhood, ancestry, traditions, emotional support

UTILITY: Is this a coordination/logistics server? (task management, scheduling, status updates, crisis coordination)
Keywords: coordination, scheduling, tasks, logistics, updates, alerts, management, organization, emergency

BAZAAR: Does this server have commercial/sales activity? (members selling products, entrepreneurship, marketplace)
Keywords: selling, business, entrepreneurs, products, marketplace, sales, shop, vendors, buying, commerce

Respond ONLY with valid JSON:
{
  "SIGNAL": true or false,
  "HERITAGE": true or false,
  "UTILITY": true or false,
  "BAZAAR": true or false,
  "reasoning": "Brief 1-sentence explanation"
}`;

  try {
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    
    // Parse JSON from response
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const tags = JSON.parse(jsonMatch[0]);
      console.log('✅ AI Tagging Result:', tags);
      return tags;
    } else {
      throw new Error('No JSON found in AI response');
    }
  } catch (error) {
    console.error('❌ AI Tagging Error:', error);
    // Default to UTILITY if AI fails
    return {
      SIGNAL: false,
      HERITAGE: false,
      UTILITY: true,
      BAZAAR: false,
      reasoning: 'Default fallback due to AI error'
    };
  }
}

// ============================================
// CHARTER GENERATION
// ============================================

async function generateCharter(communityData, vaultEnabled) {
  const dna = communityData.dnaAnalysis || {};
  const tags = Object.keys(dna).filter(key => dna[key] === true && key !== 'reasoning');

  let charter = `**Server DNA:** ${tags.join(' + ') || 'UTILITY'}\n\n`;
  charter += `**Purpose:** ${communityData.purpose}\n\n`;
  charter += `**How hlomo helps:**\n`;
  
  if (dna.SIGNAL) {
    charter += `• 🔗 **Signal Brokering** - Route intros and deal flow privately (no spam)\n`;
  }
  if (dna.HERITAGE) {
    charter += `• 💙 **Memory Preservation** - Archive photos and family moments\n`;
  }
  if (dna.UTILITY) {
    charter += `• 📋 **Coordination** - Detect events, track tasks, send reminders\n`;
  }
  if (dna.BAZAAR) {
    charter += `• 💰 **Marketplace Management** - Track listings, match buyers/sellers\n`;
  }

  charter += `\n**Noise Management:** ${communityData.interventionLevel === 'high' ? 'High (I\'ll collapse spam/memes)' : 'Low (events and crises only)'}\n`;
  charter += `**Vault:** ${vaultEnabled ? 'Enabled (files archived to hlomo)' : 'Disabled (Discord storage only)'}\n\n`;
  charter += `**What you'll see from me:**\n`;
  charter += `• Event detection and reminders\n`;
  charter += `• Unanswered question tracking\n`;
  charter += `• Crisis intervention (if someone needs help)\n`;
  charter += `• Weekly health metrics\n`;

  return charter;
}

// ============================================
// EVENT DETECTION (TEXT PARSING)
// ============================================

async function detectEvent(message, communityId, communityData) {
  const content = message.content.toLowerCase();

  // Event keywords (gaming-focused)
  const eventPatterns = [
    /\b(raid|game night|tournament|scrim|practice)\b.*\b(tomorrow|tonight|friday|saturday|sunday|monday|tuesday|wednesday|thursday)\b/i,
    /\b(meeting|standup|sync|demo|review)\b.*\b(at \d{1,2}(:\d{2})?\s?(am|pm)?)\b/i,
    /\b(party|hangout|stream|watch party)\b.*\b(\d{1,2}\/\d{1,2})\b/i,
    /\b(study session|exam|deadline|presentation)\b.*\b(tomorrow|next week|this weekend)\b/i
  ];

  for (const pattern of eventPatterns) {
    if (pattern.test(content)) {
      console.log(`📅 Potential event detected in message: ${message.id}`);
      
      // Store in events subcollection
      await db.collection('communities').doc(communityId).collection('events').add({
        title: message.content.substring(0, 100),
        detectedFrom: message.content,
        detectedBy: 'bro',
        detectedAt: admin.firestore.FieldValue.serverTimestamp(),
        discordMessageId: message.id,
        discordChannelId: message.channel.id,
        status: 'detected',
        proposedBy: message.author.id
      });

      // React to message
      await message.react('📅');
      
      // Reply with confirmation
      await message.reply(
        `📅 **Event detected!** I'll track this. Visit your hlomo dashboard to confirm details and send reminders.`
      );
      
      break;
    }
  }
}

// ============================================
// CRISIS DETECTION
// ============================================

async function detectCrisis(message, communityId, communityData) {
  const content = message.content.toLowerCase();

  // Crisis keywords (gaming + general)
  const crisisKeywords = [
    'kill myself', 'suicide', 'want to die', 'end it all',
    'self harm', 'cutting myself', 'overdose',
    'severely depressed', 'can\'t go on', 'no point living'
  ];

  const hasCrisisKeyword = crisisKeywords.some(keyword => content.includes(keyword));

  if (hasCrisisKeyword) {
    console.log(`🚨 CRISIS DETECTED in server ${communityData.name}`);

    // Log crisis event
    await db.collection('communities').doc(communityId).collection('nudges').add({
      type: 'crisis',
      severity: 'critical',
      messageContent: message.content,
      authorId: message.author.id,
      detectedAt: admin.firestore.FieldValue.serverTimestamp(),
      status: 'unresolved'
    });

    // DM the user with crisis resources
    try {
      const dmChannel = await message.author.createDM();
      
      const crisisEmbed = new EmbedBuilder()
        .setColor(0xEF4444) // red
        .setTitle('💙 You\'re Not Alone')
        .setDescription(
          `I noticed your message and wanted to check in. If you're in crisis, please reach out to someone who can help:\n\n` +
          `**US Crisis Hotline:** 988 (call or text)\n` +
          `**International:** https://findahelpline.com\n\n` +
          `Your server admin has been notified. You matter, and help is available.`
        );

      await dmChannel.send({ embeds: [crisisEmbed] });
    } catch (error) {
      console.error('Could not DM user (DMs closed)');
    }

    // Notify server owner
    const guild = client.guilds.cache.get(communityData.discordServerId);
    if (guild) {
      const owner = await guild.fetchOwner();
      try {
        const ownerDM = await owner.createDM();
        await ownerDM.send(
          `🚨 **Crisis Alert in ${communityData.name}**\n\n` +
          `A member mentioned concerning keywords related to self-harm or suicide.\n\n` +
          `Please check on this person privately. I've sent them crisis resources.\n\n` +
          `If you need guidance on how to help, visit: https://suicidepreventionlifeline.org/help-someone-else/`
        );
      } catch (error) {
        console.error('Could not DM server owner');
      }
    }
  }
}

// ============================================
// BOT MENTION HANDLER
// ============================================

async function handleBotMention(message, communityData) {
  const query = message.content.replace(`<@${client.user.id}>`, '').trim().toLowerCase();

  if (query.includes('help')) {
    const helpEmbed = new EmbedBuilder()
      .setColor(0x00D4FF)
      .setTitle('🤖 hlomo Bot Commands')
      .setDescription(
        `I'm your community assistant! Here's what I can do:\n\n` +
        `**Automatic:**\n` +
        `• 📅 Detect events from messages\n` +
        `• 🚨 Alert on crisis keywords\n` +
        `• 📁 Save files to Vault${communityData.vaultEnabled ? ' (enabled)' : ' (disabled)'}\n\n` +
        `**Commands:**\n` +
        `• \`@hlomo help\` - Show this message\n` +
        `• \`@hlomo events\` - List upcoming events\n` +
        `• \`@hlomo stats\` - Server health metrics\n` +
        `• \`/event\` - Create event (slash command)\n\n` +
        `**Dashboard:** https://hlomo.com/community.html?id=${communityData.id || 'your-id'}`
      );

    await message.reply({ embeds: [helpEmbed] });

  } else if (query.includes('event')) {
    // List upcoming events
    const eventsSnapshot = await db.collection('communities')
      .doc(communityData.id || message.guild.id)
      .collection('events')
      .where('status', '==', 'confirmed')
      .orderBy('date', 'asc')
      .limit(5)
      .get();

    if (eventsSnapshot.empty) {
      await message.reply('📅 No upcoming events yet. Mention event details in chat and I\'ll detect them!');
    } else {
      let eventList = '📅 **Upcoming Events:**\n\n';
      eventsSnapshot.forEach(doc => {
        const event = doc.data();
        eventList += `• **${event.title}** - ${event.date || 'Date TBD'}\n`;
      });

      await message.reply(eventList);
    }

  } else if (query.includes('stats')) {
    await message.reply(
      `📊 **Server Stats:**\n` +
      `• Members: ${message.guild.memberCount}\n` +
      `• Messages (30d): Coming soon\n` +
      `• Events detected: Coming soon\n\n` +
      `Full dashboard: https://hlomo.com/community.html`
    );

  } else {
    await message.reply(
      `I didn't understand that. Type \`@hlomo help\` to see what I can do!`
    );
  }
}

// ============================================
// GENERAL DM HANDLER
// ============================================

async function handleGeneralDM(message) {
  const content = message.content.toLowerCase().trim();

  if (content === 'help' || content === 'start' || content === 'hi') {
    await message.reply(
      `👋 **Hi! I'm hlomo, your AI community assistant.**\n\n` +
      `To get started, add me to a Discord server and I'll brief you on setup.\n\n` +
      `**Invite link:** https://discord.com/oauth2/authorize?client_id=${DISCORD_CLIENT_ID}&permissions=8&scope=bot%20applications.commands`
    );
  } else {
    await message.reply(
      `I don't have an active briefing with you. If you're a server admin and need to set up hlomo, ` +
      `make sure I'm added to your server first!`
    );
  }
}

// ============================================
// FIRESTORE MESSAGE STORAGE
// ============================================

async function storeDiscordMessage(message, communityId) {
  try {
    await db.collection('communities').doc(communityId).collection('discord_messages').add({
      messageId: message.id,
      channelId: message.channel.id,
      authorId: message.author.id,
      authorUsername: message.author.tag,
      content: message.content,
      timestamp: admin.firestore.Timestamp.fromDate(message.createdAt),
      attachments: message.attachments.map(att => ({
        url: att.url,
        filename: att.name,
        size: att.size
      })),
      mentions: message.mentions.users.map(user => user.id)
    });
  } catch (error) {
    console.error('❌ Error storing Discord message:', error);
  }
}

// ============================================
// SLASH COMMANDS REGISTRATION
// ============================================

async function registerSlashCommands() {
  const commands = [
    {
      name: 'event',
      description: 'Create an event for the community',
      options: [
        {
          name: 'title',
          type: 3, // STRING
          description: 'Event name',
          required: true
        },
        {
          name: 'date',
          type: 3,
          description: 'Date (YYYY-MM-DD)',
          required: true
        },
        {
          name: 'time',
          type: 3,
          description: 'Time (HH:MM)',
          required: true
        },
        {
          name: 'location',
          type: 3,
          description: 'Where (optional)',
          required: false
        }
      ]
    }
  ];

  const rest = new REST({ version: '10' }).setToken(DISCORD_BOT_TOKEN);

  try {
    console.log('🔄 Registering slash commands...');
    await rest.put(
      Routes.applicationCommands(DISCORD_CLIENT_ID),
      { body: commands }
    );
    console.log('✅ Slash commands registered');
  } catch (error) {
    console.error('❌ Error registering slash commands:', error);
  }
}

// Handle slash commands
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'event') {
    const title = interaction.options.getString('title');
    const date = interaction.options.getString('date');
    const time = interaction.options.getString('time');
    const location = interaction.options.getString('location') || 'TBD';

    // Get community
    const communityQuery = await db.collection('communities')
      .where('discordServerId', '==', interaction.guild.id)
      .limit(1)
      .get();

    if (!communityQuery.empty) {
      const communityId = communityQuery.docs[0].id;

      // Create event
      await db.collection('communities').doc(communityId).collection('events').add({
        title: title,
        date: date,
        time: time,
        location: location,
        createdBy: interaction.user.id,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        status: 'confirmed',
        rsvps: []
      });

      const eventEmbed = new EmbedBuilder()
        .setColor(0x00D4FF)
        .setTitle(`📅 Event Created: ${title}`)
        .setDescription(
          `**When:** ${date} at ${time}\n` +
          `**Where:** ${location}\n\n` +
          `React with ✅ to RSVP!`
        )
        .setFooter({ text: 'hlomo • Community Intelligence Platform' });

      await interaction.reply({ embeds: [eventEmbed] });
    } else {
      await interaction.reply({
        content: '❌ This server is not configured with hlomo yet.',
        ephemeral: true
      });
    }
  }
});

// Auto-start bot when Cloud Function is deployed
client.login(DISCORD_BOT_TOKEN).catch(err => {
  console.error('❌ Discord bot login failed:', err);
});

console.log('✅ Discord bot module loaded');
