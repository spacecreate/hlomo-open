const functions = require('firebase-functions/v1');
const admin = require('firebase-admin');
const axios = require('axios');
const { GoogleGenerativeAI } = require('@google/generative-ai');

if (!admin.apps.length) {
    admin.initializeApp();
}

const db = admin.firestore();

function toEpochMillis(value) {
    if (!value) return null;

    if (typeof value.toDate === 'function') {
        return value.toDate().getTime();
    }

    if (value instanceof Date) {
        return value.getTime();
    }

    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }

    if (typeof value === 'string') {
        const parsed = Date.parse(value);
        return Number.isNaN(parsed) ? null : parsed;
    }

    if (typeof value === 'object' && Number.isFinite(value.seconds)) {
        return Number(value.seconds) * 1000;
    }

    return null;
}

function pickEventEpoch(eventData) {
    const candidates = [
        eventData.eventDate,
        eventData.event_date,
        eventData.date,
        eventData.startAt,
        eventData.startsAt,
        eventData.startTime,
        eventData.start_time,
        eventData.scheduledFor,
        eventData.scheduled_for,
        eventData.timestamp
    ];

    for (const candidate of candidates) {
        const epoch = toEpochMillis(candidate);
        if (epoch) return epoch;
    }

    return null;
}

function summarizeEvents(events) {
    if (!events.length) {
        return 'No approved events are scheduled in the next 24 hours.';
    }

    return events
        .slice(0, 3)
        .map((event, index) => `${index + 1}. ${event.title} at ${new Date(event.epoch).toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg' })}`)
        .join('\n');
}

function sanitizeLedgerText(rawText, fallbackText) {
    const cleaned = String(rawText || '')
        .replace(/```[\s\S]*?```/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    if (!cleaned) return fallbackText;

    const sentences = cleaned
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);

    if (sentences.length <= 4) return cleaned;

    return sentences.slice(0, 4).join(' ');
}

async function gatherMorningMetrics() {
    const [ticketsSnap, eventsSnap, gallerySnap, approvedEventsSnap] = await Promise.all([
        db.collection('tickets_pending').get(),
        db.collection('events_pending').get(),
        db.collection('gallery_pending').get(),
        db.collection('events_approved').get()
    ]);

    const now = Date.now();
    const next24h = now + (24 * 60 * 60 * 1000);

    const approvedEvents = approvedEventsSnap.docs
        .map((doc) => {
            const data = doc.data() || {};
            const epoch = pickEventEpoch(data);
            if (!epoch || epoch < now || epoch > next24h) return null;
            return {
                id: doc.id,
                epoch,
                title: String(data.title || data.name || data.summary || 'Approved Estate Event').trim()
            };
        })
        .filter(Boolean)
        .sort((a, b) => a.epoch - b.epoch);

    return {
        ticketsPending: ticketsSnap.size,
        eventsPending: eventsSnap.size,
        galleryPending: gallerySnap.size,
        totalPending: ticketsSnap.size + eventsSnap.size + gallerySnap.size,
        approvedEvents
    };
}

async function generateMorningLedger(metrics) {
    const geminiApiKey = process.env.GEMINI_API_KEY;
    if (!geminiApiKey) {
        throw new Error('Missing GEMINI_API_KEY');
    }

    const prompt = [
        'You are the Sovereign Steward. Write a concise, professional Morning Ledger for the Estate Admin. Greet them, state the number of pending items in the Triage Vault requiring their attention today, and highlight any approved events happening today. Keep it under 4 sentences. Tone: Crisp, hyper-competent, localized to South Africa.',
        '',
        `tickets_pending: ${metrics.ticketsPending}`,
        `events_pending: ${metrics.eventsPending}`,
        `gallery_pending: ${metrics.galleryPending}`,
        `total_pending: ${metrics.totalPending}`,
        `approved_events_next_24h_count: ${metrics.approvedEvents.length}`,
        `approved_events_next_24h:\n${summarizeEvents(metrics.approvedEvents)}`
    ].join('\n');

    const genAI = new GoogleGenerativeAI(geminiApiKey);
    const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-2.5-flash' });

    const result = await model.generateContent([{ text: prompt }]);
    const text = result && result.response && typeof result.response.text === 'function'
        ? result.response.text()
        : '';

    const fallback = `Good morning. The Triage Vault currently has ${metrics.totalPending} pending item(s) requiring review. Approved events in the next 24 hours: ${metrics.approvedEvents.length}. Proceed with first-priority queue clearance.`;
    return sanitizeLedgerText(text, fallback);
}

async function sendMorningLedgerToAdmin(ledgerText) {
    const adminWhatsAppNumber = process.env.ADMIN_WHATSAPP_NUMBER;
    const systemPhoneId = process.env.SYSTEM_PHONE_ID;
    const metaAccessToken = process.env.META_ACCESS_TOKEN;

    if (!adminWhatsAppNumber) {
        throw new Error('Missing ADMIN_WHATSAPP_NUMBER');
    }
    if (!systemPhoneId) {
        throw new Error('Missing SYSTEM_PHONE_ID');
    }
    if (!metaAccessToken) {
        throw new Error('Missing META_ACCESS_TOKEN');
    }

    await axios.post(
        `https://graph.facebook.com/v18.0/${systemPhoneId}/messages`,
        {
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: adminWhatsAppNumber,
            type: 'text',
            text: {
                preview_url: false,
                body: ledgerText
            }
        },
        {
            headers: {
                Authorization: `Bearer ${metaAccessToken}`
            },
            timeout: 30000
        }
    );
}

exports.morningLedgerPulse = functions.pubsub
    .schedule('0 8 * * *')
    .timeZone('Africa/Johannesburg')
    .onRun(async () => {
        try {
            const metrics = await gatherMorningMetrics();
            const ledgerText = await generateMorningLedger(metrics);
            await sendMorningLedgerToAdmin(ledgerText);

            console.log('✅ Morning Ledger dispatched successfully.', {
                totalPending: metrics.totalPending,
                approvedEvents: metrics.approvedEvents.length
            });
        } catch (error) {
            console.error('❌ morningLedgerPulse failed:', error.message || error);
        }

        return null;
    });
