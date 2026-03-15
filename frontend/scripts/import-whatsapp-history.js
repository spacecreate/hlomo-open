#!/usr/bin/env node

/**
 * WhatsApp History Importer
 * 
 * Parses exported WhatsApp chat files and pre-populates hlomo community context.
 * 
 * Usage:
 *   node import-whatsapp-history.js --file "WhatsApp Chat with Book Club.txt" --communityId abc123
 * 
 * What it does:
 * 1. Parses WhatsApp export format (timestamps, senders, messages)
 * 2. Detects historical events using same logic as webhook
 * 3. Stores events in Firestore communities/{id}/events
 * 4. Generates summary for Steward/Harmony system prompts
 * 5. Updates community document with historical_context field
 */

const fs = require('fs');
const admin = require('firebase-admin');

// Initialize Firebase Admin
function resolveFirebaseCredentials() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) return null;
  const normalized = String(raw).trim().replace(/^['"]+|['"]+$/g, '');
  try {
    return JSON.parse(normalized);
  } catch {
    try {
      return JSON.parse(Buffer.from(normalized, 'base64').toString('utf8'));
    } catch {
      return null;
    }
  }
}

if (!admin.apps.length) {
  try {
    const serviceAccount = resolveFirebaseCredentials();
    admin.initializeApp(
      serviceAccount
        ? { credential: admin.credential.cert(serviceAccount) }
        : { credential: admin.credential.applicationDefault() }
    );
    console.log('✅ Firebase Admin initialized');
  } catch (error) {
    console.error('❌ Error initializing Firebase Admin:', error.message);
    console.error('Set FIREBASE_SERVICE_ACCOUNT (JSON or base64) or configure ADC.');
    process.exit(1);
  }
}

const db = admin.firestore();

// ============================================
// PARSE WHATSAPP EXPORT FILE
// ============================================

/**
 * Parses WhatsApp export text file
 * Format: "12/1/24, 10:23 AM - Alice: Hey everyone, braai Saturday?"
 * 
 * Returns array of { timestamp, sender, message }
 */
function parseWhatsAppExport(fileContent) {
  const lines = fileContent.split('\n');
  const messages = [];
  
  // Regex for WhatsApp format: [date, time] - [sender]: [message]
  // Handles both 12/24 hour formats and various date formats
  const messageRegex = /^(\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}(?:\s*[AP]M)?)\s*-\s*([^:]+):\s*(.+)$/i;
  
  let currentMessage = null;
  
  for (const line of lines) {
    const match = line.match(messageRegex);
    
    if (match) {
      // New message
      if (currentMessage) {
        messages.push(currentMessage);
      }
      
      const [, timestampStr, sender, message] = match;
      currentMessage = {
        timestamp: parseWhatsAppTimestamp(timestampStr),
        sender: sender.trim(),
        message: message.trim()
      };
    } else if (currentMessage && line.trim()) {
      // Continuation of previous message (multi-line)
      currentMessage.message += '\n' + line.trim();
    }
  }
  
  // Push last message
  if (currentMessage) {
    messages.push(currentMessage);
  }
  
  return messages;
}

/**
 * Parses WhatsApp timestamp string to Date object
 * Handles formats like: "12/1/24, 10:23 AM" or "1/12/2024, 22:23"
 */
function parseWhatsAppTimestamp(timestampStr) {
  try {
    // Remove extra spaces, normalize format
    const cleaned = timestampStr.replace(/,\s+/g, ', ').trim();
    
    // Try parsing as-is (works for most formats)
    const date = new Date(cleaned);
    
    if (!isNaN(date.getTime())) {
      return date;
    }
    
    // Fallback: Manual parsing for edge cases
    console.warn('⚠️  Could not parse timestamp:', timestampStr);
    return new Date(); // Use current time as fallback
  } catch (error) {
    console.error('❌ Error parsing timestamp:', timestampStr, error);
    return new Date();
  }
}

// ============================================
// EVENT DETECTION (Same logic as webhook)
// ============================================

/**
 * Detects events in message text
 * Returns: { detected: boolean, title: string, datetime: Date, location: string }
 */
function detectEvent(messageText, messageTimestamp) {
  // Event keywords
  const eventKeywords = [
    'braai', 'party', 'meeting', 'gathering', 'event', 'celebration',
    'dinner', 'lunch', 'breakfast', 'drinks', 'coffee',
    'soccer', 'rugby', 'sport', 'game', 'match',
    'movie', 'film', 'concert', 'show',
    'trip', 'outing', 'picnic', 'hike',
    'book club', 'study group', 'workshop', 'class'
  ];
  
  const lowerMessage = messageText.toLowerCase();
  
  // Check if message contains event keywords
  const hasEventKeyword = eventKeywords.some(keyword => lowerMessage.includes(keyword));
  
  if (!hasEventKeyword) {
    return { detected: false };
  }
  
  // Extract title (first sentence or up to 50 chars)
  const title = messageText.split(/[.!?]/)[0].substring(0, 50).trim();
  
  // Try to extract date/time
  const dateMatch = lowerMessage.match(/(?:next\s+)?(?:this\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today)/i);
  const timeMatch = lowerMessage.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  
  let eventDate = new Date(messageTimestamp);
  
  if (dateMatch) {
    // Adjust date based on day name
    const dayName = dateMatch[1].toLowerCase();
    const daysOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    
    if (dayName === 'tomorrow') {
      eventDate.setDate(eventDate.getDate() + 1);
    } else if (dayName === 'today') {
      // Keep current date
    } else {
      const targetDay = daysOfWeek.indexOf(dayName);
      const currentDay = eventDate.getDay();
      let daysToAdd = targetDay - currentDay;
      
      if (daysToAdd <= 0) {
        daysToAdd += 7; // Next week
      }
      
      eventDate.setDate(eventDate.getDate() + daysToAdd);
    }
  }
  
  if (timeMatch) {
    let hours = parseInt(timeMatch[1]);
    const minutes = parseInt(timeMatch[2] || '0');
    const meridiem = timeMatch[3]?.toLowerCase();
    
    if (meridiem === 'pm' && hours < 12) {
      hours += 12;
    } else if (meridiem === 'am' && hours === 12) {
      hours = 0;
    }
    
    eventDate.setHours(hours, minutes, 0, 0);
  }
  
  // Extract location (naive approach - look for "at [place]")
  const locationMatch = lowerMessage.match(/at\s+([^,.\n]+)/i);
  const location = locationMatch ? locationMatch[1].trim() : null;
  
  return {
    detected: true,
    title,
    datetime: eventDate,
    location
  };
}

// ============================================
// FIRESTORE OPERATIONS
// ============================================

/**
 * Stores detected events in Firestore
 */
async function storeEvents(communityId, events) {
  const batch = db.batch();
  
  for (const event of events) {
    const eventRef = db.collection('communities').doc(communityId).collection('events').doc();
    
    batch.set(eventRef, {
      title: event.title,
      datetime: admin.firestore.Timestamp.fromDate(event.datetime),
      location: event.location || null,
      detectedBy: 'history_import',
      detectedFrom: event.sender,
      detectedAt: admin.firestore.Timestamp.fromDate(event.detectedAt),
      status: 'historical',
      rsvpList: [],
      remindersSent: 0,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
  }
  
  await batch.commit();
  console.log(`✅ Stored ${events.length} events in Firestore`);
}

/**
 * Generates historical context summary for Steward/Harmony prompts
 */
function generateHistoricalContext(messages, events, stats) {
  const eventSummary = events.slice(0, 10).map(e => 
    `- ${e.title} (${e.datetime.toLocaleDateString()})`
  ).join('\n');
  
  const context = {
    totalMessages: messages.length,
    dateRange: {
      from: messages[0]?.timestamp || new Date(),
      to: messages[messages.length - 1]?.timestamp || new Date()
    },
    topParticipants: stats.participants.slice(0, 5),
    eventsDetected: events.length,
    eventSummary,
    importedAt: new Date()
  };
  
  return context;
}

/**
 * Updates community document with historical context
 */
async function updateCommunityContext(communityId, context) {
  const communityRef = db.collection('communities').doc(communityId);
  
  await communityRef.update({
    historical_context: context,
    historical_context_imported: true,
    historical_context_imported_at: admin.firestore.FieldValue.serverTimestamp()
  });
  
  console.log('✅ Updated community with historical context');
}

// ============================================
// MAIN IMPORT FUNCTION
// ============================================

async function importWhatsAppHistory(filePath, communityId) {
  console.log('📂 Reading WhatsApp export file...');
  
  // Read file
  const fileContent = fs.readFileSync(filePath, 'utf-8');
  
  // Parse messages
  console.log('📝 Parsing messages...');
  const messages = parseWhatsAppExport(fileContent);
  console.log(`   Found ${messages.length} messages`);
  
  if (messages.length === 0) {
    console.error('❌ No messages found. Check file format.');
    process.exit(1);
  }
  
  // Calculate stats
  console.log('📊 Calculating statistics...');
  const participantCounts = {};
  
  messages.forEach(msg => {
    participantCounts[msg.sender] = (participantCounts[msg.sender] || 0) + 1;
  });
  
  const participants = Object.entries(participantCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, messageCount: count }));
  
  console.log(`   ${participants.length} unique participants`);
  console.log(`   Top contributor: ${participants[0].name} (${participants[0].messageCount} messages)`);
  
  // Detect events
  console.log('🎉 Detecting events...');
  const events = [];
  
  messages.forEach(msg => {
    const detection = detectEvent(msg.message, msg.timestamp);
    
    if (detection.detected) {
      events.push({
        title: detection.title,
        datetime: detection.datetime,
        location: detection.location,
        sender: msg.sender,
        detectedAt: msg.timestamp
      });
    }
  });
  
  console.log(`   Detected ${events.length} historical events`);
  
  if (events.length > 0) {
    console.log('\n   Sample events:');
    events.slice(0, 5).forEach(e => {
      console.log(`   - ${e.title} (${e.datetime.toLocaleDateString()}) by ${e.sender}`);
    });
  }
  
  // Store in Firestore
  console.log('\n💾 Storing data in Firestore...');
  
  // Check if community exists
  const communityDoc = await db.collection('communities').doc(communityId).get();
  
  if (!communityDoc.exists) {
    console.error(`❌ Community ${communityId} not found in Firestore`);
    process.exit(1);
  }
  
  console.log(`   Community: ${communityDoc.data().name}`);
  
  // Store events
  if (events.length > 0) {
    await storeEvents(communityId, events);
  }
  
  // Generate and store context
  const stats = { participants };
  const context = generateHistoricalContext(messages, events, stats);
  await updateCommunityContext(communityId, context);
  
  // Summary
  console.log('\n✅ Import complete!');
  console.log('\nSummary:');
  console.log(`   Messages processed: ${messages.length}`);
  console.log(`   Events detected: ${events.length}`);
  console.log(`   Date range: ${new Date(context.dateRange.from).toLocaleDateString()} - ${new Date(context.dateRange.to).toLocaleDateString()}`);
  console.log(`   Top participants: ${context.topParticipants.slice(0, 3).map(p => p.name).join(', ')}`);
  console.log(`\n📍 Next: Steward and Harmony will now have context about this community's history!`);
}

// ============================================
// CLI INTERFACE
// ============================================

function printUsage() {
  console.log(`
WhatsApp History Importer for hlomo
====================================

Usage:
  node import-whatsapp-history.js --file <path> --communityId <id>

Options:
  --file        Path to WhatsApp export file (.txt)
  --communityId Firebase community document ID

Example:
  node import-whatsapp-history.js \\
    --file "WhatsApp Chat with Book Club.txt" \\
    --communityId abc123xyz

Export Format:
  WhatsApp exports should be in standard format:
  "12/1/24, 10:23 AM - Alice: Hey everyone, braai Saturday?"
  
  To export from WhatsApp:
  1. Open group in WhatsApp
  2. Tap group name → More → Export chat
  3. Choose "Without Media"
  4. Save .txt file

Notes:
  - Messages are parsed but NOT stored (privacy)
  - Only event summaries are stored
  - Historical context helps Steward/Harmony understand community patterns
  `);
}

// Parse CLI arguments
const args = process.argv.slice(2);
const flags = {};

for (let i = 0; i < args.length; i += 2) {
  const key = args[i].replace(/^--/, '');
  const value = args[i + 1];
  flags[key] = value;
}

if (!flags.file || !flags.communityId) {
  printUsage();
  process.exit(1);
}

if (!fs.existsSync(flags.file)) {
  console.error(`❌ File not found: ${flags.file}`);
  process.exit(1);
}

// Run import
importWhatsAppHistory(flags.file, flags.communityId)
  .then(() => process.exit(0))
  .catch(error => {
    console.error('❌ Import failed:', error);
    process.exit(1);
  });
