/**
 * DYNAMIC CHARTER GENERATOR (Tag-Based Assembly)
 * 
 * PURPOSE: Generate community charters based on AI tagging results
 * 
 * ARCHITECTURE:
 * - Input: { tags: { SIGNAL, HERITAGE, UTILITY }, interventionLevel, vaultEnabled }
 * - Output: Dynamically assembled charter text
 * - NO PRE-WRITTEN TEMPLATES - assembled from building blocks
 * 
 * CRITICAL PRINCIPLE:
 * "The 'Aging Mom' Scenario" - Real communities are messy hybrids
 * A family group is HERITAGE (love, photos) + UTILITY (medical alerts, logistics)
 * The charter must reflect BOTH aspects simultaneously
 */

/**
 * Build dynamic charter based on tags and settings
 * 
 * @param {Object} config - Charter configuration
 * @param {string} config.groupName - Name of the WhatsApp group
 * @param {Object} config.tags - AI-generated tags: { SIGNAL, HERITAGE, UTILITY }
 * @param {string} config.interventionLevel - 'high' or 'low'
 * @param {string} config.vaultEnabled - 'active' or 'off'
 * @param {string} config.adminName - Name of configuring admin
 * @param {string} config.groupDescription - Admin's original description
 * @returns {string} - Formatted charter text
 */
function buildDynamicCharter(config) {
  const { groupName, tags, interventionLevel, vaultEnabled, adminName, groupDescription } = config;
  
  // ============================================
  // 1. DETERMINE HEADER EMOJI (PRIMARY IDENTITY)
  // ============================================
  let headerEmoji = '💬'; // Default: General chat
  
  // Hybrid combinations get special emojis
  if (tags.SIGNAL && tags.HERITAGE && tags.UTILITY) {
    headerEmoji = '🏛️'; // Triple hybrid: Full-service community
  } else if (tags.SIGNAL && tags.HERITAGE) {
    headerEmoji = '🌟'; // Professional + Personal (alumni friends)
  } else if (tags.HERITAGE && tags.UTILITY) {
    headerEmoji = '🏡'; // Family + Coordination (aging parent care)
  } else if (tags.SIGNAL && tags.UTILITY) {
    headerEmoji = '⚡'; // Professional + Coordination (startup ops)
  } else if (tags.SIGNAL) {
    headerEmoji = '📊'; // Pure professional
  } else if (tags.HERITAGE) {
    headerEmoji = '💜'; // Pure family/friends
  } else if (tags.UTILITY) {
    headerEmoji = '🔴'; // Pure coordination
  }
  
  // ============================================
  // 2. BUILD PURPOSE (USE ADMIN'S WORDS)
  // ============================================
  const purpose = `${groupDescription.charAt(0).toUpperCase() + groupDescription.slice(1)}.`;
  
  // ============================================
  // 3. DETERMINE ROLE (BASED ON TAGS)
  // ============================================
  let role = 'Assistant';
  
  if (tags.SIGNAL && tags.HERITAGE && tags.UTILITY) {
    role = 'Chief of Staff, Archivist & Dispatcher';
  } else if (tags.SIGNAL && tags.HERITAGE) {
    role = 'Chief of Staff & Archivist';
  } else if (tags.HERITAGE && tags.UTILITY) {
    role = 'Guardian & Dispatcher'; // "Aging Mom" scenario
  } else if (tags.SIGNAL && tags.UTILITY) {
    role = 'Chief of Staff & Dispatcher';
  } else if (tags.SIGNAL) {
    role = 'Chief of Staff';
  } else if (tags.HERITAGE) {
    role = 'Archivist & Guardian';
  } else if (tags.UTILITY) {
    role = 'Dispatcher';
  }
  
  // ============================================
  // 4. ASSEMBLE PROTOCOLS (TAG-DRIVEN)
  // ============================================
  const protocols = [];
  
  // SIGNAL protocols (professional networking)
  if (tags.SIGNAL) {
    protocols.push('🔗 **Intro Routing**: DM me for private intros (no spam in the group)');
    protocols.push('📊 **Signal Over Noise**: I share opportunities privately or in daily summaries');
  }
  
  // HERITAGE protocols (family, memories, emotional support)
  if (tags.HERITAGE) {
    if (vaultEnabled === 'active') {
      protocols.push('📸 **The Vault**: Photos are auto-saved to the Family Album');
      protocols.push('🗂️ **Memory Lane**: I track milestones (birthdays, anniversaries, special moments)');
    } else {
      protocols.push('🔒 **No Vault**: Photos are NOT saved (ephemeral, private)');
    }
    protocols.push('💜 **@Harmony**: I provide emotional intelligence and warmth reminders');
  }
  
  // UTILITY protocols (coordination, crisis, logistics)
  if (tags.UTILITY) {
    protocols.push('🔴 **Status Board**: I pin alerts for emergencies/logistics');
    protocols.push('🚨 **Urgent Tag**: Tag "@Steward + 🚨" for immediate attention');
    protocols.push('📋 **Coordination**: I track RSVPs, deadlines, and action items');
  }
  
  // Noise control (intervention level)
  if (interventionLevel === 'high') {
    protocols.push('🔕 **Noise Control**: Birthday spam collapsed, daily summaries enabled');
  } else {
    protocols.push('🗣️ **Let It Flow**: Minimal intervention, only help when tagged');
  }
  
  // Privacy statement (based on vault setting)
  if (vaultEnabled === 'active') {
    protocols.push('🔐 **Privacy**: Vault is ACTIVE (only visible to group members)');
  } else {
    protocols.push('🔐 **Privacy**: Nothing is saved (ephemeral, private)');
  }
  
  // ============================================
  // 5. FORMAT CHARTER
  // ============================================
  const charter = 
`${headerEmoji} **COMMUNITY CHARTER: ${groupName}**

**1. Purpose**: ${purpose}

**2. My Role**: ${role}

**3. Protocols**:
${protocols.map((p, i) => `   ${p}`).join('\n')}

**Configured by**: @${adminName}
**Questions?** Reply '@Steward help'`;

  return charter;
}

/**
 * Explain charter in plain English (for @Steward explain charter command)
 */
function explainCharter(tags) {
  const explanations = [];
  
  if (tags.SIGNAL) {
    explanations.push(
      `**Professional Network Mode**: I help you share opportunities and make intros ` +
      `without spamming the group. DM me when you want to connect someone.`
    );
  }
  
  if (tags.HERITAGE) {
    explanations.push(
      `**Memory Keeper Mode**: I save your photos and track special moments. ` +
      `Think of me as your group's archivist and emotional guardian.`
    );
  }
  
  if (tags.UTILITY) {
    explanations.push(
      `**Coordination Mode**: I help you stay organized with status updates, ` +
      `RSVPs, and emergency alerts. Tag me with 🚨 when it's urgent.`
    );
  }
  
  return explanations.join('\n\n');
}

// Export functions
module.exports = {
  buildDynamicCharter,
  explainCharter
};
