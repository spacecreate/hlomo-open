// ═══════════════════════════════════════════════════════════════════════════
// TRANSPARENCY LEDGER - AUDIT LOG UI COMPONENT
// ═══════════════════════════════════════════════════════════════════════════
// 
// PURPOSE: Sovereign proof of data deletion for Chapter Three leaders.
// CONTEXT: "Success" messages are not enough. We provide receipts of erasure.
// DESIGN: High-contrast, monospace, timestamp-first for legal compliance.
//
// USAGE:
//   import { renderAuditLog, createAuditEntry } from './components/AuditLog.js';
//   const html = renderAuditLog(logs);
//   document.getElementById('audit-container').innerHTML = html;
//
// ═══════════════════════════════════════════════════════════════════════════

/**
 * RENDER AUDIT LOG
 * Generates read-only HTML for displaying sovereign actions
 * 
 * @param {Array} logs - Array of audit log objects
 * @param {Object} options - Configuration options
 * @returns {string} HTML string for audit log UI
 */
export const renderAuditLog = (logs = [], options = {}) => {
    const {
        title = 'Sovereign Audit Log',
        maxHeight = '384px', // 24rem in Tailwind
        showLiveIndicator = true,
        emptyMessage = 'No sovereign actions recorded yet.',
        highlightRecent = true,
        maxLogs = 100 // Prevent DOM bloat
    } = options;

    // Sort by timestamp descending (most recent first)
    const sortedLogs = [...logs]
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, maxLogs);

    // Detect if there are recent actions (within last 5 seconds)
    const hasRecentAction = highlightRecent && sortedLogs.some(log => {
        const logTime = new Date(log.timestamp);
        const now = new Date();
        return (now - logTime) < 5000;
    });

    return `
    <div class="bg-slate-50 border-2 border-slate-300 rounded-2xl p-6 font-mono text-xs overflow-hidden shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
        <!-- Header -->
        <div class="flex justify-between items-center mb-4 border-b-2 border-slate-300 pb-3">
            <div class="flex items-center gap-2">
                <i class="fas fa-shield-halved text-slate-600"></i>
                <span class="text-slate-900 uppercase tracking-widest font-bold text-sm">${title}</span>
            </div>
            ${showLiveIndicator ? `
                <span class="bg-green-100 text-green-700 px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border border-green-300 flex items-center gap-1.5 shadow-sm">
                    <span class="${hasRecentAction ? 'inline-block w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse' : 'hidden'}"></span>
                    Live Verification
                </span>
            ` : ''}
        </div>

        <!-- Log Entries -->
        <div class="space-y-2.5 overflow-y-auto custom-scrollbar" style="max-height: ${maxHeight};">
            ${sortedLogs.length === 0 ? `
                <div class="text-center py-8 text-slate-400 italic">
                    <i class="fas fa-file-circle-check text-3xl mb-2 opacity-30"></i>
                    <p>${emptyMessage}</p>
                </div>
            ` : sortedLogs.map(log => renderLogEntry(log)).join('')}
        </div>

        <!-- Footer Metadata -->
        ${sortedLogs.length > 0 ? `
            <div class="mt-4 pt-3 border-t-2 border-slate-200 flex justify-between items-center text-[10px] text-slate-400 uppercase tracking-wider">
                <span>${sortedLogs.length} ${sortedLogs.length === 1 ? 'Entry' : 'Entries'}</span>
                <span>Last Update: ${formatTimestamp(sortedLogs[0].timestamp, 'short')}</span>
            </div>
        ` : ''}
    </div>
    `;
};

/**
 * RENDER SINGLE LOG ENTRY
 * Internal helper for formatting individual audit records
 */
function renderLogEntry(log) {
    const isRecent = (new Date() - new Date(log.timestamp)) < 5000;
    const typeConfig = getTypeConfig(log.type);

    return `
    <div class="flex items-start gap-3 p-3 rounded-lg transition-all ${isRecent ? 'bg-green-50 border border-green-200 animate-fade-in' : 'bg-white border border-slate-200 hover:border-slate-300'}">
        <!-- Timestamp -->
        <span class="text-slate-400 shrink-0 font-bold min-w-[140px]">
            ${formatTimestamp(log.timestamp)}
        </span>

        <!-- Icon -->
        <span class="${typeConfig.iconColor} shrink-0 w-5 text-center">
            <i class="${typeConfig.icon}"></i>
        </span>

        <!-- Message -->
        <div class="flex-1 text-slate-700 leading-relaxed">
            <strong class="${typeConfig.color} font-black uppercase tracking-wide">
                ${typeConfig.label}:
            </strong>
            <span class="ml-1">${escapeHtml(log.message)}</span>
            
            ${log.metadata ? renderMetadata(log.metadata) : ''}
        </div>
    </div>
    `;
}

/**
 * RENDER METADATA
 * Shows additional context like community ID, resident count, etc.
 */
function renderMetadata(metadata) {
    const entries = Object.entries(metadata)
        .filter(([_, value]) => value !== null && value !== undefined)
        .map(([key, value]) => `<code class="text-slate-500">${key}: ${value}</code>`)
        .join(' • ');
    
    if (!entries) return '';
    
    return `
        <div class="mt-1.5 text-[10px] text-slate-500 pl-2 border-l-2 border-slate-200">
            ${entries}
        </div>
    `;
}

/**
 * TYPE CONFIGURATION
 * Visual styling for different audit event types
 */
function getTypeConfig(type) {
    const configs = {
        'INCINERATION': {
            label: 'Incineration',
            icon: 'fas fa-fire-flame-curved',
            color: 'text-red-600',
            iconColor: 'text-red-500'
        },
        'GHOST_PROTOCOL': {
            label: 'Ghost Protocol',
            icon: 'fas fa-user-slash',
            color: 'text-purple-600',
            iconColor: 'text-purple-500'
        },
        'RESIDENT_CREATED': {
            label: 'Resident Created',
            icon: 'fas fa-user-plus',
            color: 'text-green-600',
            iconColor: 'text-green-500'
        },
        'COMMUNITY_CREATED': {
            label: 'Community Created',
            icon: 'fas fa-house-circle-check',
            color: 'text-blue-600',
            iconColor: 'text-blue-500'
        },
        'AIRLOCK_CROSSING': {
            label: 'Airlock Crossing',
            icon: 'fas fa-door-open',
            color: 'text-orange-600',
            iconColor: 'text-orange-500'
        },
        'DATA_EXPORT': {
            label: 'Data Export',
            icon: 'fas fa-download',
            color: 'text-slate-600',
            iconColor: 'text-slate-500'
        }
    };

    return configs[type] || {
        label: type,
        icon: 'fas fa-circle-info',
        color: 'text-slate-900',
        iconColor: 'text-slate-400'
    };
}

/**
 * FORMAT TIMESTAMP
 * Converts ISO string to human-readable format
 */
function formatTimestamp(isoString, format = 'full') {
    const date = new Date(isoString);
    
    if (format === 'short') {
        return date.toLocaleTimeString('en-ZA', { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
    }
    
    // Full format: 2026-02-01 14:23:45
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

/**
 * ESCAPE HTML
 * Prevent XSS attacks in user-generated content
 */
function escapeHtml(unsafe) {
    if (typeof unsafe !== 'string') return unsafe;
    
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/**
 * CREATE AUDIT ENTRY
 * Factory function for creating properly formatted audit log objects
 */
export function createAuditEntry(type, message, metadata = {}) {
    return {
        type: type.toUpperCase(),
        message,
        metadata,
        timestamp: new Date().toISOString(),
        id: `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };
}

/**
 * FETCH AUDIT LOGS FROM FIRESTORE
 * Retrieves audit logs for a specific community or user
 */
export async function fetchAuditLogs(db, options = {}) {
    const {
        communityId = null,
        userId = null,
        limit = 50,
        type = null
    } = options;

    try {
        let query = db.collection('auditLogs');

        if (communityId) {
            query = query.where('metadata.communityId', '==', communityId);
        }

        if (userId) {
            query = query.where('metadata.userId', '==', userId);
        }

        if (type) {
            query = query.where('type', '==', type.toUpperCase());
        }

        query = query.orderBy('timestamp', 'desc').limit(limit);

        const snapshot = await query.get();
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    } catch (error) {
        console.error('[AUDIT LOG] Fetch error:', error);
        return [];
    }
}

/**
 * SAVE AUDIT LOG TO FIRESTORE
 * Writes audit entry to persistent storage
 */
export async function saveAuditLog(db, auditEntry) {
    try {
        await db.collection('auditLogs').add({
            ...auditEntry,
            createdAt: new Date()
        });
        console.log('[AUDIT LOG] Entry saved:', auditEntry.type);
    } catch (error) {
        console.error('[AUDIT LOG] Save error:', error);
        throw error;
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// CUSTOM SCROLLBAR STYLES (Add to your global CSS)
// ═══════════════════════════════════════════════════════════════════════════
/*
.custom-scrollbar::-webkit-scrollbar {
    width: 6px;
}

.custom-scrollbar::-webkit-scrollbar-track {
    background: #f1f5f9;
    border-radius: 10px;
}

.custom-scrollbar::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 10px;
}

.custom-scrollbar::-webkit-scrollbar-thumb:hover {
    background: #94a3b8;
}

@keyframes fade-in {
    from { opacity: 0; transform: translateY(-4px); }
    to { opacity: 1; transform: translateY(0); }
}

.animate-fade-in {
    animation: fade-in 0.3s ease-out;
}
*/

// ═══════════════════════════════════════════════════════════════════════════
// EXAMPLE USAGE
// ═══════════════════════════════════════════════════════════════════════════
/*
import { renderAuditLog, createAuditEntry, fetchAuditLogs } from './components/AuditLog.js';

// Example 1: Render with sample data
const sampleLogs = [
    createAuditEntry('INCINERATION', 'Community "Old Boys Network" completely erased', {
        communityId: 'com_12345',
        residentCount: 47,
        ledgerEntries: 1203
    }),
    createAuditEntry('GHOST_PROTOCOL', 'User identity scrubbed from all systems', {
        userId: 'user_67890',
        communities: 3
    })
];

document.getElementById('audit-container').innerHTML = renderAuditLog(sampleLogs);

// Example 2: Fetch and render from Firestore
const logs = await fetchAuditLogs(db, { communityId: 'com_12345', limit: 25 });
document.getElementById('audit-container').innerHTML = renderAuditLog(logs, {
    title: 'Community Audit Trail',
    maxHeight: '500px'
});
*/
