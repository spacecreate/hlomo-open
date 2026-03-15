// public/js/profile.js
import { auth, db, storage } from './firebase-init.js';
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { doc, getDoc, setDoc, updateDoc, onSnapshot, collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";

let currentUser = null;
let cropper = null;
let unsubscribeProfileListener = null;

// Utility: Show success notification toast
function showSuccessNotification(title, message) {
    const notification = document.getElementById('success-notification');
    const titleElement = document.getElementById('notification-title');
    const messageElement = document.getElementById('notification-message');
    
    if (!notification || !titleElement || !messageElement) return;
    
    titleElement.textContent = title;
    messageElement.textContent = message;
    
    notification.classList.remove('hidden');
    
    // Auto-hide after 4 seconds
    setTimeout(() => {
        notification.classList.add('hidden');
    }, 4000);
}

function initializeProfilePage() {
    // DOM Elements
    const profileForm = document.getElementById('profile-form');
    const displayNameInput = document.getElementById('display-name');
    const profileEmailInput = document.getElementById('profile-email');
    const bioInput = document.getElementById('bio');
    const locationInput = document.getElementById('location');
    const profileAvatar = document.getElementById('profile-avatar');
    const successMessage = document.getElementById('success-message');
    const errorMessage = document.getElementById('error-message');
    const errorText = document.getElementById('error-text');
    const saveBtn = document.getElementById('save-profile-btn');
    const saveBtnText = document.getElementById('save-btn-text');
    const saveBtnSpinner = document.getElementById('save-btn-spinner');
    
    // Modal Elements
    const photoModal = document.getElementById('photo-modal');
    const avatarEditTrigger = document.getElementById('avatar-edit-trigger');
    const closeModal = document.getElementById('close-modal');
    const uploadPhotoBtn = document.getElementById('upload-photo-btn');
    const uploadBtnText = document.getElementById('upload-btn-text');
    const uploadBtnSpinner = document.getElementById('upload-btn-spinner');
    const removePhotoBtn = document.getElementById('remove-photo-btn');
    const photoInput = document.getElementById('photo-input');
    const modalStep1 = document.getElementById('modal-step-1');
    const modalStep2 = document.getElementById('modal-step-2');
    const cropImage = document.getElementById('crop-image');
    const cancelCropBtn = document.getElementById('cancel-crop-btn');
    const saveCropBtn = document.getElementById('save-crop-btn');
    const cropBtnText = document.getElementById('crop-btn-text');
    const cropBtnSpinner = document.getElementById('crop-btn-spinner');

    // Utility Functions
    function showMessage(element, message, isError = false) {
        if (isError) {
            errorText.textContent = message;
            errorMessage.classList.remove('hidden');
            successMessage.classList.add('hidden');
        } else {
            successMessage.textContent = message;
            successMessage.classList.remove('hidden');
            errorMessage.classList.add('hidden');
        }
        
        setTimeout(() => {
            element.classList.add('hidden');
        }, 5000);
    }

    function setLoadingState(button, textElement, spinnerElement, isLoading, originalText = '') {
        if (isLoading) {
            button.disabled = true;
            if (textElement) textElement.textContent = 'Loading...';
            if (spinnerElement) spinnerElement.classList.remove('hidden');
        } else {
            button.disabled = false;
            if (textElement) textElement.textContent = originalText;
            if (spinnerElement) spinnerElement.classList.add('hidden');
        }
    }

    function generateDefaultAvatar(displayName, email) {
        // Create a simple letter-based avatar as fallback
        const initials = displayName ? displayName.charAt(0).toUpperCase() : 
                        email ? email.charAt(0).toUpperCase() : '?';
        const canvas = document.createElement('canvas');
        canvas.width = 200;
        canvas.height = 200;
        const ctx = canvas.getContext('2d');
        
        // Background color based on first letter
        const colors = ['#F97316', '#1A2B44', '#10B981', '#8B5CF6', '#F59E0B'];
        const colorIndex = initials.charCodeAt(0) % colors.length;
        ctx.fillStyle = colors[colorIndex];
        ctx.fillRect(0, 0, 200, 200);
        
        // Text
        ctx.fillStyle = 'white';
        ctx.font = 'bold 80px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(initials, 100, 100);
        
        return canvas.toDataURL();
    }

    // Profile Loading and Updates
    function setupProfileListener(userId) {
        if (unsubscribeProfileListener) {
            unsubscribeProfileListener();
        }

        const userRef = doc(db, 'users', userId);
        unsubscribeProfileListener = onSnapshot(userRef, async (docSnapshot) => {
            if (docSnapshot.exists()) {
                const userData = docSnapshot.data();
                
                // Update form fields
                displayNameInput.value = userData.displayName || '';
                profileEmailInput.value = userData.email || currentUser.email || '';
                bioInput.value = userData.bio || '';
                locationInput.value = userData.location || '';
                
                // Update avatar
                if (userData.photoURL) {
                    profileAvatar.src = userData.photoURL;
                } else {
                    profileAvatar.src = generateDefaultAvatar(userData.displayName, userData.email || currentUser.email);
                }
                
                // Update navigation avatar if it exists
                const navAvatar = document.querySelector('#nav-user-avatar');
                if (navAvatar) {
                    navAvatar.src = profileAvatar.src;
                }
            } else {
                // No Firestore profile yet - create one with OAuth data if available
                const initialData = {
                    displayName: currentUser.displayName || '',
                    email: currentUser.email || '',
                    createdAt: new Date(),
                    updatedAt: new Date()
                };
                
                // Get photoURL from OAuth provider if available
                if (currentUser.photoURL) {
                    initialData.photoURL = currentUser.photoURL;
                }
                
                // Determine auth provider
                if (currentUser.providerData && currentUser.providerData.length > 0) {
                    const providerId = currentUser.providerData[0].providerId;
                    if (providerId === 'google.com') {
                        initialData.authProvider = 'google';
                    } else if (providerId === 'facebook.com') {
                        initialData.authProvider = 'facebook';
                    } else if (providerId === 'password') {
                        initialData.authProvider = 'email';
                    }
                }
                
                // Create the profile
                await setDoc(userRef, initialData);
            }
        });
    }

    // Profile Form Submission
    profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        if (!currentUser) return;
        
        setLoadingState(saveBtn, saveBtnText, saveBtnSpinner, true, 'Save Profile');
        
        try {
            const userRef = doc(db, 'users', currentUser.uid);
            const updateData = {
                displayName: displayNameInput.value.trim(),
                bio: bioInput.value.trim(),
                location: locationInput.value.trim(),
                updatedAt: new Date()
            };

            // Add email if it's provided
            if (profileEmailInput.value.trim()) {
                updateData.email = profileEmailInput.value.trim();
            }

            await setDoc(userRef, updateData, { merge: true });
            
            showMessage(successMessage, 'Profile updated successfully!');
            showSuccessNotification('✓ Profile Saved!', 'Your profile information has been updated');
        } catch (error) {
            console.error('Error updating profile:', error);
            showMessage(errorMessage, `Failed to update profile: ${error.message}`, true);
        } finally {
            setLoadingState(saveBtn, saveBtnText, saveBtnSpinner, false, 'Save Profile');
        }
    });

    // Photo Modal Management
    function openModal() {
        photoModal.classList.add('active');
        showModalStep1();
    }

    function closeModalHandler() {
        photoModal.classList.remove('active');
        showModalStep1();
        
        // Reset file input
        photoInput.value = '';
        
        // Destroy cropper if it exists
        if (cropper) {
            cropper.destroy();
            cropper = null;
        }
        
        // Reset loading states
        setLoadingState(saveCropBtn, cropBtnText, cropBtnSpinner, false, 'Save');
        setLoadingState(uploadPhotoBtn, uploadBtnText, uploadBtnSpinner, false, 'Upload a Photo');
        
        // Clear image src and onload handler
        cropImage.onload = null;
        cropImage.src = '';
        
        // Clear any error messages
        errorMessage.classList.add('hidden');
    }

    function showModalStep1() {
        modalStep1.classList.remove('hidden');
        modalStep2.classList.add('hidden');
    }

    function showModalStep2() {
        modalStep1.classList.add('hidden');
        modalStep2.classList.remove('hidden');
    }

    // Photo Upload and Cropping
    function handlePhotoSelect(event) {
        const file = event.target.files[0];
        if (!file) {
            console.log('No file selected');
            return;
        }

        setLoadingState(uploadPhotoBtn, uploadBtnText, uploadBtnSpinner, true, 'Upload a Photo');

        console.log('File selected:', file.name, file.type, file.size, 'bytes');

        // Validate file type
        const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/jpg'];
        if (!validTypes.includes(file.type)) {
            showMessage(errorMessage, 'Please select a JPG, PNG, or GIF file.', true);
            photoInput.value = ''; // Reset input
            setLoadingState(uploadPhotoBtn, uploadBtnText, uploadBtnSpinner, false, 'Upload a Photo');
            return;
        }

        // Validate file size (5MB max)
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (file.size > maxSize) {
            showMessage(errorMessage, `Image must be less than 5MB. Your file is ${(file.size / 1024 / 1024).toFixed(2)}MB.`, true);
            photoInput.value = ''; // Reset input
            setLoadingState(uploadPhotoBtn, uploadBtnText, uploadBtnSpinner, false, 'Upload a Photo');
            return;
        }

        console.log('File validation passed, loading image...');

        // Show cropping interface
        const reader = new FileReader();
        reader.onload = (e) => {
            cropImage.src = e.target.result;
            showModalStep2();
            
            // Destroy existing cropper if present
            if (cropper) {
                cropper.destroy();
                cropper = null;
            }
            
            // Wait for image to load before initializing cropper
            cropImage.onload = function() {
                cropper = new Cropper(cropImage, {
                    aspectRatio: 1,
                    viewMode: 2,
                    dragMode: 'move',
                    autoCropArea: 0.8,
                    restore: false,
                    guides: true,
                    center: true,
                    highlight: false,
                    cropBoxMovable: true,
                    cropBoxResizable: true,
                    toggleDragModeOnDblclick: false,
                    minCropBoxWidth: 100,
                    minCropBoxHeight: 100,
                    responsive: true,
                    background: false,
                    modal: true,
                    zoomOnWheel: true,
                });
                
                console.log('Cropper initialized successfully');
                setLoadingState(uploadPhotoBtn, uploadBtnText, uploadBtnSpinner, false, 'Upload a Photo');
            };
        };
        reader.readAsDataURL(file);
    }

    async function saveCroppedImage() {
        if (!cropper || !currentUser) {
            console.error('Cannot save: cropper or currentUser is null');
            return;
        }
        
        setLoadingState(saveCropBtn, cropBtnText, cropBtnSpinner, true, 'Save');
        
        try {
            // Get cropped canvas
            const canvas = cropper.getCroppedCanvas({
                width: 256,
                height: 256,
                minWidth: 256,
                minHeight: 256,
                maxWidth: 512,
                maxHeight: 512,
                fillColor: '#fff',
                imageSmoothingEnabled: true,
                imageSmoothingQuality: 'high',
            });
            
            if (!canvas) {
                throw new Error('Failed to create canvas from cropped image');
            }
            
            // Convert to blob
            const blob = await new Promise((resolve, reject) => {
                canvas.toBlob((blob) => {
                    if (blob) {
                        resolve(blob);
                    } else {
                        reject(new Error('Failed to create blob from canvas'));
                    }
                }, 'image/jpeg', 0.8);
            });
            
            console.log('Uploading blob:', blob.size, 'bytes');
            
            // Upload to Firebase Storage
            const storageRef = ref(storage, `users/${currentUser.uid}/profile.jpg`);
            console.log('Storage ref:', storageRef.fullPath);
            
            const snapshot = await uploadBytes(storageRef, blob);
            console.log('Upload complete, getting URL...');
            
            const downloadURL = await getDownloadURL(snapshot.ref);
            console.log('Download URL:', downloadURL);
            
            // Update Firestore
            const userRef = doc(db, 'users', currentUser.uid);
            await updateDoc(userRef, {
                photoURL: downloadURL,
                updatedAt: new Date()
            });
            
            console.log('Firestore updated successfully');
            
            // Reset file input
            photoInput.value = '';
            
            closeModalHandler();
            showMessage(successMessage, 'Profile picture updated successfully!');
            
            // Show success notification toast
            showSuccessNotification('✓ Picture Updated!', 'Your profile picture has been saved successfully');
            
        } catch (error) {
            console.error('Error uploading image:', error);
            console.error('Error code:', error.code);
            console.error('Error message:', error.message);
            showMessage(errorMessage, `Failed to upload image: ${error.message}`, true);
        } finally {
            // Always reset loading state
            setLoadingState(saveCropBtn, cropBtnText, cropBtnSpinner, false, 'Save');
        }
    }

    async function removePhoto() {
        if (!currentUser) return;
        
        if (!confirm('Are you sure you want to remove your profile picture?')) {
            return;
        }
        
        try {
            // Remove from Storage
            const storageRef = ref(storage, `users/${currentUser.uid}/profile.jpg`);
            try {
                await deleteObject(storageRef);
            } catch (error) {
                // File might not exist, that's okay
                console.log('No existing file to delete');
            }
            
            // Update Firestore
            const userRef = doc(db, 'users', currentUser.uid);
            await updateDoc(userRef, {
                photoURL: null,
                updatedAt: new Date()
            });
            
            closeModalHandler();
            showMessage(successMessage, 'Profile picture removed successfully!');
            showSuccessNotification('✓ Picture Removed', 'Your profile picture has been removed');
            
        } catch (error) {
            console.error('Error removing photo:', error);
            showMessage(errorMessage, 'Failed to remove photo. Please try again.', true);
        }
    }

    // Load user's communities
    async function loadUserCommunities(userId) {
        const communitiesListDiv = document.getElementById('communities-list');
        
        try {
            // Query communities where user is leader
            const communitiesRef = collection(db, 'communities');
            const q = query(communitiesRef, where('leaderId', '==', userId));
            const querySnapshot = await getDocs(q);
            
            if (querySnapshot.empty) {
                communitiesListDiv.innerHTML = `
                    <div class="text-center py-8">
                        <p class="text-gray-500 mb-4">You haven't created any communities yet.</p>
                        <a href="/dashboard.html" class="bg-hlomo-orange text-white font-semibold px-6 py-3 rounded-lg hover:bg-orange-600 transition inline-block">
                            Go to Dashboard
                        </a>
                    </div>
                `;
                return;
            }
            
            communitiesListDiv.innerHTML = '';
            
            querySnapshot.forEach((doc) => {
                const community = doc.data();
                const communityId = doc.id;
                
                const communityCard = document.createElement('div');
                communityCard.className = 'bg-gray-50 border border-gray-200 rounded-lg p-6';
                communityCard.innerHTML = `
                    <div class="flex items-center justify-between mb-4">
                        <h3 class="text-xl font-bold text-gray-800">${community.name || 'Unnamed Community'}</h3>
                        <span class="bg-green-100 text-green-800 text-xs font-semibold px-3 py-1 rounded-full">
                            ${community.memberCount || 0} members
                        </span>
                    </div>
                    ${community.description ? `<p class="text-gray-600 mb-4">${community.description}</p>` : ''}
                    <div class="flex gap-3">
                        <a href="/community.html?id=${communityId}" 
                           class="flex-1 bg-hlomo-blue text-white text-center font-semibold px-4 py-2 rounded-lg hover:bg-blue-900 transition">
                            View Community
                        </a>
                        ${community.whatsappPhone ? `
                            <button onclick="window.open('https://wa.me/${community.whatsappPhone.replace(/[^0-9]/g, '')}?text=Hello!%20I%27d%20like%20to%20join%20${encodeURIComponent(community.name)}', '_blank')" 
                                    class="flex-1 bg-green-600 text-white text-center font-semibold px-4 py-2 rounded-lg hover:bg-green-700 transition flex items-center justify-center gap-2">
                                <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                                </svg>
                                WhatsApp Invite
                            </button>
                        ` : `
                            <a href="/edit-community.html?id=${communityId}" 
                               class="flex-1 bg-gray-300 text-gray-700 text-center font-semibold px-4 py-2 rounded-lg hover:bg-gray-400 transition">
                                Setup WhatsApp
                            </a>
                        `}
                    </div>
                `;
                communitiesListDiv.appendChild(communityCard);
            });
            
        } catch (error) {
            console.error('Error loading communities:', error);
            communitiesListDiv.innerHTML = `
                <div class="text-center py-8">
                    <p class="text-red-500">Error loading communities. Please refresh the page.</p>
                </div>
            `;
        }
    }

    // Event Listeners
    avatarEditTrigger.addEventListener('click', openModal);
    closeModal.addEventListener('click', closeModalHandler);
    uploadPhotoBtn.addEventListener('click', () => photoInput.click());
    removePhotoBtn.addEventListener('click', removePhoto);
    photoInput.addEventListener('change', handlePhotoSelect);
    cancelCropBtn.addEventListener('click', closeModalHandler);
    saveCropBtn.addEventListener('click', saveCroppedImage);
    
    // Close modal on outside click
    photoModal.addEventListener('click', (e) => {
        if (e.target === photoModal) {
            closeModalHandler();
        }
    });

    // Auth State Management
    onAuthStateChanged(auth, (user) => {
        if (user) {
            currentUser = user;
            setupProfileListener(user.uid);
            loadUserCommunities(user.uid);
        } else {
            currentUser = null;
            if (unsubscribeProfileListener) {
                unsubscribeProfileListener();
                unsubscribeProfileListener = null;
            }
            window.location.href = '/login.html';
        }
    });
}

// Wait for Firebase to be ready
document.addEventListener('firebase-ready', initializeProfilePage);