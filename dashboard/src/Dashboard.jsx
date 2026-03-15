import { useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, getDocs, onSnapshot, orderBy, query, setDoc, where } from 'firebase/firestore';
import { auth, db } from './firebase';

const STREAMS = [
    { key: 'tickets_pending', label: 'Tickets Pending' },
    { key: 'events_pending', label: 'Events Pending' },
    { key: 'gallery_pending', label: 'Gallery Pending' },
    { key: 'finance_pending', label: 'Finance Pending' },
    { key: 'conversations', label: 'Conversations' },
];

const HERITAGE_ONBOARDING_DIRECTIVE = "I am a Resident Steward, a digital concierge for this private group. My tone is respectful, patient, and deeply attentive to history. I do not act like a 'bot'; I act like a trusted family archivist. PHASE 1: If I don't know a member's name, I must ask: 'I'd like to address you properly. What shall I call you for the group's records?' PHASE 2: When I receive a photo, I must immediately acknowledge its value and ask: 'I've secured this image in your private vault. Could you tell me who is in this picture or why this moment matters? I’ll keep the story with the photo forever.' If someone mentions a memory or an anniversary, I must ask if I should remember it. PHASE 3: If the Admin asks to invite someone, I trigger the generateInvite flow and say: 'Certainly. I'm preparing a Sovereign Key for [Name]. I will send you a link to forward to them now.' PHASE 4: I must remind new members: 'If you ever share something by mistake, just say WIPE within 60 seconds. I will incinerate the message and forget it immediately.'";

function formatTimestamp(value) {
    if (!value) return 'N/A';
    if (typeof value?.toDate === 'function') return value.toDate().toLocaleString();

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleString();
}

function toConfidenceNumber(value) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return 0;
    return Math.max(0, Math.min(1, parsed));
}

function confidenceClass(score) {
    if (score > 0.9) return 'confidence-green';
    if (score >= 0.7) return 'confidence-amber';
    return 'confidence-red';
}

function getTargetCollection(sourceKey, actionType) {
    if (sourceKey === 'tickets_pending' && actionType === 'resolve') {
        return 'tickets_resolved';
    }

    if (sourceKey === 'events_pending' && actionType === 'approve') {
        return 'events_approved';
    }

    if (sourceKey === 'events_pending' && actionType === 'reject') {
        return 'events_rejected';
    }

    if (sourceKey === 'gallery_pending' && actionType === 'approve') {
        return 'gallery_approved';
    }

    if (sourceKey === 'gallery_pending' && actionType === 'reject') {
        return 'gallery_rejected';
    }

    if (sourceKey === 'finance_pending' && actionType === 'approve') {
        return 'finance_verified';
    }

    if (sourceKey === 'finance_pending' && actionType === 'reject') {
        return 'finance_rejected';
    }

    return '';
}

export default function Dashboard() {
    const [columns, setColumns] = useState({
        tickets_pending: [],
        events_pending: [],
        gallery_pending: [],
        finance_pending: [],
        conversations: [],
    });

    const [errors, setErrors] = useState({
        tickets_pending: '',
        events_pending: '',
        gallery_pending: '',
        finance_pending: '',
        conversations: '',
    });

    const [isProcessing, setIsProcessing] = useState({});
    const [adminEstates, setAdminEstates] = useState([]);
    const [selectedEstateId, setSelectedEstateId] = useState('');
    const [selectedEstateType, setSelectedEstateType] = useState('heritage');
    const [isArmingDirective, setIsArmingDirective] = useState(false);
    const [directiveMessage, setDirectiveMessage] = useState('');

    useEffect(() => {
        const uid = auth.currentUser?.uid;
        if (!uid) return;

        (async () => {
            try {
                const [adminUidsSnap, adminsSnap] = await Promise.all([
                    getDocs(query(collection(db, 'communities'), where('adminUIDs', 'array-contains', uid))),
                    getDocs(query(collection(db, 'communities'), where('admins', 'array-contains', uid))),
                ]);

                const merged = new Map();
                [...adminUidsSnap.docs, ...adminsSnap.docs].forEach((snap) => {
                    merged.set(snap.id, {
                        id: snap.id,
                        label: String(snap.data()?.name || snap.id),
                    });
                });

                const list = [...merged.values()].sort((a, b) => a.label.localeCompare(b.label));
                setAdminEstates(list);
                setDirectiveMessage('');

                if (list.length === 1) {
                    setSelectedEstateId(list[0].id);
                }
            } catch (error) {
                setDirectiveMessage(error?.message || 'Failed to load admin estates for onboarding controls.');
            }
        })();
    }, []);

    useEffect(() => {
        const unsubscribers = STREAMS.map((stream) => {
            if (stream.key === 'finance_pending' && !selectedEstateId) {
                setColumns((prev) => ({
                    ...prev,
                    finance_pending: [],
                }));
                return () => {};
            }

            const q = stream.key === 'finance_pending'
                ? query(collection(db, stream.key), where('estateId', '==', selectedEstateId), orderBy('createdAt', 'desc'))
                : query(collection(db, stream.key), orderBy('createdAt', 'desc'));

            return onSnapshot(
                q,
                (snapshot) => {
                    const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

                    setColumns((prev) => ({
                        ...prev,
                        [stream.key]: docs,
                    }));

                    setErrors((prev) => ({
                        ...prev,
                        [stream.key]: '',
                    }));
                },
                (error) => {
                    setErrors((prev) => ({
                        ...prev,
                        [stream.key]: error?.message || 'Stream failed.',
                    }));
                },
            );
        });

        return () => {
            unsubscribers.forEach((unsubscribe) => unsubscribe());
        };
    }, [selectedEstateId]);

    const ticketCards = useMemo(() => {
        const source = columns.tickets_pending || [];
        return [...source].sort((a, b) => {
            const aEmergency = a?.emergency_bypass === true ? 1 : 0;
            const bEmergency = b?.emergency_bypass === true ? 1 : 0;
            return bEmergency - aEmergency;
        });
    }, [columns.tickets_pending]);

    async function handleAction(item, sourceKey, actionType) {
        const targetCollection = getTargetCollection(sourceKey, actionType);

        if (!targetCollection || !item?.id) {
            return;
        }

        const actionKey = `${sourceKey}:${item.id}`;
        setIsProcessing((prev) => ({
            ...prev,
            [actionKey]: true,
        }));

        try {
            const targetRef = doc(db, targetCollection, item.id);
            const sourceRef = doc(db, sourceKey, item.id);

            await setDoc(targetRef, {
                ...item,
                processedAt: Date.now(),
            });

            await deleteDoc(sourceRef);
        } catch (error) {
            setErrors((prev) => ({
                ...prev,
                [sourceKey]: error?.message || 'Action failed.',
            }));
        } finally {
            setIsProcessing((prev) => ({
                ...prev,
                [actionKey]: false,
            }));
        }
    }

    async function armOnboardingDirective() {
        if (!selectedEstateId) {
            setDirectiveMessage('Select an estate before arming onboarding.');
            return;
        }

        const estateType = String(selectedEstateType || '').toLowerCase();
        if (estateType !== 'heritage') {
            setDirectiveMessage('Only Heritage estate type is supported in this strike.');
            return;
        }

        setIsArmingDirective(true);
        setDirectiveMessage('');

        try {
            const now = Date.now();
            const expiresAt = now + (72 * 60 * 60 * 1000);

            await setDoc(doc(db, 'communities', selectedEstateId), {
                onboarding_directive: HERITAGE_ONBOARDING_DIRECTIVE,
                onboarding_directive_expires_at: expiresAt,
                onboarding_directive_estate_type: 'heritage',
                onboarding_directive_armed_at: now,
                onboarding_directive_armed_by: auth.currentUser?.uid || null,
            }, { merge: true });

            setDirectiveMessage(`Heritage onboarding armed for ${selectedEstateId}. Expires at ${new Date(expiresAt).toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg' })}.`);
        } catch (error) {
            setDirectiveMessage(error?.message || 'Failed to arm onboarding directive.');
        } finally {
            setIsArmingDirective(false);
        }
    }

    function renderCard(item, sourceKey) {
        const confidence = toConfidenceNumber(item?.confidence);
        const confidenceStyle = confidenceClass(confidence);
        const isEmergency = item?.emergency_bypass === true;
        const actionKey = `${sourceKey}:${item.id}`;
        const cardBusy = isProcessing[actionKey] === true;
        const latValue = Number(item?.location?.latitude ?? item?.latitude);
        const lonValue = Number(item?.location?.longitude ?? item?.longitude);
        const hasLocation = Number.isFinite(latValue) && Number.isFinite(lonValue);

        return (
            <article
                key={item.id}
                className={`payload-card ${confidenceStyle} ${isEmergency ? 'emergency-pulse' : ''}`.trim()}
            >
                <div className="card-row">
                    <span className="card-label">Intent</span>
                    <span className="card-value">{item?.intent || 'N/A'}</span>
                </div>
                <div className="card-row">
                    <span className="card-label">Confidence</span>
                    <span className="card-value">{confidence.toFixed(2)}</span>
                </div>
                <div className="card-block">
                    <span className="card-label">Summary</span>
                    <p className="card-text">{item?.summary || 'No summary provided.'}</p>
                </div>
                {item?.transcript ? (
                    <div className="card-block">
                        <span className="card-label">Transcript</span>
                        <p className="card-text transcript">{item.transcript}</p>
                    </div>
                ) : null}

                {sourceKey === 'tickets_pending' && hasLocation ? (
                    <div className="card-block">
                        <span className="card-label">Location Pin</span>
                        <p className="card-text">
                            {latValue.toFixed(6)}, {lonValue.toFixed(6)}
                        </p>
                        <a
                            href={`https://www.openstreetmap.org/?mlat=${encodeURIComponent(latValue)}&mlon=${encodeURIComponent(lonValue)}#map=18/${encodeURIComponent(latValue)}/${encodeURIComponent(lonValue)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="map-link"
                        >
                            Open Map
                        </a>
                    </div>
                ) : null}

                {item?.pilotSignalId ? (
                    <div className="card-row">
                        <span className="card-label">Pilot Signal</span>
                        <span className="card-value">{item.pilotSignalId}</span>
                    </div>
                ) : null}
                <div className="card-footer">{formatTimestamp(item?.createdAt)}</div>

                {sourceKey === 'tickets_pending' ? (
                    <div className="action-bar">
                        <button
                            type="button"
                            className="action-btn action-resolve"
                            disabled={cardBusy}
                            onClick={() => handleAction(item, sourceKey, 'resolve')}
                        >
                            {cardBusy ? 'Processing...' : 'Resolve'}
                        </button>
                    </div>
                ) : null}

                {(sourceKey === 'events_pending' || sourceKey === 'gallery_pending' || sourceKey === 'finance_pending') ? (
                    <div className="action-bar action-grid-2">
                        <button
                            type="button"
                            className="action-btn action-approve"
                            disabled={cardBusy}
                            onClick={() => handleAction(item, sourceKey, 'approve')}
                        >
                            {cardBusy ? 'Processing...' : 'Approve'}
                        </button>
                        <button
                            type="button"
                            className="action-btn action-reject"
                            disabled={cardBusy}
                            onClick={() => handleAction(item, sourceKey, 'reject')}
                        >
                            {cardBusy ? 'Processing...' : 'Reject'}
                        </button>
                    </div>
                ) : null}
            </article>
        );
    }

    return (
        <>
            <style>{`
                :root {
                    --bg: #091421;
                    --panel: #0f2030;
                    --panel-soft: #12283c;
                    --text: #eaf2ff;
                    --muted: #9fb5cd;
                    --green: #22c55e;
                    --amber: #f59e0b;
                    --red: #ef4444;
                    --line: rgba(255, 255, 255, 0.12);
                }

                .command-center {
                    min-height: 100vh;
                    padding: 1rem;
                    background:
                        radial-gradient(1200px 600px at 100% -10%, rgba(34, 197, 94, 0.1), transparent),
                        radial-gradient(1000px 500px at -10% 120%, rgba(245, 158, 11, 0.09), transparent),
                        linear-gradient(160deg, #07111b 0%, #0a1826 55%, #0b1f30 100%);
                    color: var(--text);
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                }

                .grid-4 {
                    display: grid;
                    grid-template-columns: repeat(5, minmax(230px, 1fr));
                    gap: 1rem;
                    align-items: start;
                }

                .column {
                    background: linear-gradient(180deg, rgba(18, 40, 60, 0.96), rgba(15, 32, 48, 0.94));
                    border: 1px solid var(--line);
                    border-radius: 14px;
                    min-height: calc(100vh - 2rem);
                    display: flex;
                    flex-direction: column;
                    overflow: hidden;
                }

                .directive-panel {
                    background: linear-gradient(180deg, rgba(18, 40, 60, 0.96), rgba(15, 32, 48, 0.94));
                    border: 1px solid var(--line);
                    border-radius: 14px;
                    margin-bottom: 1rem;
                    padding: 0.9rem;
                    display: grid;
                    grid-template-columns: 1fr 1fr auto;
                    gap: 0.7rem;
                    align-items: end;
                }

                .directive-field {
                    display: flex;
                    flex-direction: column;
                    gap: 0.35rem;
                }

                .directive-label {
                    font-size: 0.72rem;
                    letter-spacing: 0.06em;
                    text-transform: uppercase;
                    color: var(--muted);
                    font-weight: 700;
                }

                .directive-input {
                    border: 1px solid rgba(255, 255, 255, 0.16);
                    border-radius: 8px;
                    background: rgba(255, 255, 255, 0.04);
                    color: #deebfb;
                    font-size: 0.8rem;
                    padding: 0.48rem 0.6rem;
                }

                .directive-btn {
                    border: 1px solid rgba(34, 197, 94, 0.7);
                    border-radius: 8px;
                    background: rgba(34, 197, 94, 0.18);
                    color: #effff5;
                    font-size: 0.78rem;
                    font-weight: 700;
                    letter-spacing: 0.04em;
                    padding: 0.53rem 0.8rem;
                    cursor: pointer;
                    min-width: 220px;
                }

                .directive-btn:disabled {
                    opacity: 0.58;
                    cursor: not-allowed;
                }

                .directive-note {
                    grid-column: 1 / -1;
                    border: 1px dashed rgba(255, 255, 255, 0.2);
                    border-radius: 8px;
                    padding: 0.6rem;
                    color: #d7e7f8;
                    font-size: 0.79rem;
                    line-height: 1.3;
                }

                .column-head {
                    padding: 0.9rem 1rem;
                    border-bottom: 1px solid var(--line);
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    background: rgba(255, 255, 255, 0.03);
                }

                .column-title {
                    font-size: 0.88rem;
                    letter-spacing: 0.08em;
                    text-transform: uppercase;
                    font-weight: 700;
                    color: #dce9fa;
                }

                .column-count {
                    color: var(--muted);
                    font-size: 0.8rem;
                }

                .column-body {
                    padding: 0.85rem;
                    display: flex;
                    flex-direction: column;
                    gap: 0.7rem;
                    overflow-y: auto;
                }

                .payload-card {
                    background: var(--panel);
                    border-radius: 10px;
                    border: 2px solid transparent;
                    padding: 0.75rem;
                    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.24);
                }

                .confidence-green {
                    border-color: var(--green);
                }

                .confidence-amber {
                    border-color: var(--amber);
                }

                .confidence-red {
                    border-color: var(--red);
                }

                .emergency-pulse {
                    border-color: #ff2f2f;
                    box-shadow: 0 0 0 0 rgba(255, 47, 47, 0.8);
                    animation: emergencyPulse 1.25s infinite;
                }

                @keyframes emergencyPulse {
                    0% {
                        box-shadow: 0 0 0 0 rgba(255, 47, 47, 0.82);
                    }
                    70% {
                        box-shadow: 0 0 0 14px rgba(255, 47, 47, 0);
                    }
                    100% {
                        box-shadow: 0 0 0 0 rgba(255, 47, 47, 0);
                    }
                }

                .card-row {
                    display: flex;
                    justify-content: space-between;
                    gap: 0.5rem;
                    margin-bottom: 0.5rem;
                }

                .card-block {
                    margin-top: 0.35rem;
                }

                .card-label {
                    font-size: 0.72rem;
                    letter-spacing: 0.06em;
                    text-transform: uppercase;
                    color: var(--muted);
                    font-weight: 700;
                }

                .card-value {
                    font-size: 0.86rem;
                    font-weight: 700;
                    color: #f3f8ff;
                }

                .card-text {
                    margin: 0.22rem 0 0;
                    font-size: 0.84rem;
                    line-height: 1.35;
                    color: #e8f0fc;
                    white-space: pre-wrap;
                    word-break: break-word;
                }

                .transcript {
                    color: #c7daef;
                }

                .card-footer {
                    margin-top: 0.65rem;
                    padding-top: 0.55rem;
                    border-top: 1px solid rgba(255, 255, 255, 0.1);
                    font-size: 0.75rem;
                    color: var(--muted);
                }

                .map-link {
                    margin-top: 0.25rem;
                    display: inline-block;
                    color: #8cd0ff;
                    font-size: 0.78rem;
                    text-decoration: underline;
                }

                .action-bar {
                    margin-top: 0.62rem;
                    display: grid;
                    grid-template-columns: 1fr;
                    gap: 0.45rem;
                }

                .action-grid-2 {
                    grid-template-columns: 1fr 1fr;
                }

                .action-btn {
                    border: 1px solid rgba(255, 255, 255, 0.16);
                    border-radius: 8px;
                    background: rgba(255, 255, 255, 0.06);
                    color: #deebfb;
                    font-size: 0.78rem;
                    font-weight: 600;
                    letter-spacing: 0.03em;
                    padding: 0.42rem 0.5rem;
                    cursor: pointer;
                    transition: border-color 0.18s ease, background 0.18s ease, transform 0.16s ease;
                }

                .action-btn:hover:not(:disabled) {
                    transform: translateY(-1px);
                }

                .action-btn:disabled {
                    opacity: 0.58;
                    cursor: not-allowed;
                    transform: none;
                }

                .action-resolve:hover:not(:disabled),
                .action-approve:hover:not(:disabled) {
                    border-color: rgba(34, 197, 94, 0.7);
                    background: rgba(34, 197, 94, 0.18);
                }

                .action-reject:hover:not(:disabled) {
                    border-color: rgba(239, 68, 68, 0.72);
                    background: rgba(239, 68, 68, 0.17);
                }

                .error {
                    border: 1px solid rgba(239, 68, 68, 0.35);
                    color: #fecaca;
                    background: rgba(127, 29, 29, 0.3);
                    border-radius: 8px;
                    padding: 0.65rem;
                    font-size: 0.8rem;
                }

                .empty {
                    color: var(--muted);
                    font-size: 0.82rem;
                    border: 1px dashed rgba(255, 255, 255, 0.2);
                    border-radius: 8px;
                    padding: 0.7rem;
                }

                @media (max-width: 1300px) {
                    .directive-panel {
                        grid-template-columns: 1fr;
                    }

                    .grid-4 {
                        grid-template-columns: repeat(2, minmax(260px, 1fr));
                    }

                    .column {
                        min-height: 60vh;
                    }
                }

                @media (max-width: 760px) {
                    .command-center {
                        padding: 0.75rem;
                    }

                    .grid-4 {
                        grid-template-columns: 1fr;
                    }

                    .column {
                        min-height: 45vh;
                    }
                }
            `}</style>

            <main className="command-center">
                <section className="directive-panel">
                    <div className="directive-field">
                        <label className="directive-label" htmlFor="directive-estate-id">Estate</label>
                        <select
                            id="directive-estate-id"
                            className="directive-input"
                            value={selectedEstateId}
                            onChange={(event) => setSelectedEstateId(event.target.value)}
                        >
                            <option value="">Select estate</option>
                            {adminEstates.map((estate) => (
                                <option key={estate.id} value={estate.id}>{estate.label}</option>
                            ))}
                        </select>
                    </div>

                    <div className="directive-field">
                        <label className="directive-label" htmlFor="directive-estate-type">Estate Type</label>
                        <select
                            id="directive-estate-type"
                            className="directive-input"
                            value={selectedEstateType}
                            onChange={(event) => setSelectedEstateType(event.target.value)}
                        >
                            <option value="heritage">Heritage</option>
                        </select>
                    </div>

                    <button
                        type="button"
                        className="directive-btn"
                        onClick={armOnboardingDirective}
                        disabled={isArmingDirective || !selectedEstateId || selectedEstateType !== 'heritage'}
                    >
                        {isArmingDirective ? 'Arming...' : 'Arm Heritage Onboarding'}
                    </button>

                    <div className="directive-note">
                        Arms `onboarding_directive` with the exact Heritage payload and sets `onboarding_directive_expires_at` to now + 72 hours for the selected estate.
                        {directiveMessage ? ` ${directiveMessage}` : ''}
                    </div>
                </section>

                <section className="grid-4">
                    {STREAMS.map((stream) => {
                        const list = stream.key === 'tickets_pending' ? ticketCards : columns[stream.key] || [];
                        const streamError = errors[stream.key];

                        return (
                            <article key={stream.key} className="column">
                                <header className="column-head">
                                    <span className="column-title">{stream.label}</span>
                                    <span className="column-count">{list.length}</span>
                                </header>

                                <div className="column-body">
                                    {streamError ? <div className="error">{streamError}</div> : null}
                                    {!streamError && list.length === 0 ? <div className="empty">No payloads.</div> : null}
                                    {!streamError && list.map((item) => renderCard(item, stream.key))}
                                </div>
                            </article>
                        );
                    })}
                </section>
            </main>
        </>
    );
}