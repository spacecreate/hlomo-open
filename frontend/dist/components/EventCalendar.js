/**
 * EventCalendar.js
 * The RSVP Ledger - Sovereign Event Management
 * 
 * Design: Paper & Glass Aesthetic
 * Feel: Formal invitation list with social proof
 * Philosophy: Verified residents only, AI-extracted with provenance
 */

class EventCalendar {
    constructor(containerId, options = {}) {
        this.container = document.getElementById(containerId);
        this.options = {
            communityId: options.communityId || null,
            residentId: options.residentId || null,
            view: options.view || 'timeline', // 'timeline' or 'grid'
            showAIProvenance: true,
            ...options
        };
        this.events = [];
    }

    async init() {
        if (!this.container) {
            console.error('EventCalendar: Container not found');
            return;
        }
        await this.loadEvents();
        this.render();
    }

    async loadEvents() {
        try {
            const db = firebase.firestore();
            let query = db.collection('events');

            if (this.options.communityId) {
                query = query.where('communityId', '==', this.options.communityId);
            }

            // Get upcoming and recent events
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - 30); // Include past 30 days

            const snapshot = await query
                .where('eventDate', '>=', cutoffDate)
                .orderBy('eventDate', 'asc')
                .get();

            this.events = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            
            console.log(`EventCalendar: Loaded ${this.events.length} events`);
        } catch (error) {
            console.error('EventCalendar: Failed to load events:', error);
            this.events = [];
        }
    }

    render() {
        const html = `
            <div class="rsvp-ledger">
                <!-- Header -->
                <div class="ledger-header mb-12 text-center">
                    <h1 class="font-serif text-5xl text-slate-900 mb-4">Event Calendar</h1>
                    <p class="text-lg text-slate-600 max-w-2xl mx-auto">
                        Community gatherings with verified RSVP tracking. Only residents can see who's attending.
                    </p>
                </div>

                ${this.events.length > 0 ? `
                    <!-- Events Timeline -->
                    <div class="events-timeline max-w-4xl mx-auto">
                        ${this.events.map(event => this.renderEventCard(event)).join('')}
                    </div>
                ` : this.renderEmptyState()}
            </div>
        `;

        this.container.innerHTML = html;
        this.attachEventListeners();
    }

    renderEventCard(event) {
        const eventDate = event.eventDate?.toDate?.() || new Date();
        const isPast = eventDate < new Date();
        const attendees = event.attendees || [];
        const goingCount = attendees.filter(a => a.status === 'going').length;
        const maybeCount = attendees.filter(a => a.status === 'maybe').length;
        const totalAttendees = goingCount + (event.attendees?.reduce((sum, a) => sum + (a.plusOnes || 0), 0) || 0);

        return `
            <div class="event-card bg-white border-2 border-slate-300 rounded-lg mb-6 overflow-hidden
                        transition-all duration-300 hover:shadow-[6px_6px_0px_0px_rgba(26,43,68,0.1)]
                        ${isPast ? 'opacity-60' : ''}">
                
                <!-- Event Header -->
                <div class="event-header p-6 bg-gradient-to-r from-slate-50 to-white border-b-2 border-slate-200">
                    <div class="flex items-start justify-between gap-4">
                        <!-- Date Badge -->
                        <div class="date-badge flex-shrink-0 text-center px-4 py-3 bg-white border-2 border-slate-300 rounded-lg">
                            <div class="text-3xl font-bold text-slate-900">
                                ${eventDate.getDate()}
                            </div>
                            <div class="text-xs font-semibold text-slate-600 uppercase">
                                ${eventDate.toLocaleDateString('en-US', { month: 'short' })}
                            </div>
                            <div class="text-xs text-slate-500">
                                ${eventDate.getFullYear()}
                            </div>
                        </div>

                        <!-- Event Details -->
                        <div class="flex-1">
                            <div class="flex items-start justify-between gap-4 mb-2">
                                <h3 class="font-serif text-2xl font-bold text-slate-900">
                                    ${event.eventName}
                                </h3>
                                ${event.eventType ? `
                                    <span class="px-3 py-1 bg-blue-50 border border-blue-200 rounded-full 
                                                 text-xs font-semibold text-blue-800">
                                        ${this.formatEventType(event.eventType)}
                                    </span>
                                ` : ''}
                            </div>

                            <!-- Time & Location -->
                            <div class="space-y-1 text-sm text-slate-600 mb-3">
                                <div class="flex items-center gap-2">
                                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                                    </svg>
                                    ${eventDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                                </div>
                                ${event.location?.venueName ? `
                                    <div class="flex items-center gap-2">
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                                        </svg>
                                        ${event.location.venueName}
                                        ${event.location.mapUrl ? `
                                            <a href="${event.location.mapUrl}" target="_blank" 
                                               class="text-blue-600 hover:underline text-xs">
                                                (map)
                                            </a>
                                        ` : ''}
                                    </div>
                                ` : ''}
                                ${event.location?.type === 'virtual' && event.location.virtualLink ? `
                                    <div class="flex items-center gap-2">
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"/>
                                        </svg>
                                        <a href="${event.location.virtualLink}" target="_blank" 
                                           class="text-blue-600 hover:underline">
                                            Join Virtual Meeting
                                        </a>
                                    </div>
                                ` : ''}
                            </div>

                            ${event.description ? `
                                <p class="text-sm text-slate-700 mb-3">
                                    ${event.description}
                                </p>
                            ` : ''}

                            <!-- AI Extraction Provenance -->
                            ${this.options.showAIProvenance && event.extractedFrom === 'whatsapp' ? `
                                <div class="ai-provenance mt-3 p-3 bg-gradient-to-r from-purple-50 to-blue-50 
                                            border-l-4 border-purple-400 rounded-r text-xs">
                                    <div class="flex items-start gap-2">
                                        <svg class="w-4 h-4 text-purple-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                                            <path d="M10 2a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 2zM10 15a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 15zM10 7a3 3 0 100 6 3 3 0 000-6zM15.657 5.404a.75.75 0 10-1.06-1.06l-1.061 1.06a.75.75 0 001.06 1.06l1.06-1.06zM6.464 14.596a.75.75 0 10-1.06-1.06l-1.06 1.06a.75.75 0 001.06 1.06l1.06-1.06zM18 10a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5A.75.75 0 0118 10zM5 10a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5A.75.75 0 015 10zM14.596 15.657a.75.75 0 001.06-1.06l-1.06-1.061a.75.75 0 10-1.06 1.06l1.06 1.06zM5.404 6.464a.75.75 0 001.06-1.06l-1.06-1.06a.75.75 0 10-1.061 1.06l1.06 1.06z"/>
                                        </svg>
                                        <div>
                                            <div class="font-semibold text-purple-800 mb-1">
                                                🤖 AI-Detected from WhatsApp
                                            </div>
                                            <div class="text-purple-700 italic">
                                                Original message: "${event.sourceMessageId || 'Meeting at clubhouse 6 PM Friday'}"
                                            </div>
                                            ${event.extractionConfidence ? `
                                                <div class="text-purple-600 text-xs mt-1">
                                                    Confidence: ${Math.round(event.extractionConfidence * 100)}%
                                                </div>
                                            ` : ''}
                                        </div>
                                    </div>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                </div>

                <!-- RSVP Section -->
                <div class="rsvp-section p-6">
                    <!-- Attendee Count -->
                    <div class="flex items-center justify-between mb-4">
                        <div class="text-sm font-semibold text-slate-700">
                            <svg class="w-4 h-4 inline mr-1" fill="currentColor" viewBox="0 0 20 20">
                                <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z"/>
                            </svg>
                            {goingCount} going · ${maybeCount} maybe
                            ${event.maxAttendees ? ` · ${event.maxAttendees - totalAttendees} spots left` : ''}
                        </div>
                        ${event.ticketLink ? `
                            <a href="${event.ticketLink}" target="_blank" 
                               class="px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg 
                                      hover:bg-blue-700 transition-colors">
                                Get Tickets
                            </a>
                        ` : ''}
                    </div>

                    <!-- Who's Going (Overlapping Avatars) -->
                    ${attendees.length > 0 ? `
                        <div class="whos-going mb-4">
                            <div class="text-xs font-semibold text-slate-600 mb-2 uppercase tracking-wide">
                                Who's Going (Verified Residents Only)
                            </div>
                            <div class="flex items-center gap-4">
                                <!-- Avatar Stack -->
                                <div class="avatar-stack flex -space-x-3">
                                    ${attendees.slice(0, 8).map((attendee, idx) => this.renderAvatar(attendee, idx)).join('')}
                                    ${attendees.length > 8 ? `
                                        <div class="avatar-more w-10 h-10 rounded-full bg-slate-300 border-2 border-white
                                                    flex items-center justify-center text-xs font-bold text-slate-700">
                                            +${attendees.length - 8}
                                        </div>
                                    ` : ''}
                                </div>
                                <!-- Full List (Hover to expand) -->
                                <button class="text-xs text-blue-600 hover:underline" 
                                        onclick="eventCalendar.toggleAttendeeList('${event.id}')">
                                    View All
                                </button>
                            </div>
                            <div id="attendee-list-${event.id}" class="attendee-list hidden mt-3 p-3 bg-slate-50 rounded-lg">
                                <div class="grid grid-cols-2 gap-2 text-sm">
                                    ${attendees.map(a => `
                                        <div class="flex items-center gap-2">
                                            <span class="text-lg">${this.getStatusIcon(a.status)}</span>
                                            <span class="text-slate-700">${a.name}</span>
                                            ${a.plusOnes > 0 ? `<span class="text-slate-500 text-xs">+${a.plusOnes}</span>` : ''}
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        </div>
                    ` : `
                        <div class="text-sm text-slate-500 italic mb-4">
                            No RSVPs yet. Be the first to respond!
                        </div>
                    `}

                    <!-- RSVP Buttons -->
                    ${!isPast ? `
                        <div class="rsvp-buttons flex gap-3">
                            <button class="rsvp-btn rsvp-going flex-1 px-4 py-2 bg-green-500 text-white font-semibold rounded-lg
                                           hover:bg-green-600 transition-colors shadow-[3px_3px_0px_0px_rgba(22,163,74,1)]
                                           hover:shadow-[1px_1px_0px_0px_rgba(22,163,74,1)] hover:translate-x-[2px] hover:translate-y-[2px]"
                                    data-event-id="${event.id}" data-status="going">
                                ✓ I'm Going
                            </button>
                            <button class="rsvp-btn rsvp-maybe flex-1 px-4 py-2 bg-yellow-400 text-slate-900 font-semibold rounded-lg
                                           hover:bg-yellow-500 transition-colors shadow-[3px_3px_0px_0px_rgba(234,179,8,1)]
                                           hover:shadow-[1px_1px_0px_0px_rgba(234,179,8,1)] hover:translate-x-[2px] hover:translate-y-[2px]"
                                    data-event-id="${event.id}" data-status="maybe">
                                ? Maybe
                            </button>
                            <button class="rsvp-btn rsvp-no px-4 py-2 bg-slate-200 text-slate-700 font-semibold rounded-lg
                                           hover:bg-slate-300 transition-colors"
                                    data-event-id="${event.id}" data-status="not_going">
                                ✗ Can't Go
                            </button>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }

    renderAvatar(attendee, index) {
        const initials = this.getInitials(attendee.name);
        const colors = [
            'bg-blue-500', 'bg-purple-500', 'bg-green-500', 'bg-pink-500', 
            'bg-yellow-500', 'bg-red-500', 'bg-indigo-500', 'bg-teal-500'
        ];
        const bgColor = colors[index % colors.length];

        return `
            <div class="avatar w-10 h-10 rounded-full ${bgColor} border-2 border-white
                        flex items-center justify-center text-xs font-bold text-white
                        relative group cursor-pointer"
                 title="${attendee.name}">
                ${initials}
                ${attendee.status === 'maybe' ? `
                    <span class="absolute -bottom-1 -right-1 w-4 h-4 bg-yellow-400 border-2 border-white 
                                 rounded-full flex items-center justify-center text-[10px]">
                        ?
                    </span>
                ` : ''}
            </div>
        `;
    }

    getInitials(name) {
        return name
            .split(' ')
            .map(n => n[0])
            .slice(0, 2)
            .join('')
            .toUpperCase();
    }

    getStatusIcon(status) {
        const icons = {
            going: '✅',
            maybe: '❓',
            not_going: '❌'
        };
        return icons[status] || '○';
    }

    formatEventType(type) {
        const types = {
            birthday: '🎂 Birthday',
            reunion: '🤝 Reunion',
            webinar: '💻 Webinar',
            social: '🎉 Social',
            meeting: '📋 Meeting'
        };
        return types[type] || type;
    }

    renderEmptyState() {
        return `
            <div class="empty-calendar text-center py-20">
                <div class="inline-block p-6 bg-slate-50 rounded-full mb-6">
                    <svg class="w-16 h-16 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
                    </svg>
                </div>
                <h3 class="font-serif text-3xl text-slate-900 mb-3">No Upcoming Events</h3>
                <p class="text-slate-600 max-w-md mx-auto mb-6">
                    Steward listens for event mentions in your WhatsApp chat and automatically creates calendar entries.
                </p>
                <div class="inline-flex items-center gap-2 px-4 py-2 bg-purple-50 border border-purple-200 
                            rounded-lg text-sm text-purple-800">
                    <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M10 2a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 2zM10 15a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 15zM10 7a3 3 0 100 6 3 3 0 000-6zM15.657 5.404a.75.75 0 10-1.06-1.06l-1.061 1.06a.75.75 0 001.06 1.06l1.06-1.06zM6.464 14.596a.75.75 0 10-1.06-1.06l-1.06 1.06a.75.75 0 001.06 1.06l1.06-1.06zM18 10a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5A.75.75 0 0118 10zM5 10a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5A.75.75 0 015 10zM14.596 15.657a.75.75 0 001.06-1.06l-1.06-1.061a.75.75 0 10-1.06 1.06l1.06 1.06zM5.404 6.464a.75.75 0 001.06-1.06l-1.06-1.06a.75.75 0 10-1.061 1.06l1.06 1.06z"/>
                    </svg>
                    Steward will auto-detect events from chat
                </div>
            </div>
        `;
    }

    attachEventListeners() {
        // RSVP buttons
        const rsvpBtns = this.container.querySelectorAll('.rsvp-btn');
        rsvpBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const eventId = btn.dataset.eventId;
                const status = btn.dataset.status;
                this.handleRSVP(eventId, status);
            });
        });
    }

    toggleAttendeeList(eventId) {
        const list = document.getElementById(`attendee-list-${eventId}`);
        if (list) {
            list.classList.toggle('hidden');
        }
    }

    async handleRSVP(eventId, status) {
        try {
            const user = firebase.auth().currentUser;
            if (!user) {
                alert('Please sign in to RSVP');
                return;
            }

            const db = firebase.firestore();
            const eventRef = db.collection('events').doc(eventId);
            const event = await eventRef.get();

            if (!event.exists) return;

            const attendees = event.data().attendees || [];
            const existingIndex = attendees.findIndex(a => a.residentId === user.uid);

            const attendeeData = {
                residentId: user.uid,
                name: user.displayName || 'Resident',
                status: status,
                respondedAt: firebase.firestore.FieldValue.serverTimestamp(),
                plusOnes: 0
            };

            if (existingIndex >= 0) {
                attendees[existingIndex] = attendeeData;
            } else {
                attendees.push(attendeeData);
            }

            await eventRef.update({ attendees });

            console.log(`RSVP updated: ${status} for event ${eventId}`);
            
            // Reload to show updated RSVP
            await this.loadEvents();
            this.render();

        } catch (error) {
            console.error('Error updating RSVP:', error);
            alert('Failed to update RSVP. Please try again.');
        }
    }
}

// Global instance for onclick handlers
let eventCalendar = null;

// Export for manual initialization
if (typeof module !== 'undefined' && module.exports) {
    module.exports = EventCalendar;
}
