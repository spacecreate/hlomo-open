import { useCallback, useEffect, useMemo, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { functions, storage } from './firebase';

function formatWhen(epoch) {
  const n = Number(epoch || 0);
  if (!n) return 'N/A';
  return new Date(n).toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg' });
}

export default function Knowledge() {
  const [estateId, setEstateId] = useState('default-estate');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [docs, setDocs] = useState([]);
  const [docsError, setDocsError] = useState('');
  const [question, setQuestion] = useState('');
  const [ragAnswer, setRagAnswer] = useState('');
  const [citations, setCitations] = useState([]);
  const [isAsking, setIsAsking] = useState(false);

  const queueKnowledgeIngestion = useMemo(
    () => httpsCallable(functions, 'queueKnowledgeIngestion'),
    []
  );
  const listKnowledgeDocuments = useMemo(
    () => httpsCallable(functions, 'listKnowledgeDocuments'),
    []
  );
  const askKnowledgeBase = useMemo(
    () => httpsCallable(functions, 'askKnowledgeBase'),
    []
  );

  const loadDocuments = useCallback(async () => {
    if (!estateId.trim()) return;
    try {
      const response = await listKnowledgeDocuments({ estateId: estateId.trim() });
      const rows = Array.isArray(response?.data?.documents) ? response.data.documents : [];
      setDocs(rows);
      setDocsError('');
    } catch (error) {
      setDocsError(error?.message || 'Failed to load knowledge documents.');
    }
  }, [estateId, listKnowledgeDocuments]);

  useEffect(() => {
    loadDocuments();
    const interval = setInterval(loadDocuments, 15000);
    return () => clearInterval(interval);
  }, [loadDocuments]);

  const readyCount = useMemo(
    () => docs.filter((d) => String(d?.status || '') === 'ready').length,
    [docs]
  );

  async function handleUpload(event) {
    event.preventDefault();
    if (!selectedFile) return;

    setIsUploading(true);
    try {
      const fileName = selectedFile.name;
      const queue = await queueKnowledgeIngestion({
        estateId: estateId.trim(),
        fileName,
        displayName: fileName,
      });

      const storagePath = queue?.data?.storagePath;
      if (!storagePath) {
        throw new Error('No storage path returned by queueKnowledgeIngestion.');
      }

      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, selectedFile, {
        contentType: 'application/pdf',
      });

      await getDownloadURL(storageRef);
      setSelectedFile(null);
      await loadDocuments();
    } catch (error) {
      setDocsError(error?.message || 'Upload failed.');
    } finally {
      setIsUploading(false);
    }
  }

  async function handleAsk(event) {
    event.preventDefault();
    if (!question.trim()) return;

    setIsAsking(true);
    try {
      const response = await askKnowledgeBase({
        estateId: estateId.trim(),
        question: question.trim(),
        topK: 4,
      });

      setRagAnswer(String(response?.data?.answer || 'No answer generated.'));
      setCitations(Array.isArray(response?.data?.citations) ? response.data.citations : []);
    } catch (error) {
      setRagAnswer('');
      setCitations([]);
      setDocsError(error?.message || 'Knowledge query failed.');
    } finally {
      setIsAsking(false);
    }
  }

  return (
    <>
      <style>{`
        .knowledge-stage {
          min-height: 100vh;
          padding: 1rem;
          background:
            radial-gradient(1200px 600px at 100% -10%, rgba(34, 197, 94, 0.1), transparent),
            radial-gradient(1000px 500px at -10% 120%, rgba(245, 158, 11, 0.08), transparent),
            linear-gradient(160deg, #07111b 0%, #0a1826 55%, #0b1f30 100%);
          color: #eaf2ff;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        }

        .knowledge-shell {
          max-width: 1160px;
          margin: 0 auto;
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 14px;
          background: linear-gradient(180deg, rgba(18, 40, 60, 0.96), rgba(15, 32, 48, 0.94));
          overflow: hidden;
        }

        .knowledge-head {
          padding: 0.9rem 1rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.12);
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 0.8rem;
          flex-wrap: wrap;
        }

        .knowledge-title {
          margin: 0;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          font-size: 0.9rem;
          color: #dce9fa;
        }

        .knowledge-count {
          color: #9fb5cd;
          font-size: 0.8rem;
        }

        .knowledge-body {
          padding: 0.95rem;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.9rem;
        }

        .panel {
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 10px;
          background: #0f2030;
          padding: 0.75rem;
        }

        .panel h2 {
          margin: 0 0 0.6rem;
          color: #f3f8ff;
          font-size: 0.9rem;
          letter-spacing: 0.06em;
          text-transform: uppercase;
        }

        .field,
        .file,
        .textarea {
          width: 100%;
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 8px;
          background: rgba(9, 20, 33, 0.75);
          color: #eaf2ff;
          padding: 0.5rem 0.55rem;
          margin-bottom: 0.5rem;
          font-size: 0.84rem;
        }

        .textarea {
          min-height: 100px;
          resize: vertical;
        }

        .btn {
          border: none;
          border-radius: 8px;
          padding: 0.5rem 0.72rem;
          font-size: 0.82rem;
          font-weight: 700;
          cursor: pointer;
        }

        .btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        .btn-primary {
          background: #22c55e;
          color: #052012;
        }

        .answer {
          margin-top: 0.6rem;
          font-size: 0.88rem;
          line-height: 1.4;
          color: #dce9fa;
          white-space: pre-wrap;
        }

        .doc-list {
          margin: 0;
          padding: 0;
          list-style: none;
          display: flex;
          flex-direction: column;
          gap: 0.45rem;
        }

        .doc-item {
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 8px;
          padding: 0.5rem;
          background: rgba(255, 255, 255, 0.03);
        }

        .doc-item strong {
          display: block;
          color: #f3f8ff;
          font-size: 0.84rem;
          margin-bottom: 0.2rem;
        }

        .doc-meta {
          color: #9fb5cd;
          font-size: 0.74rem;
        }

        .citation {
          margin-top: 0.45rem;
          border-left: 3px solid rgba(34, 197, 94, 0.65);
          padding-left: 0.5rem;
          color: #cfe0f3;
          font-size: 0.78rem;
          line-height: 1.35;
        }

        .error-note {
          margin: 0.4rem 0 0;
          color: #fca5a5;
          font-size: 0.82rem;
        }

        @media (max-width: 900px) {
          .knowledge-body {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <section className="knowledge-stage">
        <div className="knowledge-shell">
          <header className="knowledge-head">
            <div>
              <h1 className="knowledge-title">RAG Knowledge Base</h1>
              <span className="knowledge-count">{readyCount} ready document(s)</span>
            </div>
            <input
              className="field"
              style={{ width: 'min(340px, 100%)', marginBottom: 0 }}
              value={estateId}
              onChange={(event) => setEstateId(event.target.value)}
              placeholder="estateId"
            />
          </header>

          <div className="knowledge-body">
            <section className="panel">
              <h2>Ingestion</h2>
              <form onSubmit={handleUpload}>
                <input
                  className="file"
                  type="file"
                  accept="application/pdf"
                  onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
                />
                <button type="submit" className="btn btn-primary" disabled={!selectedFile || isUploading}>
                  {isUploading ? 'Uploading...' : 'Upload PDF & Queue'}
                </button>
              </form>

              <h2 style={{ marginTop: '1rem' }}>Indexed Documents</h2>
              <ul className="doc-list">
                {docs.map((item) => (
                  <li key={item.id} className="doc-item">
                    <strong>{item.displayName || item.fileName || item.id}</strong>
                    <div className="doc-meta">status={item.status || 'unknown'} | chunks={item.chunkCount || 0}</div>
                    <div className="doc-meta">updated={formatWhen(item.updatedAt)}</div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="panel">
              <h2>Retrieval Test</h2>
              <form onSubmit={handleAsk}>
                <textarea
                  className="textarea"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="Ask: What are the pool rules?"
                />
                <button type="submit" className="btn btn-primary" disabled={!question.trim() || isAsking}>
                  {isAsking ? 'Querying...' : 'Ask Knowledge Base'}
                </button>
              </form>

              {ragAnswer ? <div className="answer">{ragAnswer}</div> : null}
              {citations.map((c) => (
                <div key={`${c.documentId}-${c.chunkIndex}-${c.source}`} className="citation">
                  <div>doc={c.documentId} chunk={c.chunkIndex} score={c.score}</div>
                  <div>{c.excerpt}</div>
                </div>
              ))}
            </section>
          </div>

          {docsError ? <p className="error-note" style={{ padding: '0 0.95rem 0.95rem' }}>{docsError}</p> : null}
        </div>
      </section>
    </>
  );
}
