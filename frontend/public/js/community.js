// WhatsApp Integration for Community
import { db, auth } from './firebase-init.js';
import { doc, updateDoc, getDoc, getDocs, onSnapshot, collection, query, where, orderBy, addDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-functions.js";

// Get community ID from URL
const urlParams = new URLSearchParams(window.location.search);
const communityId = urlParams.get('id');

// WhatsApp Modal Elements
const whatsappModal = document.getElementById('whatsapp-modal');
const whatsappConnectBtn = document.getElementById('whatsapp-connect-btn');
const closeWhatsappModal = document.getElementById('close-whatsapp-modal');
const cancelWhatsapp = document.getElementById('cancel-whatsapp');
const saveWhatsapp = document.getElementById('save-whatsapp');
const whatsappPhone = document.getElementById('whatsapp-phone');
const whatsappStatusText = document.getElementById('whatsapp-status-text');

let currentCommunity = null;

// Load community data and populate UI
async function loadCommunityData() {
    if (!communityId) {
        console.error('No community ID provided');
        return;
    }

    try {
        // Real-time listener for community data
        onSnapshot(doc(db, 'communities', communityId), (snapshot) => {
            if (snapshot.exists()) {
                currentCommunity = { id: snapshot.id, ...snapshot.data() };
                
                // Update UI elements
                const nameElement = document.getElementById('community-name');
                const descElement = document.getElementById('community-description');
                const memberCountElement = document.getElementById('member-count');
                
                if (nameElement) nameElement.textContent = currentCommunity.name || 'Community';
                if (descElement) descElement.textContent = currentCommunity.description || 'Welcome to your community!';
                if (memberCountElement) memberCountElement.textContent = currentCommunity.memberIds?.length || 0;
                
                // Load member list
                loadMemberList();
                
                // Load chat messages
                loadChatMessages();
                
                console.log('✅ Community loaded:', currentCommunity.name);
            } else {
                console.error('Community not found');
                window.location.href = '/';
            }
        });
    } catch (error) {
        console.error('Error loading community:', error);
    }
}

// Load community data and check WhatsApp status
async function initWhatsApp() {
    if (!communityId) return;

    try {
        const communityDoc = await getDoc(doc(db, 'communities', communityId));
        if (communityDoc.exists()) {
            currentCommunity = communityDoc.data();
            updateWhatsAppStatus();
        }
    } catch (error) {
        console.error('Error loading community:', error);
    }

    // Listen for WhatsApp messages
    listenForWhatsAppMessages();
}

// Load member list in sidebar
async function loadMemberList() {
    if (!currentCommunity || !currentCommunity.memberIds) return;
    
    const membersList = document.getElementById('member-list');
    if (!membersList) return;
    
    try {
        membersList.innerHTML = '<div class="text-gray-500 text-sm p-4">Loading members...</div>';
        
        const membersHTML = [];
        for (const memberId of currentCommunity.memberIds) {
            const userDoc = await getDoc(doc(db, 'users', memberId));
            if (userDoc.exists()) {
                const userData = userDoc.data();
                const isOwner = memberId === currentCommunity.createdBy;
                membersHTML.push(`
                    <div class="flex items-center gap-3 p-2 hover:bg-gray-50 rounded-lg">
                        <div class="w-10 h-10 bg-gradient-to-br from-hlomo-purple to-hlomo-blue rounded-full flex items-center justify-center text-white font-semibold">
                            ${(userData.displayName || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div class="flex-1 min-w-0">
                            <div class="font-medium text-sm text-gray-900 truncate">${userData.displayName || 'User'}</div>
                            <div class="text-xs text-gray-500">${isOwner ? '👑 Owner' : 'Member'}</div>
                        </div>
                        <div class="w-2 h-2 bg-green-500 rounded-full"></div>
                    </div>
                `);
            }
        }
        
        membersList.innerHTML = membersHTML.length > 0 
            ? membersHTML.join('') 
            : '<div class="text-gray-500 text-sm p-4">No members yet</div>';
            
    } catch (error) {
        console.error('Error loading members:', error);
        membersList.innerHTML = '<div class="text-red-500 text-sm p-4">Error loading members</div>';
    }
}

// Load chat messages
function loadChatMessages() {
    if (!communityId) return;
    
    const chatFeed = document.getElementById('messages-container');
    if (!chatFeed) return;
    
    try {
        // Query messages for this community
        const messagesRef = collection(db, 'messages');
        const q = query(
            messagesRef,
            where('communityId', '==', communityId),
            orderBy('timestamp', 'desc')
        );
        
        onSnapshot(q, (snapshot) => {
            const messages = [];
            snapshot.forEach(doc => {
                messages.push({ id: doc.id, ...doc.data() });
            });
            
            // Reverse to show oldest first
            messages.reverse();
            
            renderMessages(messages);
        });
    } catch (error) {
        console.error('Error loading messages:', error);
        chatFeed.innerHTML = `
            <div class="flex items-center justify-center h-full text-gray-500">
                <div class="text-center">
                    <p class="mb-2">Start the conversation!</p>
                    <p class="text-sm">Send your first message below</p>
                </div>
            </div>
        `;
    }
}

// Render messages in chat feed
function renderMessages(messages) {
    const chatFeed = document.getElementById('messages-container');
    if (!chatFeed) return;
    
    if (messages.length === 0) {
        chatFeed.innerHTML = `
            <div class="flex items-center justify-center h-full text-gray-500">
                <div class="text-center">
                    <p class="mb-2">No messages yet</p>
                    <p class="text-sm">Be the first to say hello! 👋</p>
                </div>
            </div>
        `;
        return;
    }
    
    const messagesHTML = messages.map(msg => {
        const timestamp = msg.timestamp?.toDate ? msg.timestamp.toDate() : new Date();
        const timeStr = timestamp.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        const isCurrentUser = msg.userId === auth.currentUser?.uid;
        
        return `
            <div class="flex gap-3 p-4 hover:bg-gray-50">
                <div class="w-10 h-10 bg-gradient-to-br from-hlomo-purple to-hlomo-blue rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0">
                    ${(msg.userName || 'U').charAt(0).toUpperCase()}
                </div>
                <div class="flex-1 min-w-0">
                    <div class="flex items-baseline gap-2 mb-1">
                        <span class="font-semibold text-gray-900">${msg.userName || 'User'}</span>
                        <span class="text-xs text-gray-500">${timeStr}</span>
                        ${isCurrentUser ? '<span class="text-xs text-hlomo-blue">You</span>' : ''}
                    </div>
                    <p class="text-gray-800 whitespace-pre-wrap break-words">${msg.text || ''}</p>
                </div>
            </div>
        `;
    }).join('');
    
    chatFeed.innerHTML = messagesHTML;
    
    // Scroll to bottom of chat
    chatFeed.scrollTop = chatFeed.scrollHeight;
}

function updateWhatsAppStatus() {
    if (currentCommunity?.whatsappPhone) {
        whatsappStatusText.textContent = '✓ Connected';
        whatsappConnectBtn.classList.remove('bg-green-50', 'text-green-700', 'hover:bg-green-100');
        whatsappConnectBtn.classList.add('bg-green-100', 'text-green-800');
        whatsappPhone.value = currentCommunity.whatsappPhone;
        
        // Show Resident invitation buttons when WhatsApp is connected
        const residentInvites = document.getElementById('resident-invites');
        if (residentInvites) {
            residentInvites.style.display = 'block';
            updateResidentStatus();
        }
    } else {
        whatsappStatusText.textContent = 'Connect WhatsApp';
        whatsappConnectBtn.classList.remove('bg-green-100', 'text-green-800');
        whatsappConnectBtn.classList.add('bg-green-50', 'text-green-700', 'hover:bg-green-100');
        
        // Hide Resident invitation buttons when WhatsApp is not connected
        const residentInvites = document.getElementById('resident-invites');
        if (residentInvites) {
            residentInvites.style.display = 'none';
        }
    }
}

function updateResidentStatus() {
    // Update Steward button status
    const broBtn = document.getElementById('invite-bro-btn');
    const broStatusText = document.getElementById('bro-status-text');
    if (currentCommunity?.residents?.bro?.invited) {
        broStatusText.textContent = '✓ Steward Active';
        broBtn.classList.add('opacity-75', 'cursor-not-allowed');
        broBtn.disabled = true;
    } else {
        broStatusText.textContent = 'Invite Steward (Logistics)';
        broBtn.classList.remove('opacity-75', 'cursor-not-allowed');
        broBtn.disabled = false;
    }
    
    // Update Harmony button status
    const harmonyBtn = document.getElementById('invite-harmony-btn');
    const harmonyStatusText = document.getElementById('harmony-status-text');
    if (currentCommunity?.residents?.harmony?.invited) {
        harmonyStatusText.textContent = '✓ Harmony Active';
        harmonyBtn.classList.add('opacity-75', 'cursor-not-allowed');
        harmonyBtn.disabled = true;
    } else {
        harmonyStatusText.textContent = 'Invite Harmony (Care)';
        harmonyBtn.classList.remove('opacity-75', 'cursor-not-allowed');
        harmonyBtn.disabled = false;
    }
}

// Open WhatsApp modal
if (whatsappConnectBtn) {
    whatsappConnectBtn.addEventListener('click', () => {
        whatsappModal.classList.remove('hidden');
    });
}

// Close modal handlers
[closeWhatsappModal, cancelWhatsapp].forEach(btn => {
    if (btn) {
        btn.addEventListener('click', () => {
            whatsappModal.classList.add('hidden');
        });
    }
});

// Save WhatsApp connection
if (saveWhatsapp) {
    saveWhatsapp.addEventListener('click', async () => {
        const phone = whatsappPhone.value.trim();
        
        if (!phone) {
            alert('Please enter a phone number');
            return;
        }

        // Basic phone validation
        if (!/^\+?\d{10,15}$/.test(phone.replace(/\s/g, ''))) {
            alert('Please enter a valid phone number (e.g., +27824148292)');
            return;
        }

        try {
            saveWhatsapp.disabled = true;
            saveWhatsapp.textContent = 'Connecting...';

            // Direct Firestore update (temporary solution until Cloud Functions deployed)
            const communityRef = doc(db, 'communities', communityId);
            const communitySnap = await getDoc(communityRef);
            
            if (!communitySnap.exists()) {
                throw new Error('Community not found. Please refresh the page and try again.');
            }

            // Verify user owns community
            const auth = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js');
            const currentUser = auth.getAuth().currentUser;
            if (!currentUser || communitySnap.data().createdBy !== currentUser.uid) {
                throw new Error('Only the community owner can connect WhatsApp');
            }

            await updateDoc(communityRef, {
                whatsappPhone: phone,
                whatsappConnected: true,
                whatsappConnectedAt: new Date().toISOString()
            });

            currentCommunity.whatsappPhone = phone;
            updateWhatsAppStatus();
            
            whatsappModal.classList.add('hidden');
            
            // Track WhatsApp connection (analytics)
            if (window.hlomoAnalytics) {
                window.hlomoAnalytics.trackWhatsAppConnected(communityId);
            }
            
            // Show success message
            showNotification('WhatsApp connected successfully!', 'success');
            
        } catch (error) {
            console.error('Error connecting WhatsApp:', error);
            
            // More detailed error message
            let errorMessage = 'Failed to connect WhatsApp. ';
            
            if (error.code === 'permission-denied' || error.code === 'functions/permission-denied') {
                errorMessage += 'You do not have permission to update this community. Please ensure you are the community owner.';
            } else if (error.code === 'unauthenticated' || error.code === 'functions/unauthenticated') {
                errorMessage += 'Please log in again and try.';
            } else if (error.code === 'not-found' || error.code === 'functions/not-found') {
                errorMessage += 'Community not found. Please refresh the page and try again.';
            } else if (error.code === 'invalid-argument' || error.code === 'functions/invalid-argument') {
                errorMessage += error.message || 'Invalid phone number format.';
            } else if (error.code === 'unavailable') {
                errorMessage += 'Network connection issue. Please check your internet and try again.';
            } else if (error.message) {
                errorMessage += error.message;
            } else {
                errorMessage += 'Please try again or contact support at hello@hlomo.com';
            }
            
            alert(errorMessage);
        } finally {
            saveWhatsapp.disabled = false;
            saveWhatsapp.textContent = 'Connect';
        }
    });
}

// Listen for WhatsApp messages in Firestore
function listenForWhatsAppMessages() {
    if (!communityId) return;

    const messagesQuery = query(
        collection(db, 'whatsapp_messages'),
        where('communityId', '==', communityId),
        orderBy('timestamp', 'desc')
    );

    onSnapshot(messagesQuery, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
            if (change.type === 'added') {
                const message = change.doc.data();
                displayWhatsAppMessage(message);
            }
        });
    });
}

// Display WhatsApp message in chat
function displayWhatsAppMessage(message) {
    const messagesArea = document.getElementById('messages-area');
    if (!messagesArea) return;

    const messageEl = document.createElement('div');
    messageEl.className = 'flex items-start space-x-3 mb-4';
    
    const time = message.timestamp ? new Date(message.timestamp.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Now';
    
    messageEl.innerHTML = `
        <div class="flex-shrink-0">
            <div class="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                <svg class="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                </svg>
            </div>
        </div>
        <div class="flex-1">
            <div class="flex items-baseline space-x-2 mb-1">
                <span class="font-semibold text-gray-900">${message.from || 'WhatsApp'}</span>
                <span class="text-xs text-gray-500">${time}</span>
                <span class="text-xs text-green-600 font-medium">via WhatsApp</span>
            </div>
            <div class="bg-green-50 rounded-lg p-3 border border-green-100">
                <p class="text-gray-800">${message.message || message.body || ''}</p>
            </div>
        </div>
    `;
    
    messagesArea.appendChild(messageEl);
    messagesArea.scrollTop = messagesArea.scrollHeight;
}

// Notification helper removed - see line 798 for the main implementation

// ============================================
// EVENT DETECTION FEATURE
// ============================================

/**
 * Show event detection success notification
 */
function showEventDetectionNotification() {
    const notification = document.getElementById('event-detection-notification');
    if (!notification) return;

    // Show notification with bounce animation
    notification.classList.remove('hidden');
    
    // Auto-hide after 3 seconds and reload page
    setTimeout(() => {
        notification.classList.add('hidden');
        // Reload page to show new event
        setTimeout(() => {
            location.reload();
        }, 500);
    }, 3000);
}

// ============================================
// COMMUNITY VAULT FUNCTIONALITY
// ============================================

/**
 * Load and display community vault (shared files)
 */
function loadCommunityVault() {
    if (!communityId) return;

    const vaultSection = document.getElementById('vault-section');
    const vaultGrid = document.getElementById('vault-grid');
    const vaultEmpty = document.getElementById('vault-empty');
    const vaultCountBadge = document.getElementById('vault-count-badge');
    const searchInput = document.getElementById('vault-search');
    const filterBtns = document.querySelectorAll('.vault-filter-btn');

    let allFiles = [];
    let currentFilter = 'all';
    let searchTerm = '';

    // Listen for files in this community's vault
    const vaultQuery = query(
        collection(db, 'vault'),
        where('communityId', '==', communityId),
        orderBy('uploadedAt', 'desc')
    );

    onSnapshot(vaultQuery, (snapshot) => {
        allFiles = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        renderVault();
    });

    // Search functionality
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            searchTerm = e.target.value.toLowerCase();
            renderVault();
        });
    }

    // Filter functionality
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active', 'bg-purple-600', 'text-white'));
            btn.classList.add('active', 'bg-purple-600', 'text-white');
            currentFilter = btn.dataset.filter;
            renderVault();
        });
    });

    function renderVault() {
        // Apply filters
        let filteredFiles = allFiles;

        // Filter by type
        if (currentFilter !== 'all') {
            filteredFiles = filteredFiles.filter(file => {
                if (currentFilter === 'images') return file.type?.startsWith('image/');
                if (currentFilter === 'documents') return file.type?.startsWith('application/') || file.type?.includes('document');
                if (currentFilter === 'videos') return file.type?.startsWith('video/');
                return true;
            });
        }

        // Filter by search term
        if (searchTerm) {
            filteredFiles = filteredFiles.filter(file => 
                file.name?.toLowerCase().includes(searchTerm) ||
                file.uploaderName?.toLowerCase().includes(searchTerm)
            );
        }

        // Show/hide section and empty state
        if (allFiles.length === 0) {
            vaultSection.classList.add('hidden');
            return;
        }

        vaultSection.classList.remove('hidden');
        vaultCountBadge.textContent = `${allFiles.length} file${allFiles.length !== 1 ? 's' : ''}`;

        if (filteredFiles.length === 0) {
            vaultGrid.classList.add('hidden');
            vaultEmpty.classList.remove('hidden');
            vaultEmpty.querySelector('p').textContent = searchTerm ? 'No files match your search' : 'No files in this category';
            return;
        }

        vaultGrid.classList.remove('hidden');
        vaultEmpty.classList.add('hidden');

        // Render file cards
        vaultGrid.innerHTML = filteredFiles.map(file => {
            const uploadDate = file.uploadedAt ? new Date(file.uploadedAt.toDate()).toLocaleDateString() : 'Unknown';
            const fileIcon = getFileIcon(file.type);
            const isImage = file.type?.startsWith('image/');

            return `
                <div class="bg-white rounded-lg border border-gray-200 overflow-hidden hover:shadow-lg transition-shadow cursor-pointer group">
                    <div class="aspect-square bg-gray-100 flex items-center justify-center overflow-hidden relative" onclick="window.openVaultFile('${file.id}')">
                        ${isImage ? 
                            `<img src="${file.url}" alt="${file.name}" class="w-full h-full object-cover group-hover:scale-105 transition-transform">` :
                            `<div class="text-5xl">${fileIcon}</div>`
                        }
                        <div class="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-10 transition-opacity"></div>
                    </div>
                    <div class="p-3">
                        <p class="text-sm font-medium text-gray-900 truncate mb-1" title="${file.name}">${file.name}</p>
                        <div class="flex items-center justify-between text-xs text-gray-500">
                            <span>${uploadDate}</span>
                            <span class="truncate max-w-[100px]" title="${file.uploaderName}">${file.uploaderName || 'Unknown'}</span>
                        </div>
                        <button 
                            onclick="window.downloadVaultFile('${file.url}', '${file.name}'); event.stopPropagation();"
                            class="mt-2 w-full px-3 py-1.5 bg-purple-50 text-purple-700 text-xs font-medium rounded hover:bg-purple-100 transition">
                            Download
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    function getFileIcon(type) {
        if (type?.startsWith('image/')) return '📷';
        if (type?.startsWith('video/')) return '🎥';
        if (type?.includes('pdf')) return '📕';
        if (type?.includes('document') || type?.includes('word')) return '📄';
        if (type?.includes('sheet') || type?.includes('excel')) return '📊';
        if (type?.includes('presentation') || type?.includes('powerpoint')) return '📊';
        return '📎';
    }
}

/**
 * Open vault file in new tab (for images/PDFs)
 */
window.openVaultFile = function(fileId) {
    const file = document.querySelector(`[data-file-id="${fileId}"]`);
    if (file) {
        const url = file.dataset.url;
        window.open(url, '_blank');
    }
};

/**
 * Download vault file
 */
window.downloadVaultFile = function(url, filename) {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification(`Downloading ${filename}...`, 'success');
};

/**
 * Index a file to the vault (called after upload)
 */
async function indexFileToVault(fileUrl, fileName, fileType, fileSize) {
    try {
        const vaultData = {
            communityId: communityId,
            name: fileName,
            url: fileUrl,
            type: fileType,
            size: fileSize,
            uploaderId: auth.currentUser.uid,
            uploaderName: auth.currentUser.displayName || auth.currentUser.email,
            uploadedAt: new Date(),
            searchableText: fileName.toLowerCase()
        };

        await addDoc(collection(db, 'vault'), vaultData);
        console.log('✓ File indexed to vault:', fileName);
    } catch (error) {
        console.error('Error indexing file to vault:', error);
    }
}

// ============================================
// NUDGE SYSTEM (SMART REMINDERS)
// ============================================

/**
 * Load and display community nudges (unanswered questions, reminders)
 */
function loadCommunityNudges() {
    if (!communityId) return;

    const nudgesSection = document.getElementById('nudges-section');
    const nudgesContainer = document.getElementById('nudges-container');
    const nudgesCountBadge = document.getElementById('nudges-count-badge');

    // Listen for nudges in this community
    const nudgesQuery = query(
        collection(db, 'nudges'),
        where('communityId', '==', communityId),
        where('status', '==', 'active'),
        orderBy('createdAt', 'desc')
    );

    onSnapshot(nudgesQuery, (snapshot) => {
        if (snapshot.empty) {
            nudgesSection.classList.add('hidden');
            return;
        }

        const nudges = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        // Show nudges section
        nudgesSection.classList.remove('hidden');
        nudgesCountBadge.textContent = nudges.length;

        // Render nudge cards
        nudgesContainer.innerHTML = nudges.map(nudge => {
            const createdDate = nudge.createdAt ? new Date(nudge.createdAt.toDate()) : new Date();
            const hoursSince = Math.floor((new Date() - createdDate) / (1000 * 60 * 60));
            
            let icon, iconColor, title, description, actionText;

            switch (nudge.type) {
                case 'unanswered_question':
                    icon = '❓';
                    iconColor = 'text-blue-600';
                    title = 'Unanswered Question';
                    description = `"${nudge.questionText?.substring(0, 100)}${nudge.questionText?.length > 100 ? '...' : ''}"`;
                    actionText = 'View & Answer';
                    break;
                case 'silent_member':
                    icon = '😴';
                    iconColor = 'text-purple-600';
                    title = `${nudge.memberName || 'A member'} hasn't posted in ${Math.floor(nudge.daysSilent)} days`;
                    description = 'Maybe check in with them?';
                    actionText = 'Send Message';
                    break;
                case 'rsvp_reminder':
                    icon = '📅';
                    iconColor = 'text-green-600';
                    title = 'RSVP Reminder';
                    description = `${nudge.eventTitle} is in ${Math.floor(nudge.hoursUntil)} hours. ${nudge.pendingCount} members haven't responded.`;
                    actionText = 'View Event';
                    break;
                case 'pending_decision':
                    icon = '🤔';
                    iconColor = 'text-orange-600';
                    title = 'Pending Decision';
                    description = nudge.decisionText || 'A decision needs to be made';
                    actionText = 'Review';
                    break;
                default:
                    icon = '💡';
                    iconColor = 'text-gray-600';
                    title = nudge.title || 'Reminder';
                    description = nudge.message || '';
                    actionText = 'View';
            }

            return `
                <div class="bg-white rounded-lg p-4 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                    <div class="flex items-start gap-3">
                        <div class="text-2xl ${iconColor} flex-shrink-0">${icon}</div>
                        <div class="flex-1 min-w-0">
                            <h4 class="font-semibold text-gray-900 mb-1">${title}</h4>
                            <p class="text-sm text-gray-600 mb-2">${description}</p>
                            <div class="flex items-center justify-between">
                                <span class="text-xs text-gray-500">${hoursSince}h ago</span>
                                <button 
                                    onclick="window.handleNudge('${nudge.id}', '${nudge.type}')"
                                    class="text-xs bg-orange-600 text-white px-4 py-1.5 rounded-lg hover:bg-orange-700 transition font-medium">
                                    ${actionText}
                                </button>
                            </div>
                        </div>
                        <button 
                            onclick="window.dismissNudge('${nudge.id}')"
                            class="text-gray-400 hover:text-gray-600 transition flex-shrink-0">
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                            </svg>
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }, (error) => {
        console.error('Error loading nudges:', error);
    });
}

/**
 * Handle nudge action (view question, send message, etc.)
 */
window.handleNudge = async function(nudgeId, nudgeType) {
    try {
        const nudgeDoc = await getDoc(doc(db, 'nudges', nudgeId));
        if (!nudgeDoc.exists()) return;

        const nudge = nudgeDoc.data();

        switch (nudgeType) {
            case 'unanswered_question':
                // Scroll to the message containing the question
                if (nudge.messageId) {
                    const messageEl = document.querySelector(`[data-message-id="${nudge.messageId}"]`);
                    if (messageEl) {
                        messageEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        messageEl.classList.add('ring-2', 'ring-blue-500');
                        setTimeout(() => messageEl.classList.remove('ring-2', 'ring-blue-500'), 3000);
                    }
                }
                break;
            case 'rsvp_reminder':
                // Scroll to event
                if (nudge.eventId) {
                    const eventEl = document.querySelector(`[data-event-id="${nudge.eventId}"]`);
                    if (eventEl) {
                        eventEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                }
                break;
            case 'silent_member':
                showNotification(`Consider reaching out to ${nudge.memberName}!`, 'info');
                break;
        }

        // Mark nudge as acted upon
        await updateDoc(doc(db, 'nudges', nudgeId), {
            actedOn: true,
            actedAt: new Date()
        });

    } catch (error) {
        console.error('Error handling nudge:', error);
    }
};

/**
 * Dismiss a nudge
 */
window.dismissNudge = async function(nudgeId) {
    try {
        await updateDoc(doc(db, 'nudges', nudgeId), {
            status: 'dismissed',
            dismissedAt: new Date()
        });
        showNotification('Reminder dismissed', 'success');
    } catch (error) {
        console.error('Error dismissing nudge:', error);
        showNotification('Failed to dismiss reminder', 'error');
    }
};

/**
 * Load and display community events
 */
function loadCommunityEvents() {
    if (!communityId) return;

    const eventsSection = document.getElementById('events-section');
    const eventsContainer = document.getElementById('events-container');
    const eventsCountBadge = document.getElementById('events-count-badge');

    let previousEventCount = 0;
    let isFirstLoad = true;

    // Listen for events in this community
    const eventsQuery = query(
        collection(db, 'events'),
        where('communityId', '==', communityId),
        where('status', 'in', ['pending_confirmation', 'confirmed', 'proposed']),
        orderBy('date', 'asc')
    );

    onSnapshot(eventsQuery, (snapshot) => {
        if (snapshot.empty) {
            eventsSection.classList.add('hidden');
            return;
        }

        const events = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        // Check if new event was added (not on first load)
        if (!isFirstLoad && events.length > previousEventCount) {
            console.log('🎉 New event detected! Showing notification...');
            showEventDetectionNotification();
        }
        
        previousEventCount = events.length;
        isFirstLoad = false;

        // Show events section
        eventsSection.classList.remove('hidden');
        eventsCountBadge.textContent = events.length;

        // Render event cards
        eventsContainer.innerHTML = events.map(event => {
            const eventDate = event.datetime ? new Date(event.datetime) : 
                             (event.date ? new Date(event.date + 'T' + (event.time || '10:00')) : null);
            
            const dateDisplay = eventDate ? 
                `${eventDate.toLocaleDateString('en-ZA', { weekday: 'short', month: 'short', day: 'numeric' })} at ${eventDate.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}` :
                'Date TBC';

            const statusColor = event.status === 'confirmed' ? 'green' : 
                              event.status === 'proposed' ? 'yellow' : 'blue';
            
            const statusBg = `bg-${statusColor}-50`;
            const statusBorder = `border-${statusColor}-200`;
            const statusText = `text-${statusColor}-700`;
            const statusBadge = `bg-${statusColor}-100 text-${statusColor}-700`;

            return `
                <div class="bg-gradient-to-r from-green-50 to-blue-50 border ${statusBorder} rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                    <div class="flex items-start justify-between">
                        <div class="flex-1">
                            <div class="flex items-center gap-2 mb-2">
                                <h4 class="font-semibold text-gray-900">${event.title || 'Community Event'}</h4>
                                ${event.isProposal ? 
                                    `<span class="${statusBadge} text-xs px-2 py-0.5 rounded-full font-medium">Proposed</span>` : 
                                    ''}
                            </div>
                            <div class="flex items-center text-sm text-gray-600 mb-1">
                                <svg class="w-4 h-4 mr-1.5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                                </svg>
                                <span>${dateDisplay}</span>
                            </div>
                            ${event.location ? `
                                <div class="flex items-center text-sm text-gray-600">
                                    <svg class="w-4 h-4 mr-1.5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                                    </svg>
                                    <span>${event.location}</span>
                                </div>
                            ` : ''}
                            ${event.confidence ? `
                                <div class="mt-2 text-xs text-gray-500">
                                    AI detected with ${event.confidence} confidence
                                </div>
                            ` : ''}
                        </div>
                        <div class="flex flex-col gap-2 ml-4">
                            ${eventDate ? `
                                <button onclick="addEventToCalendar('${event.id}')" 
                                        class="text-xs bg-green-600 text-white px-3 py-1.5 rounded-lg hover:bg-green-700 transition font-medium whitespace-nowrap">
                                    Add to Calendar
                                </button>
                            ` : ''}
                            ${event.status !== 'confirmed' ? `
                                <button onclick="confirmEvent('${event.id}')" 
                                        class="text-xs bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 transition font-medium whitespace-nowrap">
                                    Confirm
                                </button>
                            ` : ''}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }, (error) => {
        console.error('Error loading events:', error);
    });
}

/**
 * Add event to calendar (download .ics file)
 */
window.addEventToCalendar = async function(eventId) {
    try {
        const eventDoc = await getDoc(doc(db, 'events', eventId));
        if (!eventDoc.exists()) {
            showNotification('Event not found');
            return;
        }

        const event = eventDoc.data();
        const eventDate = event.datetime ? new Date(event.datetime) : 
                         (event.date ? new Date(event.date + 'T' + (event.time || '10:00')) : null);

        if (!eventDate) {
            showNotification('Event date not set');
            return;
        }

        // Generate .ics file content
        const icsContent = generateICSFile(event, eventDate);
        
        // Create download link
        const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${(event.title || 'event').replace(/[^a-z0-9]/gi, '_').toLowerCase()}.ics`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        showNotification('Calendar event downloaded');
    } catch (error) {
        console.error('Error adding to calendar:', error);
        showNotification('Failed to download calendar event');
    }
};

/**
 * Confirm an event
 */
window.confirmEvent = async function(eventId) {
    try {
        await updateDoc(doc(db, 'events', eventId), {
            status: 'confirmed',
            confirmedAt: new Date().toISOString()
        });
        showNotification('Event confirmed!');
    } catch (error) {
        console.error('Error confirming event:', error);
        showNotification('Failed to confirm event');
    }
};

/**
 * Generate ICS file content
 */
function generateICSFile(event, eventDate) {
    const formatDate = (date) => {
        return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    };

    const endDate = new Date(eventDate);
    endDate.setHours(endDate.getHours() + 1); // Default 1 hour duration

    return `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//hlomo//Community Events//EN
BEGIN:VEVENT
UID:${event.id}@hlomo.com
DTSTAMP:${formatDate(new Date())}
DTSTART:${formatDate(eventDate)}
DTEND:${formatDate(endDate)}
SUMMARY:${event.title || 'Community Event'}
DESCRIPTION:Detected from community message: "${event.originalMessage?.substring(0, 100) || ''}"
LOCATION:${event.location || ''}
STATUS:CONFIRMED
SEQUENCE:0
END:VEVENT
END:VCALENDAR`;
}

/**
 * Invite a Resident (Steward or Harmony)
 */
async function inviteResident(residentType) {
    if (!communityId) {
        showNotification('Community ID not found', 'error');
        return;
    }
    
    if (!auth.currentUser) {
        showNotification('Please log in to invite Residents', 'error');
        return;
    }
    
    try {
        showNotification(`Inviting ${residentType === 'bro' ? 'Steward' : 'Harmony'}...`, 'info');
        
        const functions = getFunctions();
        const inviteResidentFn = httpsCallable(functions, 'inviteResident');
        
        const result = await inviteResidentFn({ 
            communityId, 
            residentType 
        });
        
        showNotification(result.data.message, 'success');
        
        // Refresh community data to update button states
        const communityDoc = await getDoc(doc(db, 'communities', communityId));
        if (communityDoc.exists()) {
            currentCommunity = communityDoc.data();
            updateWhatsAppStatus();
        }
    } catch (error) {
        console.error('Error inviting resident:', error);
        showNotification(error.message || 'Failed to invite Resident', 'error');
    }
}

/**
 * Update community overview section
 */
async function updateCommunityOverview() {
    const overviewSection = document.getElementById('community-overview');
    const eventDetectionInfo = document.getElementById('event-detection-info');
    
    if (!overviewSection || !currentCommunity) return;
    
    try {
        // Count events
        const eventsQuery = query(
            collection(db, 'events'),
            where('communityId', '==', communityId)
        );
        const eventsSnapshot = await getDocs(eventsQuery);
        const eventCount = eventsSnapshot.size;
        
        // Count vault files
        const vaultQuery = query(
            collection(db, 'communities', communityId, 'vault')
        );
        const vaultSnapshot = await getDocs(vaultQuery);
        const vaultCount = vaultSnapshot.size;
        
        // Get member count
        const memberCount = currentCommunity.memberIds?.length || 0;
        
        // Determine if this is a new community (no events, no files, few members)
        const isNewCommunity = eventCount === 0 && vaultCount === 0 && memberCount <= 1;
        
        if (isNewCommunity) {
            // Show event detection info for new communities
            eventDetectionInfo.classList.remove('hidden');
            overviewSection.classList.add('hidden');
        } else {
            // Show overview for established communities
            eventDetectionInfo.classList.add('hidden');
            overviewSection.classList.remove('hidden');
            
            // Update overview stats
            document.getElementById('overview-community-name').textContent = currentCommunity.name || 'Your Community';
            document.getElementById('overview-community-desc').textContent = currentCommunity.description || 'Community activity and updates';
            document.getElementById('overview-member-count').textContent = memberCount;
            document.getElementById('overview-event-count').textContent = eventCount;
            document.getElementById('overview-vault-count').textContent = vaultCount;
        }
    } catch (error) {
        console.error('Error updating community overview:', error);
        // Default to showing info box on error
        eventDetectionInfo.classList.remove('hidden');
        overviewSection.classList.add('hidden');
    }
}

// Initialize on load
document.addEventListener('DOMContentLoaded', async () => {
    loadCommunityData(); // CRITICAL: Load community data first
    initWhatsApp();
    loadCommunityEvents(); // Load events feature
    loadCommunityVault(); // Load vault feature
    loadCommunityNudges(); // Load nudge system
    initInviteModal(); // Initialize invite members modal
    updateCommunityOverview(); // Show community stats overview
    
    // Add Resident invitation button handlers
    const inviteBroBtn = document.getElementById('invite-bro-btn');
    const inviteHarmonyBtn = document.getElementById('invite-harmony-btn');
    
    if (inviteBroBtn) {
        inviteBroBtn.addEventListener('click', () => inviteResident('bro'));
    }
    
    if (inviteHarmonyBtn) {
        inviteHarmonyBtn.addEventListener('click', () => inviteResident('harmony'));
    }

    // Check if we should show first-time helper
    const showHelper = urlParams.get('showHelper');
    const communityName = urlParams.get('communityName');
    if (showHelper === 'true' && communityName) {
        const { FirstTimeHelper } = await import('./first-time-helper.js');
        if (FirstTimeHelper.shouldShow()) {
            window.firstTimeHelper = new FirstTimeHelper(communityId, decodeURIComponent(communityName));
            window.firstTimeHelper.show();
        }
    }
});

// ============================================
// INVITE MEMBERS FUNCTIONALITY
// ============================================

let activeInviteToken = null;
let activeWhatsAppShareLink = '';

function initInviteModal() {
    const inviteMembersBtn = document.getElementById('invite-members-btn');
    const inviteModal = document.getElementById('invite-members-modal');
    const closeModalBtn = document.getElementById('close-invite-modal');
    const cancelEmailBtn = document.getElementById('cancel-email-invite');
    
    const tabEmail = document.getElementById('tab-email');
    const tabLink = document.getElementById('tab-link');
    const emailContent = document.getElementById('email-invite-content');
    const linkContent = document.getElementById('link-invite-content');
    
    const emailForm = document.getElementById('email-invite-form');
    const generateLinkBtn = document.getElementById('generate-link-btn');
    const copyLinkBtn = document.getElementById('copy-link-btn');
    
    // Debug logging
    console.log('🔍 Invite Modal Initialization:', {
        hasButton: !!inviteMembersBtn,
        hasModal: !!inviteModal,
        buttonElement: inviteMembersBtn,
        modalElement: inviteModal
    });
    
    // Open modal
    if (inviteMembersBtn && inviteModal) {
        inviteMembersBtn.addEventListener('click', () => {
            console.log('✅ Invite button clicked!');
            inviteModal.classList.remove('hidden');
        });
    } else {
        console.error('❌ Invite modal initialization failed:', {
            missingButton: !inviteMembersBtn,
            missingModal: !inviteModal
        });
    }
    
    // Close modal
    const closeModal = () => {
        inviteModal.classList.add('hidden');
        resetInviteModal();
    };
    
    if (closeModalBtn) closeModalBtn.addEventListener('click', closeModal);
    if (cancelEmailBtn) cancelEmailBtn.addEventListener('click', closeModal);
    
    // Close on outside click
    inviteModal.addEventListener('click', (e) => {
        if (e.target === inviteModal) closeModal();
    });
    
    // Tab switching
    if (tabEmail) {
        tabEmail.addEventListener('click', () => {
            tabEmail.classList.add('active', 'text-hlomo-orange', 'border-hlomo-orange');
            tabEmail.classList.remove('text-gray-500');
            tabLink.classList.remove('active', 'text-hlomo-orange', 'border-hlomo-orange');
            tabLink.classList.add('text-gray-500');
            emailContent.classList.remove('hidden');
            linkContent.classList.add('hidden');
        });
    }
    
    if (tabLink) {
        tabLink.addEventListener('click', async () => {
            tabLink.classList.add('active', 'text-hlomo-orange', 'border-hlomo-orange');
            tabLink.classList.remove('text-gray-500');
            tabEmail.classList.remove('active', 'text-hlomo-orange', 'border-hlomo-orange');
            tabEmail.classList.add('text-gray-500');
            linkContent.classList.remove('hidden');
            emailContent.classList.add('hidden');
            
            // Auto-generate link when tab is opened (if not already generated)
            const linkInput = document.getElementById('generated-link');
            if (!linkInput || !linkInput.value) {
                console.log('🔗 Auto-generating invite link...');
                await generateInviteLink();
            }
        });
    }
    
    // Email invitation form
    if (emailForm) {
        emailForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await sendEmailInvitation();
        });
    }
    
    // Generate link
    if (generateLinkBtn) {
        generateLinkBtn.addEventListener('click', async () => {
            await generateInviteLink();
        });
    }
    
    // Copy link
    if (copyLinkBtn) {
        copyLinkBtn.addEventListener('click', () => {
            const linkInput = document.getElementById('generated-link');
            linkInput.select();
            navigator.clipboard.writeText(linkInput.value);
            copyLinkBtn.innerHTML = '✓ Copied!';
            copyLinkBtn.classList.add('bg-green-600');
            copyLinkBtn.classList.remove('bg-hlomo-blue');
            setTimeout(() => {
                copyLinkBtn.innerHTML = '📋 Copy';
                copyLinkBtn.classList.remove('bg-green-600');
                copyLinkBtn.classList.add('bg-hlomo-blue');
            }, 2000);
        });
    }
    
    // Share buttons
    const shareWhatsApp = document.getElementById('share-whatsapp');
    const shareEmail = document.getElementById('share-email');
    const shareCopy = document.getElementById('share-copy');
    let revokeBtn = document.getElementById('revoke-link-btn');

    if (!revokeBtn && linkContent) {
        revokeBtn = document.createElement('button');
        revokeBtn.id = 'revoke-link-btn';
        revokeBtn.type = 'button';
        revokeBtn.disabled = true;
        revokeBtn.className = 'mt-3 px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold disabled:opacity-50';
        revokeBtn.textContent = 'Revoke Key';
        linkContent.appendChild(revokeBtn);
    }
    
    if (shareWhatsApp) {
        shareWhatsApp.addEventListener('click', () => {
            const link = activeWhatsAppShareLink || document.getElementById('generated-link').value;
            const text = encodeURIComponent(`Hello Steward. My Sovereign Key is: ${activeInviteToken || ''}`);
            if (!link) {
                showNotification('Generate a key first', 'error');
                return;
            }
            window.location.href = `whatsapp://send?phone=27722017574&text=${text}`;
        });
    }
    
    if (shareEmail) {
        shareEmail.addEventListener('click', () => {
            const link = document.getElementById('generated-link').value;
            const subject = encodeURIComponent(`Join ${currentCommunity?.name || 'our community'} on hlomo`);
            const body = encodeURIComponent(`Hi!\n\nI'd like to invite you to join ${currentCommunity?.name || 'our community'} on hlomo.\n\nClick here to join: ${link}\n\nSee you there!`);
            window.location.href = `mailto:?subject=${subject}&body=${body}`;
        });
    }
    
    if (shareCopy) {
        shareCopy.addEventListener('click', () => {
            const link = activeWhatsAppShareLink || document.getElementById('generated-link').value;
            const text = `Join ${currentCommunity?.name || 'our community'} via Sovereign Key: ${link}`;
            navigator.clipboard.writeText(text);
            shareCopy.innerHTML = '✓ Copied!';
            shareCopy.classList.add('bg-green-600');
            shareCopy.classList.remove('bg-gray-600');
            setTimeout(() => {
                shareCopy.innerHTML = '📱 Copy & Share';
                shareCopy.classList.remove('bg-green-600');
                shareCopy.classList.add('bg-gray-600');
            }, 2000);
        });
    }

    if (revokeBtn) {
        revokeBtn.addEventListener('click', async () => {
            await revokeActiveInvite();
        });
    }
}

async function sendEmailInvitation() {
    const emailInput = document.getElementById('invite-email');
    const senderNameInput = document.getElementById('invite-sender-name');
    const messageInput = document.getElementById('invite-message');
    const sendBtn = document.getElementById('send-email-invite');
    const btnText = document.getElementById('email-invite-text');
    const spinner = document.getElementById('email-invite-spinner');
    const successDiv = document.getElementById('email-success');
    const successMsg = document.getElementById('email-success-message');
    
    const email = emailInput.value.trim();
    const senderName = senderNameInput.value.trim() || auth.currentUser?.displayName || auth.currentUser?.email || 'A community member';
    const message = messageInput.value.trim();
    
    if (!email) {
        showNotification('Please enter an email address', 'error');
        return;
    }
    
    try {
        // Set loading state
        sendBtn.disabled = true;
        btnText.textContent = 'Sending...';
        spinner.classList.remove('hidden');
        successDiv.classList.add('hidden');
        
        const functions = getFunctions();
        const inviteMemberFn = httpsCallable(functions, 'inviteMemberByEmail');
        
        const result = await inviteMemberFn({
            communityId,
            email,
            inviterName: senderName,
            communityName: currentCommunity?.name || 'Community',
            message: message || null
        });
        
        // Show success
        successMsg.textContent = `Invitation sent to ${email}! They'll receive an email with instructions to join.`;
        successDiv.classList.remove('hidden');
        
        // Reset form
        emailInput.value = '';
        messageInput.value = '';
        
        showNotification('Invitation sent successfully!', 'success');
        
    } catch (error) {
        console.error('Error sending invitation:', error);
        
        let errorMsg = 'Failed to send invitation. ';
        
        // Provide helpful error messages based on error code
        if (error.code === 'functions/not-found') {
            errorMsg += 'The email service is not configured. Please contact support at hello@hlomo.com';
        } else if (error.code === 'functions/unauthenticated') {
            errorMsg += 'Please log in again and try.';
        } else if (error.code === 'functions/permission-denied') {
            errorMsg += 'Only community admins can send invitations.';
        } else if (error.code === 'functions/invalid-argument') {
            errorMsg += 'Please check the email address format.';
        } else if (error.message && error.message.includes('RESEND') || error.message.includes('API')) {
            errorMsg += 'The email service is not configured yet. Please use the "Share Link" option instead, or contact support at hello@hlomo.com';
        } else if (error.message) {
            errorMsg += error.message;
        } else {
            errorMsg += 'Please try using the "Share Link" option instead, or contact support at hello@hlomo.com';
        }
        
        showNotification(errorMsg, 'error');
    } finally {
        sendBtn.disabled = false;
        btnText.textContent = 'Send Invitation';
        spinner.classList.add('hidden');
    }
}

async function generateInviteLink() {
    const generateBtn = document.getElementById('generate-link-btn');
    const btnText = document.getElementById('generate-link-text');
    const spinner = document.getElementById('generate-link-spinner');
    const linkContainer = document.getElementById('generated-link-container');
    const linkInput = document.getElementById('generated-link');
    const expiryText = document.getElementById('link-expiry-text');
    
    try {
        // Set loading state
        generateBtn.disabled = true;
        btnText.textContent = 'Generating...';
        spinner.classList.remove('hidden');
        
        const functions = getFunctions();
        const generateLinkFn = httpsCallable(functions, 'generateInvite');
        
        const result = await generateLinkFn({
            communityId,
            mode: 'single',
            maxUses: 1,
            ttlHours: 48
        });

        activeInviteToken = result.data.inviteToken;
        activeWhatsAppShareLink = result.data.whatsAppShareLink || result.data.inviteLink;

        // Display the link
        linkInput.value = activeWhatsAppShareLink;
        
        const expiryDate = new Date(result.data.expiresAt);
        expiryText.textContent = `Expires on ${expiryDate.toLocaleDateString()} at ${expiryDate.toLocaleTimeString()}`;
        
        linkContainer.classList.remove('hidden');
        
        const revokeBtn = document.getElementById('revoke-link-btn');
        if (revokeBtn) {
            revokeBtn.disabled = false;
        }

        showNotification('Sovereign Key generated. Share via WhatsApp.', 'success');
        
    } catch (error) {
        console.error('Error generating link:', error);
        showNotification(error.message || 'Failed to generate link', 'error');
    } finally {
        generateBtn.disabled = false;
        btnText.textContent = '🔗 Generate Invite Link';
        spinner.classList.add('hidden');
    }
}

function resetInviteModal() {
    // Reset email form
    document.getElementById('email-invite-form').reset();
    document.getElementById('email-success').classList.add('hidden');
    
    // Reset link generation
    document.getElementById('generated-link-container').classList.add('hidden');
    activeInviteToken = null;
    activeWhatsAppShareLink = '';
    const revokeBtn = document.getElementById('revoke-link-btn');
    if (revokeBtn) {
        revokeBtn.disabled = true;
    }
    
    // Reset to email tab
    document.getElementById('tab-email').click();
}

async function revokeActiveInvite() {
    if (!activeInviteToken) {
        showNotification('No active key to revoke', 'error');
        return;
    }

    try {
        const functions = getFunctions();
        const revokeFn = httpsCallable(functions, 'revokeInvite');
        await revokeFn({ inviteToken: activeInviteToken });

        activeInviteToken = null;
        activeWhatsAppShareLink = '';
        const linkInput = document.getElementById('generated-link');
        if (linkInput) {
            linkInput.value = '';
        }

        const revokeBtn = document.getElementById('revoke-link-btn');
        if (revokeBtn) {
            revokeBtn.disabled = true;
        }

        showNotification('Invite key revoked', 'success');
    } catch (error) {
        console.error('Error revoking invite:', error);
        showNotification(error.message || 'Failed to revoke key', 'error');
    }
}

function showNotification(message, type = 'info') {
    // Simple notification - you can enhance this with a better UI
    const colors = {
        success: '#10B981',
        error: '#EF4444',
        info: '#3B82F6'
    };
    
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${colors[type]};
        color: white;
        padding: 16px 24px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        font-weight: 600;
        max-width: 400px;
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.opacity = '0';
        notification.style.transition = 'opacity 0.3s';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}
