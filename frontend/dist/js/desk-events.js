// public/js/desk-events.js
// Event creation logic for Desk (in-person & virtual)
import { db, auth } from './firebase-init.js';

export function setupDeskEvents() {
    const eventBtn = document.getElementById('create-event-btn');
    const status = document.getElementById('event-create-status');
    if (!eventBtn) return;

    eventBtn.addEventListener('click', async () => {
        const title = document.getElementById('event-title').value.trim();
        const type = document.getElementById('event-type').value;
        const date = document.getElementById('event-date').value;
        if (!title || !type || !date) {
            status.textContent = 'All fields required.';
            status.style.color = 'red';
            return;
        }
        status.textContent = 'Creating event...';
        status.style.color = '#1A2B44';
        try {
            const user = auth.currentUser;
            if (!user) throw new Error('Not authenticated');
            const estateId = window.selectedEstateId;
            if (!estateId) throw new Error('No estate selected');
            await db.collection('estates').doc(estateId).collection('events').add({
                title,
                type,
                date: new Date(date),
                created_by: user.email,
                created_at: new Date()
            });
            status.textContent = 'Event created!';
            status.style.color = 'green';
        } catch (err) {
            status.textContent = 'Failed: ' + err.message;
            status.style.color = 'red';
        }
    });
}
