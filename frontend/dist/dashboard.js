// Civitas landing logic
if (window.location.search.includes('estate=civitas') || localStorage.getItem('estate_id') === 'civitas') {
    // Inject Civitas dashboard CSS
    const civitasCss = document.createElement('link');
    civitasCss.rel = 'stylesheet';
    civitasCss.href = '/css/civitas-dashboard.css';
    document.head.appendChild(civitasCss);
    // Hide generic widgets
    document.addEventListener('DOMContentLoaded', () => {
        document.querySelectorAll('.system-updates, .admin-widget').forEach(el => el.style.display = 'none');
        // Vault placeholder logic
        const vaultSection = document.getElementById('vault-section');
        if (vaultSection) {
            vaultSection.innerHTML = `<div class="bg-white border-2 border-hlomo-blue rounded-2xl p-8 text-center shadow-xl">
                <h2 class="font-playfair text-2xl mb-4 text-hlomo-blue">Sovereign Repository</h2>
                <p class="text-hlomo-orange font-bold">Waiting for Local Ingest</p>
                <div class="mt-4 text-slate-500 text-sm">Bring your CEO Playbook home. Upload your first artifact to activate the Vault.</div>
            </div>`;
        }
    });
}
// Dashboard functionality for Hlomo
// Uses Firebase modular SDK (v9+)

import { auth, db, functions } from '/js/firebase-init.js';
import { onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import { 
    collection, 
    query, 
    where, 
    getDocs,
    doc,
    getDoc,
    addDoc,
    serverTimestamp 
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';
import { 
    httpsCallable 
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-functions.js';

let currentUser = null;
let currentCommunityId = null; // Track selected community for Resident invites

// Initialize dashboard when Firebase is ready
document.addEventListener('firebase-ready', () => {
    console.log('✓ Dashboard initialized');
    
    // Check authentication
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            currentUser = user;
            console.log('✓ User authenticated:', user.email);
            await loadUserProfile(user);
            await loadUserCommunities(user);
        } else {
            // Redirect to auth page if not logged in
            window.location.href = '/auth.html';
        }
    });

    // Set up event listeners
    setupEventListeners();
});

// Load user profile information
async function loadUserProfile(user) {
    const userNameEl = document.getElementById('user-name');
    const userAvatarEl = document.getElementById('user-avatar');
    
    try {
        const userDocRef = doc(db, 'users', user.uid);
        const userDoc = await getDoc(userDocRef);
        
        if (userDoc.exists()) {
            const userData = userDoc.data();
            userNameEl.textContent = userData.displayName || user.displayName || 'User';
            if (userData.photoURL) {
                userAvatarEl.src = userData.photoURL;
            }
        } else {
            userNameEl.textContent = user.displayName || user.email.split('@')[0];
        }
    } catch (error) {
        console.error('Error loading user profile:', error);
        userNameEl.textContent = user.email.split('@')[0];
    }
}

// Load user's communities
async function loadUserCommunities(user) {
    const communitiesGrid = document.getElementById('communities-grid');
    const communitiesLoading = document.getElementById('communities-loading');
    const noCommunities = document.getElementById('no-communities');
    const communityCount = document.getElementById('community-count');
    
    try {
        // Query communities where user is a member
        const q = query(
            collection(db, 'communities'),
            where('memberIds', 'array-contains', user.uid)
        );
        
        const querySnapshot = await getDocs(q);
        
        // Hide loading
        communitiesLoading.style.display = 'none';
        
        if (querySnapshot.empty) {
            // Show no communities message
            noCommunities.classList.remove('hidden');
            communityCount.textContent = '0';
        } else {
            // Clear grid and display communities
            communitiesGrid.innerHTML = '';
            communityCount.textContent = querySnapshot.size;
            
            querySnapshot.forEach((docSnap) => {
                const community = docSnap.data();
                const communityCard = createCommunityCard(docSnap.id, community);
                communitiesGrid.appendChild(communityCard);
            });
        }
    } catch (error) {
        console.error('Error loading communities:', error);
        communitiesLoading.innerHTML = '<p class="text-red-500">Error loading communities. Please refresh the page.</p>';
    }
}

// Create community card HTML element
function createCommunityCard(communityId, community) {
    const card = document.createElement('div');
    card.className = 'community-card bg-white border-2 border-gray-200 rounded-xl p-6 hover:border-hlomo-orange transition cursor-pointer';
    
    const memberCount = community.memberIds ? community.memberIds.length : 0;
    const isOwner = currentUser && community.ownerId === currentUser.uid;
    
    // Handle card click to select community (for Resident invites)
    card.addEventListener('click', (e) => {
        // Don't trigger if clicking action buttons
        if (e.target.closest('button')) return;
        
        selectCommunity(communityId, community);
    });
    
    card.innerHTML = `
        <div class="flex items-start justify-between mb-4">
            <div class="w-12 h-12 bg-hlomo-orange rounded-lg flex items-center justify-center text-white font-bold text-xl">
                ${community.name ? community.name.charAt(0).toUpperCase() : 'C'}
            </div>
            ${isOwner ? '<span class="bg-blue-100 text-blue-800 text-xs font-semibold px-2 py-1 rounded">Owner</span>' : ''}
        </div>
        <h3 class="text-lg font-bold text-hlomo-blue mb-2">${community.name}</h3>
        <p class="text-gray-600 text-sm mb-4 line-clamp-2">${community.description || 'No description'}</p>
        <div class="flex items-center justify-between">
            <span class="text-sm text-gray-500">
                <svg class="w-4 h-4 inline mr-1" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z"></path>
                </svg>
                ${memberCount} member${memberCount !== 1 ? 's' : ''}
            </span>
            <div class="flex gap-2">
                ${isOwner ? `
                <button 
                    onclick="window.location.href='/manage-community.html?id=${communityId}'"
                    class="text-hlomo-orange hover:text-orange-600 font-semibold text-sm"
                >
                    Manage
                </button>
                <span class="text-gray-300">|</span>
                ` : ''}
                <button 
                    onclick="window.location.href='/community.html?id=${communityId}'"
                    class="text-hlomo-orange hover:text-orange-600 font-semibold text-sm"
                >
                    View →
                </button>
            </div>
        </div>
    `;
    
    return card;
}

// Select community for Resident invites
function selectCommunity(communityId, community) {
    currentCommunityId = communityId;
    
    // Update Resident invite buttons
    const inviteBroBtn = document.getElementById('invite-bro-btn');
    const inviteHarmonyBtn = document.getElementById('invite-harmony-btn');
    
    if (inviteBroBtn && inviteHarmonyBtn) {
        // Check if WhatsApp is connected
        const whatsappConnected = community.whatsappConnected || community.whatsappPhone;
        
        if (!whatsappConnected) {
            inviteBroBtn.disabled = true;
            inviteHarmonyBtn.disabled = true;
            inviteBroBtn.querySelector('.invite-bro-text').textContent = 'Connect WhatsApp First';
            inviteHarmonyBtn.querySelector('.invite-harmony-text').textContent = 'Connect WhatsApp First';
            return;
        }
        
        // Check if Residents already invited
        const broInvited = community.residents?.bro?.invited;
        const harmonyInvited = community.residents?.harmony?.invited;
        
        inviteBroBtn.disabled = broInvited;
        inviteHarmonyBtn.disabled = harmonyInvited;
        
        inviteBroBtn.dataset.communityId = communityId;
        inviteHarmonyBtn.dataset.communityId = communityId;
        
        inviteBroBtn.querySelector('.invite-bro-text').textContent = broInvited ? 'Already Invited' : 'Invite to ' + community.name;
        inviteHarmonyBtn.querySelector('.invite-harmony-text').textContent = harmonyInvited ? 'Already Invited' : 'Invite to ' + community.name;
    }
}

// Invite Resident (Steward or Harmony)
async function inviteResident(residentType) {
    if (!currentCommunityId) {
        alert('Please select a community first by clicking on a community card above.');
        return;
    }
    
    const btnId = residentType === 'bro' ? 'invite-bro-btn' : 'invite-harmony-btn';
    const btn = document.getElementById(btnId);
    const btnText = btn.querySelector(`.invite-${residentType}-text`);
    const originalText = btnText.textContent;
    
    try {
        btn.disabled = true;
        btnText.textContent = 'Inviting...';
        
        // Call Firebase function
        const inviteResidentFn = httpsCallable(functions, 'inviteResident');
        const result = await inviteResidentFn({
            communityId: currentCommunityId,
            residentType: residentType
        });
        
        console.log(`✓ ${residentType} invited:`, result.data);
        
        btnText.textContent = 'Invited! ✓';
        
        // Show success message
        alert(`${residentType.charAt(0).toUpperCase() + residentType.slice(1)} has been invited to your community! Check WhatsApp for the introduction message.`);
        
        // Reload communities to update button states
        setTimeout(() => {
            if (currentUser) {
                loadUserCommunities(currentUser);
            }
        }, 2000);
        
    } catch (error) {
        console.error(`Error inviting ${residentType}:`, error);
        alert(`Failed to invite ${residentType}: ${error.message}`);
        btnText.textContent = originalText;
        btn.disabled = false;
    }
}

// Setup event listeners
function setupEventListeners() {
    // Create Community button
    const createCommunityBtn = document.getElementById('create-community-btn');
    if (createCommunityBtn) {
        createCommunityBtn.addEventListener('click', () => {
            window.location.href = '/create-community.html';
        });
    }
    
    // All "create community" trigger buttons
    const createTriggers = document.querySelectorAll('.create-community-trigger');
    createTriggers.forEach(btn => {
        btn.addEventListener('click', () => {
            window.location.href = '/create-community.html';
        });
    });
    
    // Resident invite buttons
    const inviteBroBtn = document.getElementById('invite-bro-btn');
    const inviteHarmonyBtn = document.getElementById('invite-harmony-btn');
    
    if (inviteBroBtn) {
        inviteBroBtn.addEventListener('click', () => inviteResident('bro'));
    }
    
    if (inviteHarmonyBtn) {
        inviteHarmonyBtn.addEventListener('click', () => inviteResident('harmony'));
    }
}