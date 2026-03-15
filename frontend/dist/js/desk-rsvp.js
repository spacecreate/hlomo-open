// public/js/desk-rsvp.js
// Event RSVP logic for Desk
import { db, auth } from './firebase-init.js';

export function setupDeskRSVP() {
        const eventList = document.getElementById('event-list');
        if (!eventList) return;
        // Add RSVP note input for dietary/preferences
        const rsvpNoteDiv = document.createElement('div');
        rsvpNoteDiv.className = 'mb-4';
        rsvpNoteDiv.innerHTML = `
            <input type="text" id="rsvp-note" class="form-input w-full" placeholder="Add dietary needs or RSVP note (e.g. gluten-free, can't attend)">
        `;
        eventList.parentNode.insertBefore(rsvpNoteDiv, eventList);

    // Load events for selected estate
    async function loadEvents() {
        eventList.innerHTML = '<div class="text-slate-400">Loading events...</div>';
        try {
            const user = auth.currentUser;
            if (!user) throw new Error('Not authenticated');
            const estateId = window.selectedEstateId;
            if (!estateId) throw new Error('No estate selected');
            const snapshot = await db.collection('estates').doc(estateId).collection('events').orderBy('date').get();
            if (snapshot.empty) {
                eventList.innerHTML = '<div class="text-slate-400">No events found.</div>';
                return;
            }
            eventList.innerHTML = '';
            snapshot.forEach(doc => {
                const event = doc.data();
                const div = document.createElement('div');
                div.className = 'event-card mb-4 p-4 border rounded-xl bg-white shadow';
                div.innerHTML = `
                    <div class="font-bold text-lg">${event.title}</div>
                    <div class="text-sm text-slate-500 mb-2">${event.type === 'virtual' ? 'Virtual' : 'In-Person'} | ${new Date(event.date.seconds ? event.date.seconds * 1000 : event.date).toLocaleString()}</div>
                    <button class="btn btn-primary rsvp-btn" data-id="${doc.id}">RSVP</button>
                    <span class="rsvp-status ml-2 text-xs"></span>
                `;
                eventList.appendChild(div);
            });
            // Attach RSVP listeners
            eventList.querySelectorAll('.rsvp-btn').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    const eventId = btn.dataset.id;
                    btn.disabled = true;
                    btn.nextElementSibling.textContent = 'Submitting...';
                    try {
                        const user = auth.currentUser;
                        const note = document.getElementById('rsvp-note').value.trim();
                        // Regex/NLP extraction
                        let status = 'yes';
                        if (/\b(can't make it|not attending|won't be there|i'?m out|not coming|no,? i'?m (out|not attending))\b/i.test(note)) {
                          status = 'no';
                        }
                        const dietaryMatch = note.match(/(gluten[- ]?free|vegetarian|vegan|halal|kosher|nut allergy|dairy[- ]?free|no pork|no nuts|allergy to [a-z]+)/i);
                        const dietary = dietaryMatch ? dietaryMatch[0] : '';
                        await db.collection('estates').doc(window.selectedEstateId).collection('events').doc(eventId).collection('rsvps').doc(user.email).set({
                            email: user.email,
                            responded_at: new Date(),
                            status,
                            dietary,
                            note
                        });
                        btn.nextElementSibling.textContent = 'RSVP confirmed!';
                    } catch (err) {
                        btn.nextElementSibling.textContent = 'Error: ' + err.message;
                    } finally {
                        btn.disabled = false;
                    }
                });
            });
        } catch (err) {
            eventList.innerHTML = `<div class="text-red-500">Error loading events: ${err.message}</div>`;
        }
    }

    // Listen for estate selection changes
    window.loadEvents = loadEvents;
    document.addEventListener('estate-selected', loadEvents);
    // Initial load
    loadEvents();
}
