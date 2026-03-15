import { renderAuditLog, createAuditEntry } from '/js/components/AuditLog.js';

// Simulated anonymized erasure events (in production, fetch from Firestore)
function generatePublicAuditLog() {
    const now = new Date();
    const anonymizedLogs = [
        createAuditEntry(
            'INCINERATION',
            'Community "████████ Alumni Network" (47 residents) completely erased',
            { verification: 'A7B2C9D1', region: 'Western Cape' }
        ),
        createAuditEntry(
            'GHOST_PROTOCOL',
            'Resident identity (UID: ███-████-████) scrubbed from 3 communities',
            { verification: 'E4F3G8H2' }
        ),
        createAuditEntry(
            'INCINERATION',
            'Community "████████ Business Forum" (12 residents) completely erased',
            { verification: 'J9K1L5M3', region: 'Gauteng' }
        ),
        createAuditEntry(
            'GHOST_PROTOCOL',
            'Resident identity (UID: ███-████-████) scrubbed from 1 community',
            { verification: 'N2P6Q4R8' }
        ),
        createAuditEntry(
            'INCINERATION',
            'Community "████████ Family Estate" (8 residents) completely erased',
            { verification: 'S7T1U9V3', region: 'KwaZulu-Natal' }
        )
    ];

    // Randomize timestamps within last 24 hours
    anonymizedLogs.forEach((log, index) => {
        const hoursAgo = index * 4 + Math.random() * 3;
        const timestamp = new Date(now - hoursAgo * 60 * 60 * 1000);
        log.timestamp = timestamp.toISOString();
    });

    return anonymizedLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

// Render on page load
document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('public-audit-log');
    if (container) {
        const logs = generatePublicAuditLog();
        container.innerHTML = renderAuditLog(logs, {
            title: 'Recent Sovereign Erasures (Anonymized)',
            maxHeight: '300px',
            showLiveIndicator: false,
            emptyMessage: 'No erasures in the last 24 hours'
        });
    }

    // Animate counters
    animateCounter('estates-deleted', 14, 2000);
    animateCounter('records-incinerated', 1203, 2500);
    animateCounter('orphans-found', 0, 1500);
});

function animateCounter(id, target, duration) {
    const element = document.getElementById(id);
    if (!element) return;
    
    const start = 0;
    const increment = target / (duration / 16);
    let current = start;

    const timer = setInterval(() => {
        current += increment;
        if (current >= target) {
            element.textContent = target.toLocaleString();
            clearInterval(timer);
        } else {
            element.textContent = Math.floor(current).toLocaleString();
        }
    }, 16);
}
