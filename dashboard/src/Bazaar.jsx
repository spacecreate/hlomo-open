import { useEffect, useMemo, useState } from 'react';
import { auth, db } from './firebase';
import { collection, deleteDoc, doc, getDocs, onSnapshot, orderBy, query, setDoc, where } from 'firebase/firestore';

function formatTimestamp(value) {
  if (!value) return 'N/A';
  if (typeof value?.toDate === 'function') return value.toDate().toLocaleString();
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleString();
}

function formatPrice(value) {
  if (value === null || value === undefined || value === '') return 'Price not specified';
  const raw = String(value).trim();
  const numeric = Number(raw.replace(/[^\d.-]/g, ''));
  if (!Number.isFinite(numeric)) return raw;
  return `R${numeric.toLocaleString('en-ZA')}`;
}

export default function Bazaar() {
  const [items, setItems] = useState([]);
  const [liveItems, setLiveItems] = useState([]);
  const [adminEstates, setAdminEstates] = useState([]);
  const [selectedEstateId, setSelectedEstateId] = useState('');
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState({});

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
        setError('');

        if (list.length === 1) {
          setSelectedEstateId(list[0].id);
        }
      } catch (loadError) {
        setError(loadError?.message || 'Failed to load estate selector.');
      }
    })();
  }, []);

  useEffect(() => {
    if (!selectedEstateId) {
      setItems([]);
      setLiveItems([]);
      return () => {};
    }

    const pendingQuery = query(
      collection(db, 'catalogue_pending'),
      where('estateId', '==', selectedEstateId),
      orderBy('createdAt', 'desc')
    );
    const liveQuery = query(
      collection(db, 'estates', selectedEstateId, 'bazaar'),
      where('estateId', '==', selectedEstateId),
      orderBy('createdAt', 'desc')
    );

    const unsubscribePending = onSnapshot(
      pendingQuery,
      (snapshot) => {
        setItems(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
        setError('');
      },
      (streamError) => {
        setError(streamError?.message || 'Bazaar pending stream failed.');
      }
    );

    const unsubscribeLive = onSnapshot(
      liveQuery,
      (snapshot) => {
        setLiveItems(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
        setError('');
      },
      (streamError) => {
        setError(streamError?.message || 'Bazaar live stream failed.');
      }
    );

    return () => {
      unsubscribePending();
      unsubscribeLive();
    };
  }, [selectedEstateId]);

  const totalPending = useMemo(() => items.length, [items]);
  const totalLive = useMemo(() => liveItems.length, [liveItems]);

  async function handleDecision(item, decision) {
    if (!selectedEstateId) {
      setError('Select an estate before processing Bazaar submissions.');
      return;
    }

    const actionKey = item.id;
    setIsProcessing((prev) => ({ ...prev, [actionKey]: true }));

    try {
      const targetCollection = decision === 'approve' ? 'catalogue_approved' : 'catalogue_rejected';
      const targetRef = doc(db, targetCollection, item.id);
      const sourceRef = doc(db, 'catalogue_pending', item.id);
      const estateId = String(item?.estateId || selectedEstateId);
      const now = Date.now();

      await setDoc(targetRef, {
        ...item,
        estateId,
        processedAt: now,
        decision,
      });
      await deleteDoc(sourceRef);

      if (decision === 'approve') {
        const liveRef = doc(db, 'estates', estateId, 'bazaar', item.id);
        await setDoc(liveRef, {
          ...item,
          estateId,
          decision: 'approve',
          approvedAt: now,
          createdAt: Number(item?.createdAt || now),
        }, { merge: true });
      }

    } catch (actionError) {
      setError(actionError?.message || 'Action failed.');
    } finally {
      setIsProcessing((prev) => ({ ...prev, [actionKey]: false }));
    }
  }

  function renderCard(item) {
    const actionKey = item.id;
    const busy = isProcessing[actionKey] === true;

    return (
      <article key={item.id} className="bazaar-card">
        <header className="bazaar-card-head">
          <span className="chip">Catalogue Submission</span>
          <span className="stamp">{formatTimestamp(item?.createdAt)}</span>
        </header>

        <div className="hero-metrics">
          <div className="metric-block">
            <span className="metric-label">Item</span>
            <h2 className="metric-item">{item?.item_name || 'Unnamed Item'}</h2>
          </div>
          <div className="metric-block price-block">
            <span className="metric-label">Price</span>
            <p className="metric-price">{formatPrice(item?.price)}</p>
          </div>
        </div>

        {item?.summary ? (
          <section className="text-block">
            <span className="metric-label">Summary</span>
            <p>{item.summary}</p>
          </section>
        ) : null}

        {item?.caption ? (
          <section className="text-block">
            <span className="metric-label">Caption</span>
            <p>{item.caption}</p>
          </section>
        ) : null}

        <div className="action-row">
          <button
            type="button"
            className="action-btn approve"
            disabled={busy}
            onClick={() => handleDecision(item, 'approve')}
          >
            {busy ? 'Processing...' : 'Approve'}
          </button>
          <button
            type="button"
            className="action-btn reject"
            disabled={busy}
            onClick={() => handleDecision(item, 'reject')}
          >
            {busy ? 'Processing...' : 'Reject'}
          </button>
        </div>
      </article>
    );
  }

  function renderLiveCard(item) {
    return (
      <article key={`live-${item.id}`} className="bazaar-card live-card">
        <header className="bazaar-card-head">
          <span className="chip">Live Bazaar Item</span>
          <span className="stamp">{formatTimestamp(item?.approvedAt || item?.createdAt)}</span>
        </header>

        <div className="hero-metrics">
          <div className="metric-block">
            <span className="metric-label">Item</span>
            <h2 className="metric-item">{item?.item_name || 'Unnamed Item'}</h2>
          </div>
          <div className="metric-block price-block">
            <span className="metric-label">Price</span>
            <p className="metric-price">{formatPrice(item?.price)}</p>
          </div>
        </div>

        {item?.summary ? (
          <section className="text-block">
            <span className="metric-label">Summary</span>
            <p>{item.summary}</p>
          </section>
        ) : null}
      </article>
    );
  }

  return (
    <>
      <style>{`
        .bazaar-stage {
          min-height: 100vh;
          padding: 1rem;
          background:
            radial-gradient(1200px 600px at 100% -10%, rgba(34, 197, 94, 0.1), transparent),
            radial-gradient(1000px 500px at -10% 120%, rgba(245, 158, 11, 0.08), transparent),
            linear-gradient(160deg, #07111b 0%, #0a1826 55%, #0b1f30 100%);
          color: #eaf2ff;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        }

        .bazaar-shell {
          max-width: 1080px;
          margin: 0 auto;
          background: linear-gradient(180deg, rgba(18, 40, 60, 0.96), rgba(15, 32, 48, 0.94));
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 14px;
          overflow: hidden;
        }

        .bazaar-head {
          padding: 0.9rem 1rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.12);
          display: flex;
          justify-content: space-between;
          align-items: center;
          background: rgba(255, 255, 255, 0.03);
        }

        .estate-selector {
          width: min(320px, 100%);
          background: #0e2236;
          color: #dce9fa;
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 8px;
          padding: 0.42rem 0.55rem;
          font-size: 0.82rem;
        }

        .bazaar-title {
          font-size: 0.9rem;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          font-weight: 700;
          color: #dce9fa;
        }

        .bazaar-count {
          color: #9fb5cd;
          font-size: 0.82rem;
        }

        .queue-label {
          margin: 0;
          color: #9fb5cd;
          font-size: 0.78rem;
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }

        .section-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: 0.2rem;
        }

        .live-card {
          border-left-color: #38bdf8;
        }

        .bazaar-body {
          padding: 0.95rem;
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
        }

        .bazaar-card {
          background: #0f2030;
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-left: 4px solid #22c55e;
          border-radius: 10px;
          padding: 0.85rem;
          box-shadow: 0 6px 16px rgba(0, 0, 0, 0.24);
        }

        .bazaar-card-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 0.75rem;
          margin-bottom: 0.75rem;
        }

        .chip {
          font-size: 0.72rem;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #bfead2;
          border: 1px solid rgba(34, 197, 94, 0.45);
          border-radius: 999px;
          padding: 0.2rem 0.5rem;
        }

        .stamp {
          color: #9fb5cd;
          font-size: 0.78rem;
        }

        .hero-metrics {
          display: grid;
          grid-template-columns: 1fr auto;
          gap: 1rem;
          align-items: end;
          margin-bottom: 0.65rem;
        }

        .metric-label {
          display: inline-block;
          font-size: 0.72rem;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #9fb5cd;
          font-weight: 700;
          margin-bottom: 0.15rem;
        }

        .metric-item {
          margin: 0;
          font-size: 1.15rem;
          line-height: 1.2;
          color: #f3f8ff;
        }

        .price-block {
          text-align: right;
        }

        .metric-price {
          margin: 0;
          font-size: 1.05rem;
          color: #34d399;
          font-weight: 800;
        }

        .text-block p {
          margin: 0.2rem 0 0.45rem;
          color: #d5e5f8;
          font-size: 0.88rem;
          line-height: 1.35;
        }

        .action-row {
          margin-top: 0.7rem;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.55rem;
        }

        .action-btn {
          border: none;
          border-radius: 8px;
          padding: 0.52rem 0.7rem;
          font-weight: 700;
          font-size: 0.82rem;
          cursor: pointer;
        }

        .action-btn:disabled {
          opacity: 0.72;
          cursor: not-allowed;
        }

        .approve {
          background: #22c55e;
          color: #052012;
        }

        .reject {
          background: #ef4444;
          color: #fff;
        }

        .empty-note,
        .error-note {
          color: #9fb5cd;
          font-size: 0.9rem;
          padding: 0.65rem 0.2rem 0.25rem;
        }

        .error-note {
          color: #fca5a5;
        }

        @media (max-width: 720px) {
          .bazaar-head {
            flex-direction: column;
            align-items: stretch;
            gap: 0.6rem;
          }

          .hero-metrics {
            grid-template-columns: 1fr;
          }

          .price-block {
            text-align: left;
          }
        }
      `}</style>

      <section className="bazaar-stage">
        <div className="bazaar-shell">
          <header className="bazaar-head">
            <h1 className="bazaar-title">Bazaar Command Desk</h1>
            <select
              className="estate-selector"
              value={selectedEstateId}
              onChange={(event) => setSelectedEstateId(event.target.value)}
            >
              <option value="">Select Estate</option>
              {adminEstates.map((estate) => (
                <option key={estate.id} value={estate.id}>
                  {estate.label}
                </option>
              ))}
            </select>
          </header>

          <div className="bazaar-body">
            {error ? <p className="error-note">{error}</p> : null}
            {!error && !selectedEstateId ? <p className="empty-note">Select an estate above to load Bazaar queues.</p> : null}

            {selectedEstateId ? (
              <>
                <div className="section-head">
                  <p className="queue-label">Pending Submissions</p>
                  <span className="bazaar-count">{totalPending} pending</span>
                </div>
                {!error && items.length === 0 ? <p className="empty-note">No catalogue submissions pending for this estate.</p> : null}
                {!error && items.map((item) => renderCard(item))}

                <div className="section-head">
                  <p className="queue-label">Live Estate Bazaar</p>
                  <span className="bazaar-count">{totalLive} live</span>
                </div>
                {!error && liveItems.length === 0 ? <p className="empty-note">No live Bazaar items found for this estate.</p> : null}
                {!error && liveItems.map((item) => renderLiveCard(item))}
              </>
            ) : null}
          </div>
        </div>
      </section>
    </>
  );
}