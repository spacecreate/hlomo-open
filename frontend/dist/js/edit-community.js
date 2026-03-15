// public/js/edit-community.js

// API Configuration
function getApiBaseUrl() {
    const hostname = window.location.hostname;
    if (hostname === 'hlomo.com' || hostname === 'www.hlomo.com') {
        return 'https://hlomo-backend.onrender.com';
    }
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
        return 'http://localhost:3000';
    }
    return '';
}
const API_BASE = getApiBaseUrl();

import { auth, db } from './firebase-init.js';
import { 
    doc, 
    getDoc, 
    collection, 
    query, 
    where, 
    orderBy, 
    limit, 
    getDocs 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

function initializeEditPage() {
    const editCommunityForm = document.getElementById('edit-community-form');
    const createCommunityForm = document.getElementById('create-community-form');
    const communityNameInput = document.getElementById('community-name');
    const communityDescriptionInput = document.getElementById('community-description');
    const loadingState = document.getElementById('loading-state');
    const editFormContainer = document.getElementById('edit-form-container');
    const createNewContainer = document.getElementById('create-new-container');
    const errorMessage = document.getElementById('error-message');
    const successMessage = document.getElementById('success-message');
    
    // Get the community ID from the URL query parameter
    const urlParams = new URLSearchParams(window.location.search);
    const communityId = urlParams.get('id');
    const isCreateMode = !communityId || urlParams.get('create') === 'true';

    // Show appropriate container
    function showCreateMode() {
        loadingState.classList.add('hidden');
        editFormContainer.classList.add('hidden');
        createNewContainer.classList.remove('hidden');
        document.title = 'Create Community - Hlomo';
    }

    function showEditMode() {
        loadingState.classList.add('hidden');
        createNewContainer.classList.add('hidden');
        editFormContainer.classList.remove('hidden');
        document.title = 'Edit Community - Hlomo';
    }

    function showError(message) {
        errorMessage.querySelector('p').textContent = message;
        errorMessage.classList.remove('hidden');
        successMessage.classList.add('hidden');
    }

    function showSuccess(message) {
        successMessage.querySelector('p').textContent = message;
        successMessage.classList.remove('hidden');
        errorMessage.classList.add('hidden');
    }

    // Handle create mode vs edit mode
    if (isCreateMode) {
        showCreateMode();
    } else {
        showEditMode();
        // Fetch the current community data and populate the form
        async function fetchAndPopulateForm() {
            try {
                const communityRef = doc(db, 'communities', communityId);
                const communitySnap = await getDoc(communityRef);

                if (communitySnap.exists()) {
                    const communityData = communitySnap.data();
                    communityNameInput.value = communityData.name || '';
                    communityDescriptionInput.value = communityData.description || '';
                    
                    // Set checkboxes if data exists
                    document.getElementById('is-public').checked = communityData.isPublic || false;
                    document.getElementById('allow-join-requests').checked = communityData.allowJoinRequests || false;
                    
                    // Trigger character counter update
                    const event = new Event('input');
                    communityDescriptionInput.dispatchEvent(event);
                } else {
                    console.error('No such community!');
                    showError('Community not found.');
                    setTimeout(() => {
                        window.location.href = '/dashboard.html';
                    }, 2000);
                }
            } catch (error) {
                console.error('Error fetching community:', error);
                showError('Failed to load community data.');
            }
        }
        
        fetchAndPopulateForm();
    }

    // Handle the edit form submission
    if (editCommunityForm) {
        editCommunityForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const saveBtn = document.getElementById('save-btn');
            const originalText = saveBtn.textContent;
            saveBtn.textContent = 'Saving...';
            saveBtn.disabled = true;
            
            const updatedName = communityNameInput.value.trim();
            const updatedDescription = communityDescriptionInput.value.trim();
            const isPublic = document.getElementById('is-public').checked;
            const allowJoinRequests = document.getElementById('allow-join-requests').checked;

            try {
                const response = await fetch(`${API_BASE}/api/communities/${communityId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ 
                        name: updatedName, 
                        description: updatedDescription,
                        isPublic: isPublic,
                        allowJoinRequests: allowJoinRequests
                    })
                });

                if (!response.ok) {
                    const errorResult = await response.json();
                    throw new Error(errorResult.error || 'Failed to update community.');
                }

                showSuccess('Community updated successfully!');
                
                // Redirect after a short delay
                setTimeout(() => {
                    window.location.href = `/community.html?id=${communityId}`;
                }, 1500);

            } catch (error) {
                console.error('Error:', error);
                showError(error.message);
            } finally {
                saveBtn.textContent = originalText;
                saveBtn.disabled = false;
            }
        });
    }

    // Handle the create form submission
    if (createCommunityForm) {
        createCommunityForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const submitBtn = e.target.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            submitBtn.textContent = 'Creating...';
            submitBtn.disabled = true;
            
            const name = document.getElementById('new-community-name').value.trim();
            const description = document.getElementById('new-community-description').value.trim();

            try {
                const response = await fetch(`${API_BASE}/api/communities`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ 
                        name: name, 
                        description: description,
                        isPublic: false,
                        allowJoinRequests: true
                    })
                });

                if (!response.ok) {
                    const errorResult = await response.json();
                    throw new Error(errorResult.error || 'Failed to create community.');
                }

                const result = await response.json();
                
                // Redirect to the new community
                window.location.href = `/community.html?id=${result.communityId}`;

            } catch (error) {
                console.error('Error:', error);
                alert(error.message);
            } finally {
                submitBtn.textContent = originalText;
                submitBtn.disabled = false;
            }
        });
    }

    // Cancel buttons
    document.getElementById('cancel-btn')?.addEventListener('click', () => {
        if (communityId) {
            window.location.href = `/community.html?id=${communityId}`;
        } else {
            window.location.href = '/dashboard.html';
        }
    });

    document.getElementById('cancel-create-btn')?.addEventListener('click', () => {
        window.location.href = '/dashboard.html';
    });

    // Delete button
    document.getElementById('delete-btn')?.addEventListener('click', async () => {
        if (!confirm('Are you sure you want to delete this community? This action cannot be undone.')) {
            return;
        }

        try {
            const response = await fetch(`${API_BASE}/api/communities/${communityId}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' }
            });

            if (!response.ok) {
                const errorResult = await response.json();
                throw new Error(errorResult.error || 'Failed to delete community.');
            }

            alert('Community deleted successfully.');
            window.location.href = '/dashboard.html';

        } catch (error) {
            console.error('Error:', error);
            alert(error.message);
        }
    });

    // ============================================================================
    // WHATSAPP INVITATION FUNCTIONALITY
    // ============================================================================
    
    const whatsappForm = document.getElementById('whatsapp-invite-form');
    const whatsappPhoneInput = document.getElementById('whatsapp-phone');
    const whatsappStatusDiv = document.getElementById('whatsapp-status');
    const sendWhatsappBtn = document.getElementById('send-whatsapp-btn');
    const invitationsContainer = document.getElementById('invitations-container');
    
    /**
     * Display status message for WhatsApp operations
     */
    function showWhatsAppStatus(message, type = 'success') {
        whatsappStatusDiv.className = `mt-4 px-4 py-3 rounded-lg text-sm ${
            type === 'success' ? 'bg-green-100 border border-green-300 text-green-800' :
            type === 'error' ? 'bg-red-100 border border-red-300 text-red-800' :
            'bg-blue-100 border border-blue-300 text-blue-800'
        }`;
        whatsappStatusDiv.innerHTML = message;
        whatsappStatusDiv.classList.remove('hidden');
        
        // Auto-hide success messages after 5 seconds
        if (type === 'success') {
            setTimeout(() => {
                whatsappStatusDiv.classList.add('hidden');
            }, 5000);
        }
    }
    
    /**
     * Format phone number for display
     */
    function formatPhoneDisplay(phone) {
        // Remove all non-digits
        const cleaned = phone.replace(/\D/g, '');
        // Add + prefix if not present
        return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
    }
    
    /**
     * Load recent WhatsApp invitations from Firestore
     */
    async function loadWhatsAppInvitations() {
        if (!communityId) return;
        
        try {
            const invitationsRef = collection(db, 'invitations');
            const q = query(
                invitationsRef,
                where('communityId', '==', communityId),
                where('method', '==', 'whatsapp'),
                orderBy('sentAt', 'desc'),
                limit(5)
            );
            
            const querySnapshot = await getDocs(q);
            
            if (querySnapshot.empty) {
                invitationsContainer.innerHTML = '<p class="text-sm text-gray-500">No invitations sent yet</p>';
                return;
            }
            
            invitationsContainer.innerHTML = querySnapshot.docs.map(doc => {
                const data = doc.data();
                const sentDate = data.sentAt?.toDate();
                const timeAgo = sentDate ? getTimeAgo(sentDate) : 'Recently';
                
                return `
                    <div class="flex items-center justify-between py-2 px-3 bg-white rounded border border-gray-200">
                        <div class="flex items-center space-x-3">
                            <svg class="w-4 h-4 text-green-600" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                            </svg>
                            <div>
                                <p class="text-sm font-medium text-slate-900">${formatPhoneDisplay(data.phoneNumber)}</p>
                                <p class="text-xs text-gray-500">${timeAgo}</p>
                            </div>
                        </div>
                        <span class="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full">
                            ${data.status || 'sent'}
                        </span>
                    </div>
                `;
            }).join('');
            
        } catch (error) {
            console.error('Error loading WhatsApp invitations:', error);
        }
    }
    
    /**
     * Helper function to format time ago
     */
    function getTimeAgo(date) {
        const seconds = Math.floor((new Date() - date) / 1000);
        
        if (seconds < 60) return 'Just now';
        if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
        if (seconds < 2592000) return `${Math.floor(seconds / 86400)}d ago`;
        return date.toLocaleDateString();
    }
    
    /**
     * Handle WhatsApp invitation form submission
     */
    if (whatsappForm) {
        whatsappForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const phoneNumber = whatsappPhoneInput.value.trim();
            
            if (!phoneNumber) {
                showWhatsAppStatus('Please enter a phone number', 'error');
                return;
            }
            
            if (!communityId) {
                showWhatsAppStatus('Community ID not found', 'error');
                return;
            }
            
            // Get community name
            const communityName = document.getElementById('community-name')?.value || 'this community';
            
            // Get current user info
            const currentUser = auth.currentUser;
            if (!currentUser) {
                showWhatsAppStatus('You must be logged in to send invitations', 'error');
                return;
            }
            
            const inviterName = currentUser.displayName || 'A community leader';
            const inviterUid = currentUser.uid;
            
            // Disable button and show loading state
            sendWhatsappBtn.disabled = true;
            sendWhatsappBtn.innerHTML = `
                <svg class="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Sending...</span>
            `;
            
            showWhatsAppStatus('📤 Sending WhatsApp invitation...', 'info');
            
            try {
                // Use Firebase Function for WhatsApp invitations
                const { getFunctions, httpsCallable } = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-functions.js');
                const functions = getFunctions();
                const inviteResident = httpsCallable(functions, 'inviteResident');
                
                const result = await inviteResident({
                    communityId: communityId,
                    whatsappPhone: phoneNumber,
                    residentType: 'harmony' // Default to harmony for invitations
                });
                
                if (result.data.success) {
                    showWhatsAppStatus(
                        `✅ WhatsApp invitation sent successfully to ${formatPhoneDisplay(phoneNumber)}!`, 
                        'success'
                    );
                    whatsappPhoneInput.value = ''; // Clear input
                    
                    // Reload invitations list
                    setTimeout(() => loadWhatsAppInvitations(), 1000);
                } else {
                    throw new Error(result.data.error || 'Failed to send invitation');
                }
                
            } catch (error) {
                console.error('WhatsApp invitation error:', error);
                showWhatsAppStatus(
                    `❌ Failed to send invitation: ${error.message}`, 
                    'error'
                );
            } finally {
                // Re-enable button
                sendWhatsappBtn.disabled = false;
                sendWhatsappBtn.innerHTML = `
                    <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    <span>Send Invite</span>
                `;
            }
        });
        
        // Load existing invitations when in edit mode
        if (!isCreateMode && communityId) {
            loadWhatsAppInvitations();
        }
    }

    onAuthStateChanged(auth, (user) => {
        if (user) {
            // User is authenticated, initialization already handled above
        } else {
            window.location.href = '/auth.html';
        }
    });
}

document.addEventListener('firebase-ready', initializeEditPage);
