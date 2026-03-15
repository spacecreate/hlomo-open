import { useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, getDocs, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { auth, db } from './firebase';

function normalizeTimestamp(value) {
  if (!value) return 0;
  if (typeof value?.toDate === 'function') return value.toDate().getTime();
  if (typeof value === 'number') return value;
  const parsed = Date.parse(String(value));
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatDate(value) {
  const epoch = normalizeTimestamp(value);
  if (!epoch) return 'N/A';
  return new Date(epoch).toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg' });
}

export default function Memory() {
  const [facts, setFacts] = useState([]);
  const [error, setError] = useState('');
  const [queryText, setQueryText] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editFact, setEditFact] = useState('');
  const [editCategory, setEditCategory] = useState('other');
  const [isSaving, setIsSaving] = useState(false);
  const [busyMap, setBusyMap] = useState({});
  const [selectedEstateId, setSelectedEstateId] = useState('');
  const [estates, setEstates] = useState([]);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    getDocs(query(collection(db, 'communities'), where('adminUIDs', 'array-contains', uid)))
      .then((snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, label: d.data()?.name || d.id }));
        setEstates(list);
        if (list.length === 1) setSelectedEstateId(list[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedEstateId) {
      setFacts([]);
      return;
    }
    const unsubscribe = onSnapshot(
      query(collection(db, 'estate_context'), where('estateId', '==', selectedEstateId)),
      (snapshot) => {
        const rows = snapshot.docs
          .map((row) => ({ id: row.id, ...row.data() }))
          .sort((a, b) => normalizeTimestamp(b?.timestamp) - normalizeTimestamp(a?.timestamp));

        setFacts(rows);
        setError('');
      },
      (streamError) => {
        setError(streamError?.message || 'Memory stream failed.');
      }
    );

    return () => unsubscribe();
  }, [selectedEstateId]);

  const filteredFacts = useMemo(() => {
    const needle = queryText.trim().toLowerCase();
    if (!needle) return facts;

    return facts.filter((item) => {
      const resident = String(item?.residentUID || '').toLowerCase();
      const fact = String(item?.fact || '').toLowerCase();
      const category = String(item?.category || '').toLowerCase();
      return resident.includes(needle) || fact.includes(needle) || category.includes(needle);
    });
  }, [facts, queryText]);

  function beginEdit(item) {
    setEditingId(item.id);
    setEditFact(String(item?.fact || ''));
    setEditCategory(String(item?.category || 'other'));
  }

  function cancelEdit() {
    setEditingId('');
    setEditFact('');
    setEditCategory('other');
  }

  async function saveEdit(item) {
    const nextFact = editFact.trim();
    const nextCategory = editCategory.trim() || 'other';
    if (!nextFact) {
      setError('Fact text cannot be empty.');
      return;
    }

    setIsSaving(true);
    try {
      await updateDoc(doc(db, 'estate_context', item.id), {
        fact: nextFact,
        category: nextCategory,
        timestamp: Date.now(),
        corrected_by_admin: true,
      });
      cancelEdit();
    } catch (saveError) {
      setError(saveError?.message || 'Failed to update fact.');
    } finally {
      setIsSaving(false);
    }
  }

  async function removeFact(itemId) {
    setBusyMap((prev) => ({ ...prev, [itemId]: true }));
    try {
      await deleteDoc(doc(db, 'estate_context', itemId));
    } catch (deleteError) {
      setError(deleteError?.message || 'Failed to delete fact.');
    } finally {
      setBusyMap((prev) => ({ ...prev, [itemId]: false }));
    }
  }

  return (
    <>
      <style>{`
        .memory-stage {
          min-height: 100vh;
          padding: 1rem;
          background:
            radial-gradient(1200px 600px at 100% -10%, rgba(34, 197, 94, 0.1), transparent),
            radial-gradient(1000px 500px at -10% 120%, rgba(245, 158, 11, 0.08), transparent),
            linear-gradient(160deg, #07111b 0%, #0a1826 55%, #0b1f30 100%);
          color: #eaf2ff;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        }

        .memory-shell {
          max-width: 1140px;
          margin: 0 auto;
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 14px;
          background: linear-gradient(180deg, rgba(18, 40, 60, 0.96), rgba(15, 32, 48, 0.94));
          overflow: hidden;
        }

        .memory-head {
          padding: 0.9rem 1rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.12);
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 0.8rem;
          flex-wrap: wrap;
        }

        .memory-title {
          margin: 0;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          font-size: 0.9rem;
          color: #dce9fa;
        }

        .memory-count {
          color: #9fb5cd;
          font-size: 0.8rem;
        }

        .memory-search {
          width: min(420px, 100%);
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 10px;
          background: rgba(9, 20, 33, 0.75);
          color: #eaf2ff;
          padding: 0.5rem 0.65rem;
          font-size: 0.84rem;
        }

        .memory-body {
          padding: 0.95rem;
          display: flex;
          flex-direction: column;
          gap: 0.72rem;
        }

        .memory-card {
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-left: 4px solid #22c55e;
          border-radius: 10px;
          background: #0f2030;
          padding: 0.72rem;
        }

        .meta-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.42rem;
          margin-bottom: 0.5rem;
        }

        .meta-label {
          color: #9fb5cd;
          font-size: 0.72rem;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          margin-right: 0.35rem;
        }

        .meta-value {
          color: #f3f8ff;
          font-size: 0.82rem;
        }

        .fact-text {
          margin: 0.35rem 0 0.62rem;
          font-size: 0.92rem;
          line-height: 1.35;
          color: #dce9fa;
        }

        .edit-input,
        .edit-select {
          width: 100%;
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 8px;
          background: rgba(9, 20, 33, 0.75);
          color: #eaf2ff;
          padding: 0.48rem 0.56rem;
          font-size: 0.84rem;
          margin-bottom: 0.45rem;
        }

        .action-row {
          display: flex;
          gap: 0.5rem;
          flex-wrap: wrap;
        }

        .btn {
          border: none;
          border-radius: 8px;
          padding: 0.45rem 0.68rem;
          font-size: 0.8rem;
          font-weight: 700;
          cursor: pointer;
        }

        .btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        .btn-edit {
          background: #3b82f6;
          color: #fff;
        }

        .btn-save {
          background: #22c55e;
          color: #052012;
        }

        .btn-cancel {
          background: #6b7280;
          color: #fff;
        }

        .btn-delete {
          background: #ef4444;
          color: #fff;
        }

        .error-note {
          color: #fca5a5;
          margin: 0;
          font-size: 0.84rem;
        }

        .empty-note {
          color: #9fb5cd;
          margin: 0;
          font-size: 0.9rem;
        }

        .estate-select {
          min-width: 180px;
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 10px;
          background: rgba(9, 20, 33, 0.75);
          color: #eaf2ff;
          padding: 0.5rem 0.65rem;
          font-size: 0.84rem;
        }

        @media (max-width: 720px) {
          .meta-grid {
            grid-template-columns: 1fr;
          }

          .memory-head {
            align-items: flex-start;
          }
        }
      `}</style>

      <section className="memory-stage">
        <div className="memory-shell">
          <header className="memory-head">
            <div>
              <h1 className="memory-title">Memory CRM Override</h1>
              <span className="memory-count">{filteredFacts.length} visible truths</span>
            </div>
            <select
              className="estate-select"
              value={selectedEstateId}
              onChange={(event) => setSelectedEstateId(event.target.value)}
            >
              <option value="">— Select estate —</option>
              {estates.map((e) => (
                <option key={e.id} value={e.id}>{e.label}</option>
              ))}
            </select>
            <input
              type="search"
              className="memory-search"
              placeholder="Search by resident, fact, or category"
              value={queryText}
              onChange={(event) => setQueryText(event.target.value)}
            />
          </header>

          <div className="memory-body">
            {error ? <p className="error-note">{error}</p> : null}
            {!error && !selectedEstateId ? <p className="empty-note">Select an estate above to view its memory records.</p> : null}
            {!error && selectedEstateId && filteredFacts.length === 0 ? <p className="empty-note">No persistent truths found for this estate.</p> : null}

            {filteredFacts.map((item) => {
              const editing = editingId === item.id;
              const deleting = busyMap[item.id] === true;

              return (
                <article key={item.id} className="memory-card">
                  <div className="meta-grid">
                    <div>
                      <span className="meta-label">Resident</span>
                      <span className="meta-value">{item?.residentUID || 'Unknown'}</span>
                    </div>
                    <div>
                      <span className="meta-label">Category</span>
                      <span className="meta-value">{item?.category || 'other'}</span>
                    </div>
                    <div>
                      <span className="meta-label">Confidence</span>
                      <span className="meta-value">{Number(item?.confidence || 0).toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="meta-label">Updated</span>
                      <span className="meta-value">{formatDate(item?.timestamp)}</span>
                    </div>
                  </div>

                  {!editing ? (
                    <p className="fact-text">{item?.fact || 'No fact text.'}</p>
                  ) : (
                    <>
                      <input
                        type="text"
                        className="edit-input"
                        value={editFact}
                        onChange={(event) => setEditFact(event.target.value)}
                        placeholder="Edit persistent truth"
                      />
                      <input
                        type="text"
                        className="edit-select"
                        value={editCategory}
                        onChange={(event) => setEditCategory(event.target.value)}
                        placeholder="Category"
                      />
                    </>
                  )}

                  <div className="action-row">
                    {!editing ? (
                      <button type="button" className="btn btn-edit" onClick={() => beginEdit(item)}>
                        Edit
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-save"
                          onClick={() => saveEdit(item)}
                          disabled={isSaving}
                        >
                          {isSaving ? 'Saving...' : 'Save'}
                        </button>
                        <button type="button" className="btn btn-cancel" onClick={cancelEdit} disabled={isSaving}>
                          Cancel
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      className="btn btn-delete"
                      onClick={() => removeFact(item.id)}
                      disabled={deleting || isSaving}
                    >
                      {deleting ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
