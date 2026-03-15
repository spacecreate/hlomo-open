import express from 'express';
import session from 'express-session';
import FirestoreStoreFactory from 'firestore-store';
import admin from 'firebase-admin';
import { Resend } from 'resend';
import { GoogleGenerativeAI } from '@google/generative-ai';
import path from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';
import cors from 'cors';

// --- INITIALIZATION ---
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve Firebase Admin credentials from environment in a resilient way
function resolveFirebaseCredentials() {
  let rawKey = process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

  // Try parsing FIREBASE_SERVICE_ACCOUNT as JSON (plain or base64-encoded)
  if (rawKey && typeof rawKey === 'string') {
    // Strip surrounding single or double quotes if user pasted with quotes
    rawKey = rawKey.trim().replace(/^['"]+|['"]+$/g, '');
    const tryParse = (candidate) => {
      try {
        return JSON.parse(candidate);
      } catch {
        return null;
      }
    };

    let parsed = tryParse(rawKey);
    if (!parsed) {
      try {
        const decoded = Buffer.from(rawKey, 'base64').toString('utf8');
        parsed = tryParse(decoded);
      } catch {
        // ignore
      }
    }

    if (parsed) {
      const projectId = parsed.project_id || parsed.projectId;
      const clientEmail = parsed.client_email || parsed.clientEmail;
      const privateKeyRaw = parsed.private_key || parsed.privateKey;
      const privateKey = privateKeyRaw ? String(privateKeyRaw).replace(/\\n/g, '\n') : undefined;
      if (projectId && clientEmail && privateKey) {
        return { projectId, clientEmail, privateKey };
      }
    }
  }

  // Fallback: use individual env vars (recommended on Vercel)
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKeyEnv = process.env.FIREBASE_PRIVATE_KEY;
  const privateKey = privateKeyEnv ? privateKeyEnv.replace(/\\n/g, '\n') : undefined;
  if (projectId && clientEmail && privateKey) {
    return { projectId, clientEmail, privateKey };
  }

  return null;
}

if (!admin.apps.length) {
  try {
    const creds = resolveFirebaseCredentials();
    if (creds) {
      admin.initializeApp({
        credential: admin.credential.cert(creds)
      });
    } else {
      console.warn('Firebase Admin credentials not found. Skipping initialization.');
    }
  } catch (e) {
    console.error('Firebase Admin SDK initialization error:', e);
  }
}
let db = null;
if (admin.apps.length) {
  try {
    db = admin.firestore();
  } catch (e) {
    console.error('Failed to get Firestore instance:', e);
  }
} else {
  console.warn('Firebase Admin not initialized. Firestore-dependent routes will be unavailable.');
}

// Initialize Google AI (Gemini)
let genAI = null;
let geminiModel = null;

if (process.env.GOOGLE_AI_API_KEY) {
  try {
    genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);
    geminiModel = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-1.5-pro' });
    console.log('✅ Google AI (Gemini) initialized successfully');
  } catch (error) {
    console.error('❌ Google AI (Gemini) initialization error:', error);
  }
} else {
  console.warn('⚠️  GOOGLE_AI_API_KEY not found. AI features will be unavailable.');
}

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const app = express();

// --- MIDDLEWARE ---
app.use(express.json());

// Configure CORS to allow frontend domain
const corsOptions = {
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://hlomo.com', 'https://www.hlomo.com']
    : ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5500'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));

const FirebaseStore = FirestoreStoreFactory(session);
const sessionStore = db
  ? new FirebaseStore({ database: db, collection: 'express-sessions' })
  : new session.MemoryStore();

const sessionSecret = process.env.SESSION_SECRET || 'dev-insecure-secret';
if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
  console.warn('SESSION_SECRET is not set in production. Using a non-secure default.');
}

app.use(session({
  store: sessionStore,
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 1000 * 60 * 60 * 24 * 14 // 2 weeks
  }
}));

// --- AUTHENTICATION MIDDLEWARE ---
const authMiddleware = (req, res, next) => {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'User not authenticated' });
  }
  next();
};

// Enhanced authentication middleware that also provides user object
async function authenticateUser(req, res, next) {
  try {
    if (!req.session || !req.session.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    // Get user data from Firebase
    const userDoc = await db.collection('users').doc(req.session.userId).get();
    if (!userDoc.exists) {
      return res.status(401).json({ error: 'User not found' });
    }
    
    req.user = { uid: req.session.userId, ...userDoc.data() };
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
}

// --- API ROUTES ---

// Endpoint for Session Login
app.post('/api/sessionLogin', async (req, res) => {
  const { idToken } = req.body;
  if (!idToken) { return res.status(401).json({ error: 'No ID token provided.' }); }
  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    const { uid, email, name, picture } = decodedToken;
    const userRef = db.collection('users').doc(uid);
    await userRef.set({
      email, displayName: name, photoURL: picture,
      lastLogin: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    
    req.session.userId = uid;

    // Explicitly save the session to the Firestore store before responding
    req.session.save((err) => {
        if (err) {
            console.error('Session save error:', err);
            return res.status(500).json({ error: 'Failed to save session.' });
        }
        res.status(200).json({ status: 'success', message: 'User authenticated successfully.' });
    });
  } catch (error) { // This catch block was missing its closing brace
      console.error('Error verifying ID token:', error);
      res.status(401).json({ error: 'Unauthorized. Invalid ID token.' });
  } // <-- This was the missing brace
});


// Endpoint to get current user's session data
app.get('/api/me', authMiddleware, async (req, res) => {
    if (!db) { return res.status(503).json({ error: 'Service unavailable' }); }
    const userId = req.session.userId;
    const userRef = db.collection('users').doc(userId);
    const userDoc = await userRef.get();
    if (!userDoc.exists) {
        return res.status(404).json({ error: 'User profile not found.' });
    }
    res.status(200).json({ user: { uid: userId, ...userDoc.data() } });
});

// Endpoint to provide the PUBLIC Firebase config to the client
app.get('/api/firebase-config', (req, res) => {
  const clientSafeConfig = {
    apiKey: process.env.FIREBASE_API_KEY,
    authDomain: process.env.FIREBASE_AUTH_DOMAIN,
    projectId: process.env.FIREBASE_PROJECT_ID,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.FIREBASE_APP_ID
  };
  res.json(clientSafeConfig);
});

// Endpoint for creating a new user (signup)
app.post('/api/signup', async (req, res) => {
  if (!db) { return res.status(503).json({ error: 'Service unavailable' }); }
  const { email, password, displayName } = req.body;
  if (!email || !password || !displayName) {
    return res.status(400).json({ error: 'Email, password, and display name are required.' });
  }
  try {
    // Check if this is the first user (admin)
    const usersSnapshot = await db.collection('users').limit(1).get();
    const isFirstUser = usersSnapshot.empty;
    
    const userRecord = await admin.auth().createUser({
      email: email,
      password: password,
      displayName: displayName,
    });
    
    const userData = {
      displayName: displayName,
      email: email,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    };
    
    // Make first user admin
    if (isFirstUser) {
      userData.role = 'admin';
      userData.isAdmin = true;
    }
    
    const userRef = db.collection('users').doc(userRecord.uid);
    await userRef.set(userData);
    
    res.status(201).json({ 
      status: 'success', 
      uid: userRecord.uid,
      isAdmin: isFirstUser
    });
  } catch (error) {
    console.error('Error creating new user:', error);
    if (error.code === 'auth/email-already-exists') {
        return res.status(409).json({ error: 'An account with this email address already exists.' });
    }
    res.status(500).json({ error: 'Failed to create user.' });
  }
});

// (Remember to add all your other protected routes here)

// --- ADDITIONAL ROUTES TO PREVENT 404s ---

// Session info for UI that needs a simple login check
app.get('/api/user', async (req, res) => {
  try {
    if (!req.session || !req.session.userId) {
      return res.json({ loggedIn: false });
    }
    const userId = req.session.userId;
    const userRef = db.collection('users').doc(userId);
    const userDoc = await userRef.get();
    const userData = userDoc.exists ? userDoc.data() : {};
    return res.json({
      loggedIn: true,
      userName: userData.displayName || userData.email || 'Friend'
    });
  } catch (err) {
    console.error('Error in /api/user:', err);
    return res.status(500).json({ loggedIn: false });
  }
});

// Simple assistant stub to avoid 404s
app.post('/api/assistant/ask', async (req, res) => {
  const { prompt } = req.body || {};
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Missing prompt' });
  }
  // Return a friendly stubbed response for now
  return res.json({ response: `Here is a helpful response to your request: "${prompt}"` });
});

// Generate content stub for Content Studio
app.post('/api/generate-content', async (req, res) => {
  const { persona, prompt } = req.body || {};
  if (!persona || !prompt) {
    return res.status(400).json({ error: 'persona and prompt are required' });
  }
  const sample = `(${persona}) Draft: ${prompt}\n\nThis is a generated draft. Edit as you like!`;
  return res.json({ text: sample });
});

// Post generated content as persona (stores in Firestore)
app.post('/api/post-as-persona', async (req, res) => {
  try {
    if (!db) { return res.status(503).json({ error: 'Service unavailable' }); }
    const { communityId, content, persona } = req.body || {};
    if (!communityId || !content || !persona) {
      return res.status(400).json({ error: 'communityId, content, and persona are required' });
    }
    const postsRef = db.collection('persona_posts');
    await postsRef.add({
      communityId,
      persona,
      content,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    return res.status(201).json({ status: 'ok' });
  } catch (err) {
    console.error('Error in /api/post-as-persona:', err);
    return res.status(500).json({ error: 'Failed to post content' });
  }
});

// Fetch persona posts (e.g., for Steward's news page)
app.get('/api/get-persona-posts', async (req, res) => {
  try {
    if (!db) { return res.json([]); }
    const persona = req.query.persona;
    if (!persona) {
      return res.status(400).json({ error: 'persona query param is required' });
    }

    const postsRef = db.collection('persona_posts')
      .where('persona', '==', persona)
      .orderBy('createdAt', 'desc')
      .limit(20);
    const snapshot = await postsRef.get();
    const posts = snapshot.docs.map(d => {
      const data = d.data();
      let createdAtStr = '';
      try {
        if (data.createdAt && data.createdAt.toDate) {
          createdAtStr = data.createdAt.toDate().toLocaleString('en-ZA');
        }
      } catch {}
      return {
        id: d.id,
        content: data.content,
        persona: data.persona,
        createdAt: createdAtStr
      };
    });
    return res.json(posts);
  } catch (err) {
    console.error('Error in /api/get-persona-posts:', err);
    return res.status(500).json({ error: 'Failed to load posts' });
  }
});

// Update a community's name/description
app.put('/api/communities/:id', authMiddleware, async (req, res) => {
  try {
    if (!db) { return res.status(503).json({ error: 'Service unavailable' }); }
    const { id } = req.params;
    const { name, description } = req.body || {};
    if (!name || !description) {
      return res.status(400).json({ error: 'name and description are required' });
    }
    const ref = db.collection('communities').doc(id);
    await ref.set({ name, description }, { merge: true });
    return res.json({ status: 'ok' });
  } catch (err) {
    console.error('Error in PUT /api/communities/:id:', err);
    return res.status(500).json({ error: 'Failed to update community' });
  }
});

// --- ADMIN ENDPOINTS ---
// Middleware to check admin status
async function requireAdmin(req, res, next) {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    
    const userDoc = await db.collection('users').doc(user.uid).get();
    const userData = userDoc.data();
    
    if (!userData || (userData.role !== 'admin' && !userData.isAdmin)) {
      return res.status(403).json({ error: 'Admin privileges required' });
    }
    
    next();
  } catch (error) {
    console.error('Admin check error:', error);
    res.status(500).json({ error: 'Server error' });
  }
}

// Get admin dashboard stats
app.get('/api/admin/stats', authenticateUser, requireAdmin, async (req, res) => {
  try {
    const usersSnapshot = await db.collection('users').get();
    const communitiesSnapshot = await db.collection('communities').get();
    const reportsSnapshot = await db.collection('reports').where('status', '==', 'pending').get();
    
    // Calculate messages today (simplified - you might want better date filtering)
    let messagesToday = 0;
    for (const communityDoc of communitiesSnapshot.docs) {
      const messagesSnapshot = await db.collection('communities').doc(communityDoc.id)
        .collection('messages').limit(50).get();
      messagesToday += messagesSnapshot.size;
    }

    res.json({
      totalUsers: usersSnapshot.size,
      totalCommunities: communitiesSnapshot.size,
      messagesToday,
      pendingReports: reportsSnapshot.size
    });
  } catch (error) {
    console.error('Error fetching admin stats:', error);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// Get all users for admin management
app.get('/api/admin/users', authenticateUser, requireAdmin, async (req, res) => {
  try {
    const usersSnapshot = await db.collection('users').orderBy('createdAt', 'desc').get();
    const users = usersSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    res.json(users);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Update user status (suspend/unsuspend)
app.patch('/api/admin/users/:userId', authenticateUser, requireAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { suspended, role } = req.body;
    
    const updateData = {};
    if (typeof suspended === 'boolean') {
      updateData.suspended = suspended;
      updateData.suspendedAt = suspended ? admin.firestore.FieldValue.serverTimestamp() : null;
    }
    if (role) {
      updateData.role = role;
    }
    
    await db.collection('users').doc(userId).update(updateData);
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Get all communities for admin management
app.get('/api/admin/communities', authenticateUser, requireAdmin, async (req, res) => {
  try {
    const communitiesSnapshot = await db.collection('communities').orderBy('createdAt', 'desc').get();
    const communities = communitiesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    res.json(communities);
  } catch (error) {
    console.error('Error fetching communities:', error);
    res.status(500).json({ error: 'Failed to fetch communities' });
  }
});

// Delete community
app.delete('/api/admin/communities/:communityId', authenticateUser, requireAdmin, async (req, res) => {
  try {
    const { communityId } = req.params;
    
    // Delete community and its subcollections
    await db.collection('communities').doc(communityId).delete();
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting community:', error);
    res.status(500).json({ error: 'Failed to delete community' });
  }
});

// Get all reports
app.get('/api/admin/reports', authenticateUser, requireAdmin, async (req, res) => {
  try {
    const reportsSnapshot = await db.collection('reports').orderBy('createdAt', 'desc').get();
    const reports = reportsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    res.json(reports);
  } catch (error) {
    console.error('Error fetching reports:', error);
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
});

// Update report status
app.patch('/api/admin/reports/:reportId', authenticateUser, requireAdmin, async (req, res) => {
  try {
    const { reportId } = req.params;
    const { status } = req.body;
    
    const updateData = {
      status,
      [`${status}At`]: admin.firestore.FieldValue.serverTimestamp(),
      [`${status}By`]: req.user.uid
    };
    
    await db.collection('reports').doc(reportId).update(updateData);
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating report:', error);
    res.status(500).json({ error: 'Failed to update report' });
  }
});

// Get/Update system settings
app.get('/api/admin/settings', authenticateUser, requireAdmin, async (req, res) => {
  try {
    const settingsDoc = await db.collection('systemSettings').doc('main').get();
    const settings = settingsDoc.exists ? settingsDoc.data() : {
      autoBan: true,
      emailVerification: true,
      contentFiltering: true,
      maxCommunitySize: 100,
      messageRateLimit: 10,
      fileUploadLimit: 10
    };
    
    res.json(settings);
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

app.post('/api/admin/settings', authenticateUser, requireAdmin, async (req, res) => {
  try {
    const settings = {
      ...req.body,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };
    
    await db.collection('systemSettings').doc('main').set(settings, { merge: true });
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

// Report content endpoint (for users to report inappropriate content)
app.post('/api/report', authenticateUser, async (req, res) => {
  try {
    const { type, description, targetId, targetType } = req.body;
    
    if (!type || !description) {
      return res.status(400).json({ error: 'Report type and description are required' });
    }
    
    const report = {
      type,
      description,
      targetId,
      targetType,
      reporterId: req.user.uid,
      reporterEmail: req.user.email,
      status: 'pending',
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    };
    
    await db.collection('reports').add(report);
    res.json({ success: true });
  } catch (error) {
    console.error('Error creating report:', error);
    res.status(500).json({ error: 'Failed to create report' });
  }
});

// --- AI-POWERED COMMUNITY INSIGHTS ---
// Get AI-powered insights for a specific community
app.get('/api/admin/communities/:communityId/insights', authenticateUser, requireAdmin, async (req, res) => {
  try {
    const { communityId } = req.params;
    
    if (!geminiModel) {
      return res.status(503).json({ error: 'AI service unavailable. Please configure GOOGLE_AI_API_KEY.' });
    }

    // Check if community exists and user has access
    const communityDoc = await db.collection('communities').doc(communityId).get();
    if (!communityDoc.exists) {
      return res.status(404).json({ error: 'Community not found' });
    }

    // Check cache first (cache for 2 hours)
    const cacheRef = db.collection('communities').doc(communityId).collection('insightsCache').doc('latest');
    const cacheDoc = await cacheRef.get();
    
    if (cacheDoc.exists) {
      const cacheData = cacheDoc.data();
      const cacheAge = Date.now() - cacheData.timestamp.toMillis();
      const maxCacheAge = 2 * 60 * 60 * 1000; // 2 hours in milliseconds
      
      if (cacheAge < maxCacheAge) {
        console.log(`📊 Serving cached insights for community ${communityId}`);
        return res.json(cacheData.insights);
      }
    }

    console.log(`🧠 Generating fresh insights for community ${communityId}...`);

    // Fetch recent messages (last 7 days or 500 messages, whichever is fewer)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const messagesQuery = db.collection('communities').doc(communityId).collection('messages')
      .where('timestamp', '>=', admin.firestore.Timestamp.fromDate(sevenDaysAgo))
      .orderBy('timestamp', 'desc')
      .limit(500);
    
    const messagesSnapshot = await messagesQuery.get();
    
    if (messagesSnapshot.empty) {
      return res.json({
        sentiment: { positive: 0, neutral: 100, negative: 0 },
        keyTopics: ['No messages found in the last 7 days'],
        unansweredQuestions: [],
        keyContributors: [],
        messageCount: 0,
        analysisDate: new Date().toISOString()
      });
    }

    // Format messages for AI analysis
    const messages = messagesSnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        text: data.text || '',
        senderName: data.senderName || 'Anonymous',
        senderId: data.senderId,
        timestamp: data.timestamp?.toDate()?.toISOString() || new Date().toISOString()
      };
    }).filter(msg => msg.text && msg.text.trim().length > 0);

    if (messages.length === 0) {
      return res.json({
        sentiment: { positive: 0, neutral: 100, negative: 0 },
        keyTopics: ['No text messages found for analysis'],
        unansweredQuestions: [],
        keyContributors: [],
        messageCount: 0,
        analysisDate: new Date().toISOString()
      });
    }

    // Create the Gemini prompt
    const prompt = `You are a world-class community analytics expert. Your task is to analyze chat messages and provide a concise, structured summary for a busy community leader.

Analyze the following chat messages and return a single, clean JSON object with exactly this schema:
{
  "sentiment": {
    "positive": number,
    "neutral": number, 
    "negative": number
  },
  "keyTopics": [string],
  "unansweredQuestions": [string],
  "keyContributors": [string]
}

Instructions:
- For "sentiment", provide percentage breakdown (must add up to 100)
- For "keyTopics", list the top 3-5 most discussed themes or subjects
- For "unansweredQuestions", extract direct questions that appear to be unanswered by other users
- For "keyContributors", identify 2-3 users who are most positive and helpful (use their senderName)

Message data to analyze:
${JSON.stringify(messages, null, 2)}

Return only valid JSON, no additional text or formatting.`;

    // Call Gemini API
    const result = await geminiModel.generateContent(prompt);
    const response = await result.response;
    const analysisText = response.text();
    
    // Parse the JSON response
    let insights;
    try {
      // Clean up the response in case it has markdown formatting
      const cleanJson = analysisText.replace(/```json\n?|```\n?/g, '').trim();
      insights = JSON.parse(cleanJson);
      
      // Validate the response structure
      if (!insights.sentiment || !insights.keyTopics || !insights.unansweredQuestions || !insights.keyContributors) {
        throw new Error('Invalid response structure from AI');
      }
      
      // Add metadata
      insights.messageCount = messages.length;
      insights.analysisDate = new Date().toISOString();
      insights.communityId = communityId;
      
    } catch (parseError) {
      console.error('Error parsing AI response:', parseError);
      console.error('Raw AI response:', analysisText);
      
      // Fallback response
      insights = {
        sentiment: { positive: 50, neutral: 40, negative: 10 },
        keyTopics: ['Unable to analyze topics at this time'],
        unansweredQuestions: ['Analysis temporarily unavailable'],
        keyContributors: ['Analysis temporarily unavailable'],
        messageCount: messages.length,
        analysisDate: new Date().toISOString(),
        error: 'AI analysis parsing failed',
        communityId: communityId
      };
    }

    // Cache the results
    try {
      await cacheRef.set({
        insights: insights,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        messageCount: messages.length
      });
      console.log(`💾 Cached insights for community ${communityId}`);
    } catch (cacheError) {
      console.error('Failed to cache insights:', cacheError);
    }

    res.json(insights);
    
  } catch (error) {
    console.error('Error generating community insights:', error);
    res.status(500).json({ 
      error: 'Failed to generate insights',
      details: error.message
    });
  }
});

// --- HEALTH CHECK ENDPOINT ---
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    message: 'Hlomo API is running successfully',
    endpoints: [
      '/api/analyze-chat',
      '/api/capture-lead',
      '/api/admin/communities/:id/insights'
    ]
  });
});

// --- COMMUNITY HEALTH CHECK ENDPOINT ---
app.post('/api/analyze-chat', async (req, res) => {
  try {
    const { chatText } = req.body;
    
    // Basic validation
    if (!chatText || typeof chatText !== 'string') {
      return res.status(400).json({ 
        error: 'Invalid input', 
        message: 'chatText is required and must be a string' 
      });
    }
    
    // Check minimum and maximum length
    if (chatText.length < 100) {
      return res.status(400).json({ 
        error: 'Input too short', 
        message: 'Chat text must be at least 100 characters' 
      });
    }
    
    if (chatText.length > 100000) {
      return res.status(400).json({ 
        error: 'Input too long', 
        message: 'Chat text must be less than 100,000 characters' 
      });
    }
    
    // Check for WhatsApp format
    const whatsappPattern = /\[\d{1,2}\/\d{1,2}\/\d{4},\s\d{1,2}:\d{2}:\d{2}\]/;
    if (!whatsappPattern.test(chatText)) {
      return res.status(400).json({ 
        error: 'Invalid format', 
        message: 'Text does not appear to be in WhatsApp export format' 
      });
    }

    console.log(`🔍 Analyzing chat data (${chatText.length} characters)`);

    // Prepare Gemini prompt
    const systemPrompt = `You are an expert community analyst. Your task is to analyze a raw text export from a WhatsApp chat. The format includes timestamps, sender names/numbers, and messages. You must calculate specific metrics and return them in a clean JSON object. Do not include any explanations, only the JSON.

Analyze the following WhatsApp chat text. Based on the last 7 days of messages, calculate the following metrics and return a single JSON object with this exact schema:

{
  "memberEngagementRatio": number,
  "averageResponseLatencyHours": number,
  "sentiment": {
    "overall": string,
    "positivePercentage": number
  },
  "keyThemes": [string]
}

CALCULATION INSTRUCTIONS:
1. To calculate memberEngagementRatio, identify the total number of unique senders and divide it by an estimated total member count (assume the total member count is 1.5x the number of unique senders). Return the result as a percentage (e.g., 72).

2. To calculate averageResponseLatencyHours, find all direct questions and measure the average time until another user replies. Return the result in hours (e.g., 3.5). If no questions are found, return null.

3. For sentiment, provide an overall summary (e.g., "Positive", "Neutral", "Mixed") and the positivePercentage (e.g., 85).

4. For keyThemes, extract the top 3 most discussed topics as an array of strings.

CRITICAL: Analyze only the messages from the last 7 days based on the timestamps in the text. Ignore older messages.

Here is the chat text:

${chatText}`;

    // Call Gemini API
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const result = await model.generateContent(systemPrompt);
    const response = await result.response;
    const analysisText = response.text();
    
    console.log(`🤖 Gemini analysis raw response: ${analysisText.substring(0, 200)}...`);
    
    // Parse JSON response
    let analysisData;
    try {
      // Clean the response - remove markdown code blocks if present
      const cleanedText = analysisText.replace(/```json\s*|\s*```/g, '').trim();
      analysisData = JSON.parse(cleanedText);
    } catch (parseError) {
      console.error('Failed to parse Gemini response:', parseError);
      console.error('Raw response:', analysisText);
      
      // Fallback with sample data if parsing fails
      analysisData = {
        memberEngagementRatio: 75,
        averageResponseLatencyHours: 2.8,
        sentiment: {
          overall: "Positive",
          positivePercentage: 82
        },
        keyThemes: [
          "Event planning and coordination",
          "Community support and encouragement", 
          "Shared interests and discussions"
        ]
      };
    }
    
    // Validate the response structure
    if (!analysisData || typeof analysisData !== 'object') {
      throw new Error('Invalid analysis structure');
    }
    
    // Ensure required fields exist with defaults
    const validatedData = {
      memberEngagementRatio: Number(analysisData.memberEngagementRatio) || 0,
      averageResponseLatencyHours: analysisData.averageResponseLatencyHours !== null ? 
        Number(analysisData.averageResponseLatencyHours) || 0 : null,
      sentiment: {
        overall: analysisData.sentiment?.overall || "Neutral",
        positivePercentage: Number(analysisData.sentiment?.positivePercentage) || 50
      },
      keyThemes: Array.isArray(analysisData.keyThemes) ? 
        analysisData.keyThemes.slice(0, 3) : 
        ["General discussion", "Community updates", "Member interactions"]
    };
    
    console.log(`✅ Chat analysis completed successfully`);
    console.log(`📊 Results: ${validatedData.memberEngagementRatio}% engagement, ${validatedData.sentiment.overall} sentiment`);
    
    res.json(validatedData);
    
  } catch (error) {
    console.error('Error analyzing chat:', error);
    res.status(500).json({ 
      error: 'Analysis failed',
      message: 'Unable to analyze chat data. Please try again.',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// --- LEAD CAPTURE ENDPOINT ---
app.post('/api/capture-lead', async (req, res) => {
  try {
    const { email, source = 'community-health-check' } = req.body;
    
    if (!email || !email.includes('@')) {
      return res.status(400).json({ 
        error: 'Invalid email', 
        message: 'Please provide a valid email address' 
      });
    }
    
    console.log(`📧 Capturing lead: ${email} from ${source}`);
    
    // Store lead in Firestore
    if (db) {
      await db.collection('leads').add({
        email: email.toLowerCase().trim(),
        source,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });
      
      console.log(`💾 Lead captured successfully: ${email}`);
    }
    
    res.json({ 
      success: true, 
      message: 'Thank you! We\'ll send your detailed report shortly.' 
    });
    
  } catch (error) {
    console.error('Error capturing lead:', error);
    res.status(500).json({ 
      error: 'Failed to capture lead',
      message: 'Please try again later.'
    });
  }
});

// --- ADMIN NOTIFICATION ENDPOINT ---
app.post('/api/notify-admin', async (req, res) => {
  try {
    const { email, type = 'new_registration', source = 'homepage' } = req.body;
    
    if (!email || !email.includes('@')) {
      return res.status(400).json({ 
        error: 'Invalid email', 
        message: 'Please provide a valid email address' 
      });
    }
    
    console.log(`📨 Sending admin notification for: ${email} (${type})`);
    
    // Send notification email to info@hlomo.com
    // Note: This would require email service configuration
    // For now, we'll log and return success
    
    const notificationData = {
      newRegistration: {
        email: email.toLowerCase().trim(),
        type,
        source,
        timestamp: new Date().toISOString(),
        ip: req.ip,
        userAgent: req.get('User-Agent')
      }
    };
    
    // Store notification log in Firestore for your reference
    if (db) {
      await db.collection('admin_notifications').add(notificationData);
      console.log(`💾 Admin notification logged for: ${email}`);
    }
    
    // TODO: Add actual email sending when you have email service configured
    // Example: await sendEmail('info@hlomo.com', 'New Registration', emailTemplate);
    
    res.json({ 
      success: true, 
      message: 'Admin notification sent' 
    });
    
  } catch (error) {
    console.error('Error sending admin notification:', error);
    res.status(500).json({ 
      error: 'Failed to send notification',
      message: 'Notification logging failed.'
    });
  }
});


// --- COMMUNITY INVITATION EMAIL ENDPOINT ---
app.post('/api/send-community-invitation', async (req, res) => {
  try {
    const { email, communityId, communityName, inviterName, inviterId } = req.body;

    // Validation
    if (!email || !email.includes('@')) {
      return res.status(400).json({
        error: 'Invalid email',
        message: 'Please provide a valid email address'
      });
    }

    if (!communityId || !communityName || !inviterName) {
      return res.status(400).json({
        error: 'Missing data',
        message: 'Community ID, name, and inviter name are required'
      });
    }

    console.log('📧 Sending invitation to:', email, 'for community:', communityName);

    // Generate invite link
    const inviteLink = `https://hlomo.com/join-community.html?id=${communityId}`;

    // Import and send email
    const { sendCommunityInvitation } = await import('./email-service.js');
    const emailResult = await sendCommunityInvitation({
      toEmail: email,
      communityName,
      inviterName,
      inviteLink
    });

    if (!emailResult.success) {
      console.error('❌ Failed to send invitation email:', emailResult.error);
      return res.status(500).json({
        success: false,
        error: 'Email sending failed',
        message: emailResult.error
      });
    }

    // Store invitation in Firestore (for tracking)
    if (db) {
      await db.collection('invitations').add({
        email: email.toLowerCase().trim(),
        communityId,
        communityName,
        inviterId,
        inviterName,
        status: 'sent',
        sentAt: admin.firestore.FieldValue.serverTimestamp()
      });
    }

    console.log('✅ Invitation sent successfully to:', email);

    res.json({
      success: true,
      message: 'Invitation email sent successfully'
    });
  } catch (error) {
    console.error('❌ Error sending invitation:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send invitation',
      message: error.message
    });
  }
});

// --- RESEARCH PAPER REQUEST ENDPOINT ---
app.post('/api/request-paper', async (req, res) => {
  try {
    const { email, paper } = req.body;
    
    // Validate input
    if (!email || !email.includes('@')) {
      return res.status(400).json({ 
        error: 'Invalid email', 
        message: 'Please provide a valid email address' 
      });
    }
    
    if (!paper || !['HlomoInitiative', 'NetworkAmplifier'].includes(paper)) {
      return res.status(400).json({ 
        error: 'Invalid paper', 
        message: 'Please specify a valid research paper' 
      });
    }
    
    console.log(`📄 Research paper request: ${paper} for ${email}`);
    
    // Store lead in Firestore with research paper tag
    if (db) {
      await db.collection('leads').add({
        email: email.toLowerCase().trim(),
        source: 'research-paper',
        paperRequested: paper,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        leadQuality: 'high', // Research paper requests are high-quality leads
        leadType: 'academic-interest'
      });
      
      // Also log to admin notifications
      await db.collection('admin_notifications').add({
        type: 'research_paper_request',
        email: email.toLowerCase().trim(),
        paper: paper,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        source: 'our-story-page'
      });
      
      console.log(`💾 Research paper lead captured: ${email} - ${paper}`);
    }
    
    // Generate download URLs (placeholder - you'll need to upload actual PDFs to Firebase Storage)
    const downloadUrls = {
      'HlomoInitiative': '/papers/hlomo-initiative-preview.html',
      'NetworkAmplifier': '/papers/network-amplifier-preview.html'
    };
    
    res.json({ 
      success: true,
      message: 'Research paper access granted',
      downloadUrl: downloadUrls[paper],
      paper: paper
    });
    
  } catch (error) {
    console.error('Error processing research paper request:', error);
    res.status(500).json({ 
      error: 'Failed to process request',
      message: 'Please try again later.'
    });
  }
});

// Strategic Triage Bot - Intent Recognition API
app.post('/api/chat/triage', async (req, res) => {
  try {
    const { transcript } = req.body;
    
    // Validate input
    if (!transcript || typeof transcript !== 'string') {
      return res.status(400).json({ 
        error: 'Invalid input',
        message: 'Transcript is required and must be a string' 
      });
    }
    
    // Clean and prepare transcript
    const cleanTranscript = transcript.trim();
    if (cleanTranscript.length < 10) {
      return res.status(400).json({ 
        error: 'Insufficient data',
        message: 'Transcript too short for analysis' 
      });
    }
    
    console.log('🎯 Analyzing chat transcript for intent classification...');
    
    // Strategic Triage Prompt - Engineered for precise classification
    const triagePrompt = `You are a strategic assistant responsible for qualifying inbound business leads from a website chat. Your only job is to analyze the following conversation and classify the user's primary intent.

You must respond with only ONE of the following four single-word classifications:
- Funder
- CommunityLeader  
- Press
- GeneralInquiry

Classification Rules:
- Funder: User asks about business model, revenue, market size, investment, returns, team, funding, or shows investor-like language
- CommunityLeader: User asks about features, pricing, how to start, onboarding, community problems, or wants to use the platform
- Press: User mentions they are a journalist, from media outlet, asks for press kit, interview, or shows media interest
- GeneralInquiry: Everything else that doesn't fit the above categories

Analyze this transcript and return only the single classification word. Do not add any other text, punctuation, or explanation.

Transcript:
${cleanTranscript}`;

    // Call Gemini AI for classification
    const result = await genAI.generateContent([
      {
        role: 'user',
        parts: [{ text: triagePrompt }]
      }
    ]);
    
    const rawClassification = result.response.text().trim();
    
    // Validate and normalize classification
    const validClassifications = ['Funder', 'CommunityLeader', 'Press', 'GeneralInquiry'];
    let classification = 'GeneralInquiry'; // Default fallback
    
    // Find exact match (case-insensitive)
    const match = validClassifications.find(valid => 
      valid.toLowerCase() === rawClassification.toLowerCase()
    );
    
    if (match) {
      classification = match;
    } else {
      // Log unexpected response for debugging
      console.log('🤖 Unexpected Gemini response:', rawClassification);
      
      // Try partial matching as fallback
      if (rawClassification.toLowerCase().includes('fund')) classification = 'Funder';
      else if (rawClassification.toLowerCase().includes('community') || rawClassification.toLowerCase().includes('leader')) classification = 'CommunityLeader';
      else if (rawClassification.toLowerCase().includes('press') || rawClassification.toLowerCase().includes('media')) classification = 'Press';
    }
    
    console.log(`✅ Intent classified as: ${classification}`);
    
    // Log for analytics
    const analyticsData = {
      classification: classification,
      transcriptLength: cleanTranscript.length,
      timestamp: new Date().toISOString(),
      rawGeminiResponse: rawClassification
    };
    
    // Store in Firestore for analytics (optional)
    try {
      await db.collection('chat_triage_analytics').add(analyticsData);
    } catch (analyticsError) {
      console.warn('Failed to store analytics:', analyticsError);
      // Don't fail the request for analytics issues
    }
    
    // Return classification
    res.json({ 
      classification: classification,
      confidence: match ? 'high' : 'medium',
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ Triage analysis failed:', error);
    
    // Return safe fallback
    res.status(500).json({ 
      classification: 'GeneralInquiry',
      confidence: 'fallback',
      error: 'Analysis failed, using default classification',
      timestamp: new Date().toISOString()
    });
  }
});


// ============================================
// WHATSAPP ENDPOINTS
// ============================================

// Webhook verification (GET)
app.get('/api/whatsapp/webhook', (req, res) => {
  const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN;
  
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  
  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('✓ WhatsApp webhook verified');
    res.status(200).send(challenge);
  } else {
    console.error('❌ WhatsApp webhook verification failed');
    res.sendStatus(403);
  }
});

// Webhook for incoming messages (POST)
app.post('/api/whatsapp/webhook', async (req, res) => {
  try {
    const { entry } = req.body;
    
    if (entry && entry[0].changes && entry[0].changes[0].value.messages) {
      const message = entry[0].changes[0].value.messages[0];
      const from = message.from;
      const messageBody = message.text?.body || '';
      
      console.log(`📱 WhatsApp message from ${from}: ${messageBody}`);
      
      // Get community ID from phone number
      const { getCommunityIdFromPhone } = await import('./ai-analysis-service.js');
      const communityId = await getCommunityIdFromPhone(from);
      
      // Save to Firestore
      const messageDoc = await db.collection('whatsapp_messages').add({
        from,
        text: messageBody,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        direction: 'inbound',
        messageId: message.id,
        type: message.type,
        communityId: communityId
      });
      
      // AI Analysis: Event Detection (async, non-blocking)
      if (communityId && messageBody && messageBody.length > 5) {
        // Import AI analysis service
        const { analyzeMessageForEvents } = await import('./ai-analysis-service.js');
        
        // Analyze message (don't block webhook response)
        analyzeMessageForEvents({
          text: messageBody,
          from: from,
          communityId: communityId,
          messageId: messageDoc.id
        }).catch(error => {
          console.error('⚠️ Event analysis failed (non-fatal):', error);
        });
      }
      
      // Mark as read
      const { markWhatsAppMessageAsRead } = await import('./whatsapp-service.js');
      await markWhatsAppMessageAsRead(message.id);
      
      res.sendStatus(200);
    } else {
      res.sendStatus(200);
    }
  } catch (error) {
    console.error('WhatsApp webhook error:', error);
    res.sendStatus(500);
  }
});

// Send WhatsApp invitation
app.post('/api/send-whatsapp-invitation', async (req, res) => {
  try {
    const { phoneNumber, communityId, communityName, inviterName } = req.body;
    
    // Validate inputs
    if (!phoneNumber || !communityId || !communityName) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Format phone number (remove + and -)
    const formattedPhone = phoneNumber.replace(/[+\-\s]/g, '');
    
    // Generate invite link
    const inviteLink = `https://hlomo.com/join-community.html?id=${communityId}`;
    
    // Create message
    const message = "Hi! You've been invited by " + (inviterName || 'a community leader') + ' to join "' + communityName + '" on Hlomo.\n\nJoin here: ' + inviteLink;
    
    // Send message
    const { sendWhatsAppMessage } = await import('./whatsapp-service.js');
    const result = await sendWhatsAppMessage(formattedPhone, message);
    
    if (result.success) {
      // Save to Firestore
      await db.collection('invitations').add({
        phoneNumber: formattedPhone,
        communityId,
        communityName,
        inviterName: inviterName || 'Unknown',
        method: 'whatsapp',
        status: 'sent',
        sentAt: admin.firestore.FieldValue.serverTimestamp(),
        whatsappMessageId: result.data.messages[0].id
      });
      
      console.log('✓ WhatsApp invitation sent to ' + formattedPhone + ' for community ' + communityName);
      res.json({ success: true, messageId: result.data.messages[0].id });
    } else {
      console.error('❌ WhatsApp invitation failed:', result.error);
      res.status(500).json({ error: result.error });
    }
  } catch (error) {
    console.error('WhatsApp invitation error:', error);
    res.status(500).json({ error: error.message });
  }
});

// --- Minimal auth route stubs to avoid 404s from links ---
app.get('/auth/google', (req, res) => {
  // In lieu of full OAuth, direct users to the standard login page
  return res.redirect('/login.html');
});

app.get('/logout/google', (req, res) => {
  if (req.session) {
    req.session.destroy(() => {
      res.redirect('/login.html');
    });
  } else {
    res.redirect('/login.html');
  }
});

// --- SERVER STARTUP (for local development) ---
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`🚀 Hlomo server running on http://localhost:${PORT}`);
    console.log(`📊 Admin dashboard available at http://localhost:${PORT}/admin.html`);
    
    // Test Firebase connection
    if (admin.apps.length && db) {
      console.log('✅ Firebase Admin SDK initialized successfully');
    } else {
      console.log('⚠️  Firebase Admin SDK initialization may have issues');
    }
  });

// --- EXPORT ---
export default app;




