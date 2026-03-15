// ═══════════════════════════════════════════════════════════════════════════
// CRM SCHEMA - OUTSIDE THE AIRLOCK
// ═══════════════════════════════════════════════════════════════════════════
// 
// PURPOSE: Define Firestore structure for marketing, outreach, and financials.
// LOCATION: These collections sit OUTSIDE the sovereign community Ledger.
// MANAGED BY: "W" Mode (Bio Hemisphere for CRM & Outreach)
// AIRLOCK RULE: Data here does NOT cross into community/ledger collections
//               without explicit conversion (Stranger → Resident).
//
// ═══════════════════════════════════════════════════════════════════════════

/**
 * OUTREACH LEADS SCHEMA
 * Collection: outreachLeads
 * Purpose: Track potential community leaders through the qualification funnel
 * Status Flow: Stranger → Prospect → Leader
 */
export const outreachLeadsSchema = {
  // Core Identity
  name: {
    type: 'string',
    required: true,
    description: 'Full name of the lead'
  },
  
  whatsapp: {
    type: 'string',
    required: false,
    description: 'WhatsApp phone number (E.164 format preferred)'
  },
  
  email: {
    type: 'string',
    required: true,
    description: 'Primary email address'
  },
  
  // Classification
  leadLabel: {
    type: 'string',
    required: true,
    description: 'Community or affiliation identifier',
    examples: ['Cape Town HOA', 'Stanford Alumni', 'Rotary District 9350']
  },
  
  status: {
    type: 'string',
    required: true,
    enum: ['Stranger', 'Prospect', 'Leader'],
    description: 'Current position in the qualification funnel',
    default: 'Stranger'
  },
  
  // Metadata
  createdAt: {
    type: 'timestamp',
    required: true,
    description: 'When this lead was first added'
  },
  
  updatedAt: {
    type: 'timestamp',
    required: true,
    description: 'Last modification timestamp'
  },
  
  notes: {
    type: 'string',
    required: false,
    description: 'Freeform notes about the lead'
  },
  
  source: {
    type: 'string',
    required: false,
    description: 'How this lead was acquired',
    examples: ['LinkedIn', 'Referral', 'Cold Outreach', 'Event']
  }
};

/**
 * PILOT LEDGER SCHEMA
 * Collection: pilotLedger
 * Purpose: Track financials and tier status for communities in the pilot phase
 * Tier Flow: Pilot → Founder → Enterprise
 */
export const pilotLedgerSchema = {
  // Community Reference
  communityId: {
    type: 'string',
    required: true,
    description: 'Reference to the community document (if created)',
    note: 'May be null for pre-launch pilots'
  },
  
  communityName: {
    type: 'string',
    required: true,
    description: 'Human-readable community name'
  },
  
  // Tier & Billing
  tier: {
    type: 'string',
    required: true,
    enum: ['Pilot', 'Founder', 'Enterprise'],
    description: 'Current subscription tier',
    default: 'Pilot'
  },
  
  paymentStatus: {
    type: 'string',
    required: true,
    enum: ['Active', 'Pending', 'Overdue', 'Cancelled'],
    description: 'Current payment standing',
    default: 'Pending'
  },
  
  renewalDate: {
    type: 'timestamp',
    required: false,
    description: 'Next billing/renewal date (null for Pilot tier)'
  },
  
  // Financial Tracking
  monthlyRate: {
    type: 'number',
    required: false,
    description: 'Monthly subscription amount in ZAR',
    note: 'Pilot = 0, Founder = custom, Enterprise = custom'
  },
  
  lastPaymentDate: {
    type: 'timestamp',
    required: false,
    description: 'When last payment was received'
  },
  
  // Metadata
  createdAt: {
    type: 'timestamp',
    required: true,
    description: 'When this ledger entry was created'
  },
  
  updatedAt: {
    type: 'timestamp',
    required: true,
    description: 'Last modification timestamp'
  },
  
  notes: {
    type: 'string',
    required: false,
    description: 'Financial or tier-related notes'
  },
  
  // Contact
  billingContact: {
    type: 'string',
    required: false,
    description: 'Email for billing/invoices'
  }
};

/**
 * HELPER: Create new outreach lead document
 */
export function createOutreachLead(name, email, leadLabel, options = {}) {
  const now = new Date();
  return {
    name,
    email,
    leadLabel,
    status: options.status || 'Stranger',
    whatsapp: options.whatsapp || null,
    source: options.source || null,
    notes: options.notes || '',
    createdAt: now,
    updatedAt: now
  };
}

/**
 * HELPER: Create new pilot ledger document
 */
export function createPilotLedger(communityName, options = {}) {
  const now = new Date();
  return {
    communityName,
    communityId: options.communityId || null,
    tier: options.tier || 'Pilot',
    paymentStatus: options.paymentStatus || 'Pending',
    renewalDate: options.renewalDate || null,
    monthlyRate: options.monthlyRate || 0,
    lastPaymentDate: options.lastPaymentDate || null,
    billingContact: options.billingContact || null,
    notes: options.notes || '',
    createdAt: now,
    updatedAt: now
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// AIRLOCK NOTES
// ═══════════════════════════════════════════════════════════════════════════
//
// When a Lead becomes a Resident:
// 1. Create community document in communities collection
// 2. Create pilotLedger entry with communityId reference
// 3. Archive or mark outreachLead as "Converted"
// 4. DO NOT automatically sync data between these collections
//
// The CRM side (outreachLeads + pilotLedger) is managed by "W" Mode.
// The Community side (communities + ledger) is managed by "V" Mode.
//
// ═══════════════════════════════════════════════════════════════════════════
