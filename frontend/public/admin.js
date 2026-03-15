/**
 * frontend/admin.js
 * The Sovereign Desk Logic - v2.1 (Builder + Bridge + Compactor)
 */

const firebaseConfig = {
  apiKey: "AIzaSyAJMoUQlev9Y8q0wAugmrXpW1Xeq9bldWg",
  authDomain: "hlomo-8ba54.firebaseapp.com",
  projectId: "hlomo-8ba54",
  storageBucket: "hlomo-8ba54.firebasestorage.app",
  messagingSenderId: "112604489010",
  appId: "1:112604489010:web:d6187165ff75b2f1a2e32b",
  measurementId: "G-GSLKS5ZT1F"
};

// Initialize Firebase
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const db = firebase.firestore();
const storage = firebase.storage();
const auth = firebase.auth();

// 🛑 WAIT FOR DOM LOAD 🛑
document.addEventListener('DOMContentLoaded', () => {
    console.log("🚀 Sovereign Desk v2.1 Loading...");

    // DOM Elements
    const form = document.getElementById('createCommunityForm');
    const communitiesList = document.getElementById('communitiesList');
    const editIdField = document.getElementById('editCommunityId');
    const submitBtn = document.getElementById('submitBtn');
    const cancelBtn = document.getElementById('cancelBtn');

    // 1. Authenticate (Anonymous is fine for now)
    auth.signInAnonymously().catch(console.error);

    // 2. Real-time Listener: Load Communities
    db.collection('communities').orderBy('createdAt', 'desc').onSnapshot((snapshot) => {
        communitiesList.innerHTML = ''; 
        if(snapshot.empty) {
            communitiesList.innerHTML = '<div class="text-gray-500 italic p-4">No communities found. Create one above!</div>';
            return;
        }
        snapshot.forEach((doc) => {
            renderCommunityCard(doc.id, doc.data());
        });
    }, (error) => {
        console.error("Error loading communities:", error);
        if (error.message.includes('index')) alert("⚠️ Missing Index! Check Console for the creation link.");
    });

    // 3. Handle Form Submit (Create OR Update)
    if(form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            // Gather Data
            const name = document.getElementById('name').value;
            const desc = document.getElementById('description').value;
            const code = document.getElementById('inviteCode').value;
            // Clean phone number (remove + or spaces)
            const phone = document.getElementById('adminPhone').value.replace(/\D/g, ''); 
            const docId = editIdField.value; // Are we editing?

            submitBtn.innerText = "Processing...";
            submitBtn.disabled = true;

            try {
                if (docId) {
                    // --- UPDATE MODE ---
                    await db.collection('communities').doc(docId).update({
                        name: name,
                        description: desc,
                        inviteCode: code,
                        adminPhone: phone,
                        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                    
                    // Link Admin Identity
                    await ensureAdminIsMember(phone, docId);
                    
                    alert('✅ Community Updated!');
                } else {
                    // --- CREATE MODE ---
                    const newDoc = await db.collection('communities').add({
                        name: name,
                        description: desc,
                        inviteCode: code,
                        adminPhone: phone,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                    
                    // Link Admin Identity
                    await ensureAdminIsMember(phone, newDoc.id);

                    alert('✅ Community Created & Linked to WhatsApp!');
                }
                resetForm();
            } catch (error) {
                console.error("Error:", error);
                alert('❌ Error: ' + error.message);
            } finally {
                submitBtn.disabled = false;
                // Text resets in resetForm() or stays "Save" if edit failed
            }
        });
    }

    // 4. Helper: Link Admin Identity (The Bridge)
    async function ensureAdminIsMember(phoneNumber, communityId) {
        if (!phoneNumber) return;

        const memberRef = db.collection('members').doc(phoneNumber);
        
        // Create or Update the Member Record
        await memberRef.set({
            phoneNumber: phoneNumber,
            currentCommunityId: communityId, // Switch them to this context
            communities: firebase.firestore.FieldValue.arrayUnion(communityId),
            isAdmin: true,
            lastActive: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        
        console.log(`🔗 Linked Admin ${phoneNumber} to Community ${communityId}`);
    }

// 5. Render Card (Now with PHOTO DISPLAY)
    function renderCommunityCard(id, data) {
        const card = document.createElement('div');
        card.className = 'bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden mb-4';
        
        // 1. Construct Image URL (Direct Bucket Link)
        // Note: This assumes the file exists. If not, we show a placeholder color.
        const imageUrl = `https://firebasestorage.googleapis.com/v0/b/${firebaseConfig.storageBucket}/o/communities%2F${id}%2Fcover_photo.jpg?alt=media`;

        card.innerHTML = `
            <div class="h-32 w-full bg-gray-200 relative">
                <img src="${imageUrl}" 
                     class="w-full h-full object-cover" 
                     onerror="this.style.display='none'" 
                     alt="Community Cover">
                <div class="absolute bottom-0 left-0 bg-gradient-to-t from-black/70 to-transparent p-4 w-full">
                     <h3 class="text-xl font-bold text-white flex items-center gap-2">
                        ${data.name}
                        <span class="text-xs bg-white/20 text-white px-2 py-0.5 rounded-full font-mono backdrop-blur-sm border border-white/30">
                            ${data.inviteCode || 'NO CODE'}
                        </span>
                    </h3>
                </div>
            </div>

            <div class="p-6 flex flex-col md:flex-row justify-between items-start gap-4">
                <div class="flex-grow">
                    <p class="text-gray-600">${data.description}</p>
                    <div class="flex items-center gap-2 mt-2 text-sm text-gray-500">
                        <span>👑 Admin: ${data.adminPhone || '<span class="text-red-500 font-bold">UNLINKED</span>'}</span>
                    </div>
                </div>
                
                <div class="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                    <button onclick="editCommunity('${id}', '${data.name}', '${data.description}', '${data.inviteCode}', '${data.adminPhone || ''}')" 
                            class="bg-yellow-50 text-yellow-700 px-4 py-2 rounded border border-yellow-200 hover:bg-yellow-100 transition text-sm font-medium w-full text-center">
                        ✏️ Edit / Link
                    </button>
                    
                    <label class="bg-gray-50 text-gray-700 px-4 py-2 rounded border border-gray-200 hover:bg-gray-100 transition text-sm font-medium cursor-pointer w-full text-center relative overflow-hidden">
                        <span id="uploadLabel-${id}">📸 Change Photo</span>
                        <input type="file" class="hidden" onchange="handleUpload(event, '${id}')">
                    </label>
                </div>
            </div>
        `;
        communitiesList.appendChild(card);
    }

    // 6. Edit Helper (Global function for onclick)
    window.editCommunity = (id, name, desc, code, phone) => {
        document.getElementById('name').value = name;
        document.getElementById('description').value = desc;
        document.getElementById('inviteCode').value = code;
        document.getElementById('adminPhone').value = phone;
        
        editIdField.value = id; // Set the Hidden ID
        
        // Change UI to "Edit Mode"
        submitBtn.textContent = "💾 Save Changes";
        submitBtn.classList.remove('bg-blue-600', 'hover:bg-blue-700');
        submitBtn.classList.add('bg-green-600', 'hover:bg-green-700');
        cancelBtn.classList.remove('hidden');
        
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // 7. Reset Form Helper
    window.resetForm = () => {
        form.reset();
        editIdField.value = '';
        
        submitBtn.textContent = "Create Community";
        submitBtn.classList.add('bg-blue-600', 'hover:bg-blue-700');
        submitBtn.classList.remove('bg-green-600', 'hover:bg-green-700');
        cancelBtn.classList.add('hidden');
    };

    // 8. Upload Logic (The Digital Compactor)
    window.handleUpload = async (event, communityId) => {
        const file = event.target.files[0];
        if (!file) return;

        const label = document.getElementById(`uploadLabel-${communityId}`);
        const originalText = label.innerText;
        label.innerText = "⏳...";

        try {
            const compressedBlob = await compressImage(file); // Use helper below
            const storageRef = storage.ref().child(`communities/${communityId}/cover_photo.jpg`);
            await storageRef.put(compressedBlob);
            
            label.innerText = "✅ Done";
            setTimeout(() => label.innerText = originalText, 2000);
            
            // Optional: Alert user
            // alert("Cover Photo Updated!");
        } catch (err) {
            console.error(err);
            alert("❌ Upload Error: " + err.message);
            label.innerText = "❌ Error";
        }
    };

    // 9. Image Compression Helper
    function compressImage(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (event) => {
                const img = new Image();
                img.src = event.target.result;
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let width = img.width;
                    let height = img.height;
                    const maxSize = 1600;

                    if (width > height) {
                        if (width > maxSize) {
                            height *= maxSize / width;
                            width = maxSize;
                        }
                    } else {
                        if (height > maxSize) {
                            width *= maxSize / height;
                            height = maxSize;
                        }
                    }
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);
                    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.8);
                };
                img.onerror = (err) => reject(err);
            };
            reader.onerror = (err) => reject(err);
        });
    }

});