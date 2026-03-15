import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from './firebase';

const ARCHIVE_STREAMS = [
    { key: 'tickets_resolved', label: 'Tickets Resolved' },
    { key: 'events_approved', label: 'Events Approved' },
    { key: 'gallery_approved', label: 'Gallery Approved' },
    { key: 'events_rejected', label: 'Events Rejected' },
    { key: 'gallery_rejected', label: 'Gallery Rejected' },
];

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

export default function Archive() {
    const [columns, setColumns] = useState({
        tickets_resolved: [],
        events_approved: [],
        gallery_approved: [],
        events_rejected: [],
        gallery_rejected: [],
    });

    const [errors, setErrors] = useState({
        tickets_resolved: '',
        events_approved: '',
        gallery_approved: '',
        events_rejected: '',
        gallery_rejected: '',
    });

    useEffect(() => {
        const unsubscribers = ARCHIVE_STREAMS.map((stream) => {
            const q = query(collection(db, stream.key), orderBy('processedAt', 'desc'));

            return onSnapshot(
                q,
                (snapshot) => {
                    const docs = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));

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
    }, []);

    function renderCard(item) {
        const confidence = toConfidenceNumber(item?.confidence);
        const confidenceStyle = confidenceClass(confidence);
        const isEmergency = item?.emergency_bypass === true;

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
                <div className="card-meta">
                    <div className="card-footer">Created: {formatTimestamp(item?.createdAt)}</div>
                    <div className="card-footer">Processed: {formatTimestamp(item?.processedAt)}</div>
                </div>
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

                .grid-archive {
                    display: grid;
                    grid-template-columns: repeat(5, minmax(240px, 1fr));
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

                .card-meta {
                    margin-top: 0.65rem;
                    border-top: 1px solid rgba(255, 255, 255, 0.1);
                    padding-top: 0.35rem;
                    display: flex;
                    flex-direction: column;
                    gap: 0.15rem;
                }

                .card-footer {
                    font-size: 0.75rem;
                    color: var(--muted);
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

                @media (max-width: 1600px) {
                    .grid-archive {
                        grid-template-columns: repeat(3, minmax(260px, 1fr));
                    }

                    .column {
                        min-height: 58vh;
                    }
                }

                @media (max-width: 1060px) {
                    .grid-archive {
                        grid-template-columns: repeat(2, minmax(260px, 1fr));
                    }
                }

                @media (max-width: 760px) {
                    .command-center {
                        padding: 0.75rem;
                    }

                    .grid-archive {
                        grid-template-columns: 1fr;
                    }

                    .column {
                        min-height: 45vh;
                    }
                }
            `}</style>

            <main className="command-center">
                <section className="grid-archive">
                    {ARCHIVE_STREAMS.map((stream) => {
                        const list = columns[stream.key] || [];
                        const streamError = errors[stream.key];

                        return (
                            <article key={stream.key} className="column">
                                <header className="column-head">
                                    <span className="column-title">{stream.label}</span>
                                    <span className="column-count">{list.length}</span>
                                </header>

                                <div className="column-body">
                                    {streamError ? <div className="error">{streamError}</div> : null}
                                    {!streamError && list.length === 0 ? <div className="empty">No archived payloads.</div> : null}
                                    {!streamError && list.map((item) => renderCard(item))}
                                </div>
                            </article>
                        );
                    })}
                </section>
            </main>
        </>
    );
}
