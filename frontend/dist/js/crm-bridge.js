// ═══════════════════════════════════════════════════════════════════════════
// CRM BRIDGE - THE AIRLOCK CROSSING
// ═══════════════════════════════════════════════════════════════════════════
// 
// PURPOSE: Managed promotion of Leads (Lobby/CRM) to Residents (Desk/Sovereign)
// CRITICAL: This is the ONLY authorized path from outreachLeads → residents
// AUDIT: Every crossing is logged with precise timestamp for compliance
//
// ═══════════════════════════════════════════════════════════════════════════

import { db } from './firebase-init.js';
import { 
  doc, 
  getDoc, 
  updateDoc, 
  setDoc,
  runTransaction,
  collection,
  serverTimestamp 
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

// ═══════════════════════════════════════════════════════════════════════════
// AUDIT TRAIL
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Log airlock crossings with precise timestamp
 * Format: [AIRLOCK] YYYY-MM-DD HH:MM:SS.mmm | Event Description
 */
function logAirlockEvent(event, data = {}) {
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 23);
  const dataString = Object.keys(data).length > 0 
    ? JSON.stringify(data, null, 2) 
    : '';
  
  console.log(`[AIRLOCK] ${timestamp} | ${event}`);
  if (dataString) {
    console.log(dataString);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// CORE PROMOTION LOGIC
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Promote a Lead to Resident status
 * 
 * This is the sovereign gateway. A lead must be verified before crossing.
 * 
 * @param {string} leadId - Document ID from outreachLeads collection
 * @returns {Promise<object>} Result object with status and resident ID
 * 
 * @throws {Error} If lead not found, not verified, or transaction fails
 */
export async function promoteLeadToResident(leadId) {
  logAirlockEvent('PROMOTION_INITIATED', { leadId });
  
  try {
    // Step 1: Fetch the lead document
    const leadRef = doc(db, 'outreachLeads', leadId);
    const leadSnap = await getDoc(leadRef);
    
    if (!leadSnap.exists()) {
      logAirlockEvent('PROMOTION_FAILED', { 
        leadId, 
        reason: 'Lead document not found' 
      });
      throw new Error(`Lead ${leadId} not found in outreachLeads`);
    }
    
    const leadData = leadSnap.data();
    logAirlockEvent('LEAD_FETCHED', { 
      leadId, 
      name: leadData.name,
      status: leadData.status,
      verified: leadData.sovereignVerified 
    });
    
    // Step 2: Verify sovereign approval
    if (leadData.sovereignVerified !== true) {
      logAirlockEvent('PROMOTION_BLOCKED', { 
        leadId, 
        reason: 'sovereignVerified != true',
        currentValue: leadData.sovereignVerified 
      });
      throw new Error(
        `Lead ${leadId} (${leadData.name}) is not sovereignVerified. ` +
        `Current value: ${leadData.sovereignVerified}`
      );
    }
    
    // Step 3: Execute atomic transaction
    const result = await runTransaction(db, async (transaction) => {
      // Generate new resident ID
      const residentRef = doc(collection(db, 'residents'));
      const residentId = residentRef.id;
      
      // Prepare resident document
      const residentData = {
        name: leadData.name,
        email: leadData.email,
        whatsapp: leadData.whatsapp || null,
        communityId: leadData.communityId || null,
        role: 'Resident',
        status: 'Active',
        
        // Audit trail
        promotedFrom: leadId,
        promotedAt: serverTimestamp(),
        source: leadData.source || 'CRM',
        
        // Metadata
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      
      // Prepare ledger entry
      const ledgerRef = doc(collection(db, 'ledger'));
      const ledgerData = {
        residentId: residentId,
        communityId: leadData.communityId || null,
        eventType: 'RESIDENT_CREATED',
        eventData: {
          promotedFrom: leadId,
          leadLabel: leadData.leadLabel,
          name: leadData.name
        },
        timestamp: serverTimestamp(),
        createdBy: 'crm-bridge'
      };
      
      // Write all three operations atomically
      transaction.set(residentRef, residentData);
      transaction.set(ledgerRef, ledgerData);
      transaction.update(leadRef, {
        status: 'Promoted',
        promotedToResidentId: residentId,
        promotedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      
      return {
        residentId,
        ledgerId: ledgerRef.id,
        residentData,
        ledgerData
      };
    });
    
    // Step 4: Log success
    logAirlockEvent('PROMOTION_COMPLETE', {
      leadId,
      residentId: result.residentId,
      ledgerId: result.ledgerId,
      name: leadData.name,
      email: leadData.email,
      transactionComplete: true
    });
    
    return {
      success: true,
      residentId: result.residentId,
      ledgerId: result.ledgerId,
      message: `${leadData.name} successfully promoted to Resident`,
      timestamp: new Date().toISOString()
    };
    
  } catch (error) {
    logAirlockEvent('PROMOTION_ERROR', {
      leadId,
      error: error.message,
      stack: error.stack
    });
    throw error;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATION HELPERS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Check if a lead is ready for promotion
 * Non-destructive check before attempting promotion
 */
export async function checkLeadReadiness(leadId) {
  try {
    const leadRef = doc(db, 'outreachLeads', leadId);
    const leadSnap = await getDoc(leadRef);
    
    if (!leadSnap.exists()) {
      return {
        ready: false,
        reason: 'Lead not found',
        leadId
      };
    }
    
    const leadData = leadSnap.data();
    
    const checks = {
      exists: true,
      sovereignVerified: leadData.sovereignVerified === true,
      hasName: !!leadData.name,
      hasEmail: !!leadData.email,
      notAlreadyPromoted: leadData.status !== 'Promoted'
    };
    
    const allChecksPassed = Object.values(checks).every(v => v === true);
    
    return {
      ready: allChecksPassed,
      checks,
      leadData: {
        name: leadData.name,
        email: leadData.email,
        status: leadData.status,
        leadLabel: leadData.leadLabel
      }
    };
    
  } catch (error) {
    return {
      ready: false,
      reason: error.message,
      error: true
    };
  }
}

/**
 * Bulk check readiness for multiple leads
 */
export async function checkBatchReadiness(leadIds) {
  const results = await Promise.all(
    leadIds.map(id => checkLeadReadiness(id))
  );
  
  const summary = {
    total: leadIds.length,
    ready: results.filter(r => r.ready).length,
    notReady: results.filter(r => !r.ready).length,
    results
  };
  
  logAirlockEvent('BATCH_READINESS_CHECK', summary);
  return summary;
}

// ═══════════════════════════════════════════════════════════════════════════
// MANUAL VERIFICATION WORKFLOW
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Mark a lead as sovereignVerified = true
 * This is the Bio Hemisphere's approval to cross the airlock
 */
export async function verifySovereignLead(leadId, verifiedBy = 'Bio Hemisphere') {
  try {
    const leadRef = doc(db, 'outreachLeads', leadId);
    const leadSnap = await getDoc(leadRef);
    
    if (!leadSnap.exists()) {
      throw new Error(`Lead ${leadId} not found`);
    }
    
    await updateDoc(leadRef, {
      sovereignVerified: true,
      verifiedBy,
      verifiedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    
    logAirlockEvent('SOVEREIGN_VERIFICATION_GRANTED', {
      leadId,
      verifiedBy,
      leadName: leadSnap.data().name
    });
    
    return {
      success: true,
      message: `Lead ${leadId} verified for promotion`
    };
    
  } catch (error) {
    logAirlockEvent('VERIFICATION_ERROR', {
      leadId,
      error: error.message
    });
    throw error;
  }
}

/**
 * Revoke sovereign verification
 */
export async function revokeSovereignVerification(leadId, reason = '') {
  try {
    const leadRef = doc(db, 'outreachLeads', leadId);
    
    await updateDoc(leadRef, {
      sovereignVerified: false,
      verificationRevoked: true,
      revocationReason: reason,
      revokedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    
    logAirlockEvent('SOVEREIGN_VERIFICATION_REVOKED', {
      leadId,
      reason
    });
    
    return {
      success: true,
      message: `Verification revoked for lead ${leadId}`
    };
    
  } catch (error) {
    logAirlockEvent('REVOCATION_ERROR', {
      leadId,
      error: error.message
    });
    throw error;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// AIRLOCK STATISTICS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get airlock crossing statistics
 * Returns counts of leads at each stage
 */
export async function getAirlockStats() {
  // This would require querying collections
  // Placeholder for now - implement with proper Firestore queries
  logAirlockEvent('STATS_REQUESTED', {
    note: 'Full implementation requires collection queries'
  });
  
  return {
    note: 'Implement with collection queries for production',
    suggestedQueries: [
      'outreachLeads where status == "Promoted"',
      'outreachLeads where sovereignVerified == true',
      'residents where promotedFrom != null'
    ]
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORT ALL
// ═══════════════════════════════════════════════════════════════════════════

export default {
  promoteLeadToResident,
  checkLeadReadiness,
  checkBatchReadiness,
  verifySovereignLead,
  revokeSovereignVerification,
  getAirlockStats
};
