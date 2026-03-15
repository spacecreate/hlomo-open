// dashboard.js (Phase 1 & 2: Visual Upgrade + Nudge Engine)
// Assumes Firebase is initialized and user is authenticated

import { getAuth, onAuthStateChanged } from "firebase/auth";
import { getFirestore, doc, getDoc, collection, getDocs, onSnapshot } from "firebase/firestore";

const auth = getAuth();
const db = getFirestore();

function setGreeting(user) {
  const greetingEl = document.querySelector("h1.text-3xl");
  if (greetingEl && user.displayName) {
    greetingEl.textContent = `Good Morning, ${user.displayName}`;
  }
}

function setCommunityStats(stats) {
  // IDs/classes from Gemini's design
  document.querySelector('[data-stat="members"]').textContent = stats.members;
  document.querySelector('[data-stat="events"]').textContent = stats.events;
  document.querySelector('[data-stat="questions"]').textContent = stats.questions;
  document.querySelector('[data-stat="sentiment"]').textContent = stats.sentiment;
}

function renderNudges(alerts) {
  const nudgeSection = document.getElementById("nudge-section");
  nudgeSection.innerHTML = ""; // Clear previous

  alerts.forEach(alert => {
    if (alert.type === "Silence") {
      nudgeSection.innerHTML += `
        <div class="bg-white p-5 rounded-xl border-l-4 border-indigo-500 shadow-sm card-hover flex justify-between items-start mb-4">
          <div>
            <h3 class="font-bold text-slate-800">Quiet Group Alert</h3>
            <p class="text-slate-600 text-sm mt-1">${alert.message || "Activity is down this week. Harmony suggests a check-in."}</p>
          </div>
          <button class="bg-indigo-100 text-indigo-700 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-indigo-200 transition" data-alert-id="${alert.id}" data-action="view-suggestion">
            View Suggestion
          </button>
        </div>
      `;
    }
    if (alert.type === "Unanswered") {
      nudgeSection.innerHTML += `
        <div class="bg-white p-5 rounded-xl border-l-4 border-amber-400 shadow-sm card-hover flex justify-between items-start mb-4">
          <div>
            <h3 class="font-bold text-slate-800">Confirm Event Details</h3>
            <p class="text-slate-600 text-sm mt-1">${alert.message || "Some people haven't RSVP'd yet."}</p>
          </div>
          <button class="bg-amber-100 text-amber-700 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-amber-200 transition" data-alert-id="${alert.id}" data-action="send-reminder">
            Send Reminder via Steward
          </button>
        </div>
      `;
    }
  });

  // Add event listeners for modal actions
  nudgeSection.querySelectorAll('button[data-action="view-suggestion"]').forEach(btn => {
    btn.addEventListener("click", (e) => {
      const alertId = btn.getAttribute("data-alert-id");
      showSuggestionModal(alertId, alerts);
    });
  });
  nudgeSection.querySelectorAll('button[data-action="send-reminder"]').forEach(btn => {
    btn.addEventListener("click", (e) => {
      const alertId = btn.getAttribute("data-alert-id");
      sendBroReminder(alertId, alerts);
    });
  });
}

function showSuggestionModal(alertId, alerts) {
  const alert = alerts.find(a => a.id === alertId);
  if (!alert) return;
  // Implement modal logic here, e.g.:
  alert("Harmony's Suggestion:\n\n" + (alert.suggestion || "No suggestion found."));
}

function sendBroReminder(alertId, alerts) {
  const alert = alerts.find(a => a.id === alertId);
  if (!alert) return;
  // Implement WhatsApp/Steward reminder logic here
  alert("Reminder sent via Steward:\n\n" + (alert.message || "No message found."));
}

// Resource Library: Dynamically load from Firestore 'vault' collection
function renderResourceLibrary(resources) {
  const libraryList = document.querySelector('.resource-library-list');
  if (!libraryList) return;
  libraryList.innerHTML = '';
  resources.forEach(resource => {
    const li = document.createElement('li');
    li.className = 'p-3 hover:bg-slate-50 rounded-lg transition cursor-pointer group';
    li.innerHTML = `
      <div class="flex items-center gap-3">
        <div class="${resource.iconColor || 'text-indigo-500 bg-indigo-50'} p-2 rounded"><i class="fas fa-file-pdf"></i></div>
        <div>
          <a href="${resource.url || '#'}" class="font-semibold text-slate-800 text-sm group-hover:text-indigo-600" tabindex="0" target="_blank" rel="noopener">${resource.title}</a>
          <p class="text-slate-400 text-xs">${resource.description || ''}</p>
        </div>
      </div>
    `;
    libraryList.appendChild(li);
  });
}

async function loadResourceLibrary() {
  const db = window.firebase && window.firebase.firestore ? window.firebase.firestore() : null;
  if (!db) return;
  const snapshot = await db.collection('vault').get();
  const resources = snapshot.docs.map(doc => doc.data());
  renderResourceLibrary(resources);
}

document.addEventListener('DOMContentLoaded', () => {
  loadResourceLibrary();
});

// Main logic
onAuthStateChanged(auth, async (user) => {
  if (!user) return;
  setGreeting(user);

  // Assume user has a primary community (for pilot, use the first one)
  const communitiesSnap = await getDocs(collection(db, "communities"));
  const community = communitiesSnap.docs[0]?.data();
  const communityId = communitiesSnap.docs[0]?.id;

  if (community) {
    // Populate Community Health stats
    const stats = {
      members: community.members?.length || 0,
      events: community.eventsCount || 0,
      questions: community.questionsAnswered || 0,
      sentiment: community.sentiment || "Unknown"
    };
    setCommunityStats(stats);

    // Listen for alerts (Nudge Engine)
    const alertsRef = collection(db, "communities", communityId, "alerts");
    onSnapshot(alertsRef, (snapshot) => {
      const alerts = [];
      snapshot.forEach(doc => {
        alerts.push({ id: doc.id, ...doc.data() });
      });
      renderNudges(alerts);
    });
  }
});