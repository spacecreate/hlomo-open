const admin = require('firebase-admin');
const { onObjectFinalized } = require('firebase-functions/v2/storage');
const { onCall } = require('firebase-functions/v2/https');
const { GoogleGenerativeAI } = require('@google/generative-ai');

if (!admin.apps.length) {
    admin.initializeApp();
}

const db = admin.firestore();

function chunkText(rawText, maxChars = 1800, overlapChars = 220) {
    const text = String(rawText || '').replace(/\s+/g, ' ').trim();
    if (!text) return [];

    const chunks = [];
    let cursor = 0;

    while (cursor < text.length) {
        const end = Math.min(text.length, cursor + maxChars);
        const slice = text.slice(cursor, end).trim();
        if (slice) chunks.push(slice);
        if (end >= text.length) break;
        cursor = Math.max(0, end - overlapChars);
    }

    return chunks;
}

function cosineSimilarity(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || b.length === 0) return 0;
    const length = Math.min(a.length, b.length);

    let dot = 0;
    let magA = 0;
    let magB = 0;

    for (let i = 0; i < length; i += 1) {
        const va = Number(a[i] || 0);
        const vb = Number(b[i] || 0);
        dot += va * vb;
        magA += va * va;
        magB += vb * vb;
    }

    if (magA === 0 || magB === 0) return 0;
    return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

async function extractPdfTextWithGemini(pdfBuffer) {
    if (!process.env.GEMINI_API_KEY) {
        throw new Error('Missing GEMINI_API_KEY');
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-2.5-flash' });

    const prompt = [
        'Extract all human-readable text from this PDF.',
        'Output plain text only. No markdown. Preserve headings and bullet meaning where possible.',
        'If some pages are image-only and unreadable, still return the readable text from all other pages.'
    ].join(' ');

    const result = await model.generateContent([
        { text: prompt },
        {
            inlineData: {
                data: pdfBuffer.toString('base64'),
                mimeType: 'application/pdf'
            }
        }
    ]);

    const text = result && result.response && typeof result.response.text === 'function'
        ? result.response.text()
        : '';

    return String(text || '').trim();
}

async function embedText(text) {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const embeddingModel = genAI.getGenerativeModel({ model: 'text-embedding-004' });

    const result = await embeddingModel.embedContent(text);
    const values = result && result.embedding && Array.isArray(result.embedding.values)
        ? result.embedding.values
        : [];

    return values;
}

exports.queueKnowledgeIngestion = onCall({ region: 'us-central1' }, async (request) => {
    const auth = request.auth;
    if (!auth) {
        throw new Error('Unauthenticated request.');
    }

    const estateId = String(request.data && request.data.estateId ? request.data.estateId : '').trim();
    const fileName = String(request.data && request.data.fileName ? request.data.fileName : '').trim();
    const displayName = String(request.data && request.data.displayName ? request.data.displayName : fileName).trim();

    if (!estateId) throw new Error('estateId is required.');
    if (!fileName || !fileName.toLowerCase().endsWith('.pdf')) throw new Error('A .pdf fileName is required.');

    const documentRef = db.collection('knowledge_documents').doc();
    const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `knowledge_uploads/${estateId}/${documentRef.id}-${safeFileName}`;

    await documentRef.set({
        estateId,
        displayName,
        fileName: safeFileName,
        storagePath,
        status: 'awaiting_upload',
        uploadedBy: auth.uid,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        chunkCount: 0
    });

    return {
        documentId: documentRef.id,
        storagePath,
        status: 'awaiting_upload'
    };
});

exports.listKnowledgeDocuments = onCall({ region: 'us-central1' }, async (request) => {
    const auth = request.auth;
    if (!auth) {
        throw new Error('Unauthenticated request.');
    }

    const estateId = String(request.data && request.data.estateId ? request.data.estateId : '').trim();
    if (!estateId) throw new Error('estateId is required.');

    const snapshot = await db
        .collection('knowledge_documents')
        .where('estateId', '==', estateId)
        .limit(100)
        .get();

    const docs = snapshot.docs
        .map((doc) => ({ id: doc.id, ...doc.data() }))
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));

    return { documents: docs };
});

exports.ingestKnowledgePdf = onObjectFinalized({ region: 'us-central1' }, async (event) => {
    const object = event.data || {};
    const objectPath = String(object.name || '');

    if (!objectPath.startsWith('knowledge_uploads/')) {
        return;
    }

    const match = objectPath.match(/^knowledge_uploads\/([^/]+)\/([^/]+)$/);
    if (!match) return;

    const estateId = match[1];

    const docSnapshot = await db
        .collection('knowledge_documents')
        .where('storagePath', '==', objectPath)
        .limit(1)
        .get();

    if (docSnapshot.empty) {
        console.warn('No knowledge document metadata found for path:', objectPath);
        return;
    }

    const docRef = docSnapshot.docs[0].ref;
    const docId = docSnapshot.docs[0].id;

    await docRef.set({ status: 'processing', updatedAt: Date.now() }, { merge: true });

    try {
        const bucketName = String(object.bucket || '');
        const bucket = admin.storage().bucket(bucketName);
        const file = bucket.file(objectPath);
        const [pdfBuffer] = await file.download();

        const extractedText = await extractPdfTextWithGemini(pdfBuffer);
        const chunks = chunkText(extractedText);

        const staleChunks = await db
            .collection('knowledge_vectors')
            .where('documentId', '==', docId)
            .get();

        if (!staleChunks.empty) {
            const cleanupBatch = db.batch();
            staleChunks.docs.forEach((d) => cleanupBatch.delete(d.ref));
            await cleanupBatch.commit();
        }

        for (let i = 0; i < chunks.length; i += 1) {
            const chunk = chunks[i];
            const embedding = await embedText(chunk);

            await db.collection('knowledge_vectors').add({
                estateId,
                documentId: docId,
                chunkIndex: i,
                chunkText: chunk,
                embedding,
                sourcePath: objectPath,
                createdAt: Date.now()
            });
        }

        await docRef.set({
            status: 'ready',
            updatedAt: Date.now(),
            chunkCount: chunks.length,
            textPreview: extractedText.slice(0, 1000)
        }, { merge: true });
    } catch (error) {
        await docRef.set({
            status: 'failed',
            updatedAt: Date.now(),
            error: String(error && error.message ? error.message : error)
        }, { merge: true });
    }
});

exports.askKnowledgeBase = onCall({ region: 'us-central1' }, async (request) => {
    const auth = request.auth;
    if (!auth) {
        throw new Error('Unauthenticated request.');
    }

    const estateId = String(request.data && request.data.estateId ? request.data.estateId : '').trim();
    const question = String(request.data && request.data.question ? request.data.question : '').trim();
    const topK = Math.max(1, Math.min(8, Number(request.data && request.data.topK ? request.data.topK : 4)));

    if (!estateId) throw new Error('estateId is required.');
    if (!question) throw new Error('question is required.');

    const queryEmbedding = await embedText(question);

    const snapshot = await db
        .collection('knowledge_vectors')
        .where('estateId', '==', estateId)
        .limit(250)
        .get();

    if (snapshot.empty) {
        return {
            answer: 'No indexed knowledge is available for this estate yet.',
            citations: []
        };
    }

    const ranked = snapshot.docs
        .map((doc) => {
            const data = doc.data() || {};
            return {
                id: doc.id,
                score: cosineSimilarity(queryEmbedding, data.embedding || []),
                chunkText: String(data.chunkText || ''),
                documentId: String(data.documentId || ''),
                chunkIndex: Number(data.chunkIndex || 0),
                sourcePath: String(data.sourcePath || '')
            };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, topK)
        .filter((item) => item.chunkText.length > 0);

    const contextBlock = ranked
        .map((item, idx) => `[Source ${idx + 1}] doc=${item.documentId} chunk=${item.chunkIndex}\n${item.chunkText}`)
        .join('\n\n');

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-2.5-flash' });

    const prompt = [
        'You are the Sovereign Steward answering with Retrieval-Augmented Generation.',
        'Use only the supplied sources. If evidence is weak or absent, say so plainly.',
        'Keep response concise and practical. Include references like [Source 1].',
        `Question: ${question}`,
        '',
        `Retrieved Sources:\n${contextBlock}`
    ].join('\n');

    const result = await model.generateContent([{ text: prompt }]);
    const answer = result && result.response && typeof result.response.text === 'function'
        ? result.response.text().trim()
        : 'No answer generated.';

    return {
        answer,
        citations: ranked.map((item) => ({
            source: item.id,
            documentId: item.documentId,
            chunkIndex: item.chunkIndex,
            score: Number(item.score.toFixed(4)),
            sourcePath: item.sourcePath,
            excerpt: item.chunkText.slice(0, 260)
        }))
    };
});
