// public/js/admin.js

export function setupAdminPage(firebase) {
        // Estate creation modal logic
        const db = firebase.firestore();
        const createEstateBtn = document.getElementById('create-estate-btn');
        const createEstateModal = document.getElementById('create-estate-modal');
        const confirmCreateEstateBtn = document.getElementById('confirm-create-estate-btn');
        const cancelCreateEstateBtn = document.getElementById('cancel-create-estate-btn');
        createEstateBtn.addEventListener('click', () => {
            createEstateModal.style.display = 'flex';
        });
        cancelCreateEstateBtn.addEventListener('click', () => {
            createEstateModal.style.display = 'none';
        });
        confirmCreateEstateBtn.addEventListener('click', async () => {
            const name = document.getElementById('new-estate-name').value.trim();
            const persona = document.getElementById('new-estate-persona').value;
            if (!name) { alert('Estate name required.'); return; }
            try {
                await db.collection('estates').doc(name).set({
                    name,
                    persona,
                    created_by: firebase.auth().currentUser.email,
                    created_at: new Date(),
                    residents: [firebase.auth().currentUser.email]
                });
                alert('Estate created!');
                createEstateModal.style.display = 'none';
                loadEstates(db);
            } catch (e) {
                alert('Failed to create estate: ' + e.message);
            }
        });
    const db = firebase.firestore();
    const auth = firebase.auth();
    const functions = firebase.functions();

    const ui = new firebaseui.auth.AuthUI(auth);
    handleAuthState(ui, auth, db);

    document.getElementById('logout-btn').addEventListener('click', () => {
        auth.signOut();
    });

    // Modal listeners
    const modal = document.getElementById('confirmation-modal');
    document.getElementById('send-broadcast').addEventListener('click', () => {
        const message = document.getElementById('broadcast-message').value;
        if (message.trim()) {
            document.getElementById('modal-message-preview').textContent = `Message: "${message}"`;
            modal.style.display = 'flex';
        } else {
            alert("Broadcast message cannot be empty.");
        }
    });
    document.getElementById('cancel-broadcast-btn').addEventListener('click', () => modal.style.display = 'none');
    document.getElementById('confirm-broadcast-btn').addEventListener('click', () => sendBroadcast(db, functions));
}


function handleAuthState(ui, auth, db) {
    auth.onAuthStateChanged(async (user) => {
        const authContainer = document.getElementById('auth-container');
        const dashboardContainer = document.getElementById('dashboard-container');
        
        if (user) {
            const idTokenResult = await user.getIdTokenResult();
            if (idTokenResult.claims.admin) {
                console.log("Admin user authenticated:", user.email);
                authContainer.style.display = 'none';
                dashboardContainer.style.display = 'block';
                loadEstates(db);
            // Load all estates for the current admin
            async function loadEstates(db) {
                const estateList = document.getElementById('estate-list');
                if (!estateList) return;
                estateList.innerHTML = '';
                const user = firebase.auth().currentUser;
                if (!user) return;
                const estatesSnap = await db.collection('estates').where('residents', 'array-contains', user.email).get();
                if (estatesSnap.empty) {
                    estateList.innerHTML = '<p>No estates found. Use "Create New Estate" to begin.</p>';
                    return;
                }
                estatesSnap.forEach(doc => {
                    const est = doc.data();
                    const div = document.createElement('div');
                    div.className = 'estate-list-item';
                    div.innerHTML = `<strong>${est.name}</strong> (Persona: ${est.persona}) <button class='btn btn-secondary btn-sm' data-id='${doc.id}'>Select</button>`;
                    div.querySelector('button').addEventListener('click', () => {
                        window.selectedEstateId = doc.id;
                        loadPendingItems(db);
                    });
                    estateList.appendChild(div);
                });
                // Optionally, select the first estate by default
                if (!window.selectedEstateId && !estatesSnap.empty) {
                    window.selectedEstateId = estatesSnap.docs[0].id;
                    loadPendingItems(db);
                }
            }
            } else {
                console.log("Non-admin user signed in. Access denied.");
                alert("You are not authorized to view this page.");
                auth.signOut();
                window.location.href = '/';
            }
        } else {
            console.log("User is signed out. Showing auth UI.");
            authContainer.style.display = 'flex';
            dashboardContainer.style.display = 'none';
            startAuthUI(ui);
        }
    });
}

function startAuthUI(ui) {
    ui.start('#firebaseui-auth-container', {
        signInOptions: [
            firebase.auth.EmailAuthProvider.PROVIDER_ID
        ],
        signInSuccessUrl: '/admin.html',
        callbacks: {
            signInSuccessWithAuthResult: function(authResult, redirectUrl) {
                return false; // Prevents redirect
            }
        }
    });
}

async function loadPendingItems(db) {
    const grid = document.getElementById('pending-bazaar-grid');
    const noItemsMsg = document.getElementById('no-pending-bazaar');
    grid.innerHTML = '';

    // Use selected estate or first available
    const user = firebase.auth().currentUser;
    let estateId = window.selectedEstateId;
    if (!estateId) {
        const estatesSnap = await db.collection('estates').where('residents', 'array-contains', user.email).get();
        if (!estatesSnap.empty) {
            estateId = estatesSnap.docs[0].id;
            window.selectedEstateId = estateId;
        } else {
            return;
        }
    }
    const q = db.collection(`estates/${estateId}/bazaar`).where("is_approved", "==", false);
    
    try {
        const snapshot = await q.get();
        if (snapshot.empty) {
            noItemsMsg.style.display = 'block';
            return;
        }

        noItemsMsg.style.display = 'none';
        snapshot.forEach(doc => {
            const item = doc.data();
            const card = document.createElement('div');
            card.className = 'bazaar-item-card';
            card.innerHTML = `
                <img src="${item.image_url}" alt="${item.item_name}">
                <div class="bazaar-item-card-content">
                    <h3>${item.item_name}</h3>
                    <p>Price: ${item.price}</p>
                    <p>Submitted by: ${item.submitted_by_name || 'N/A'}</p>
                    <div class="bazaar-item-actions">
                        <button class="btn btn-decline" data-id="${doc.id}">Decline</button>
                        <button class="btn btn-approve" data-id="${doc.id}">Approve</button>
                    </div>
                </div>
            `;
            grid.appendChild(card);
        });

        // Add event listeners for new buttons
        grid.querySelectorAll('.btn-approve').forEach(btn => {
            btn.addEventListener('click', () => handleApproval(db, estateId, btn.dataset.id, true));
        });
        grid.querySelectorAll('.btn-decline').forEach(btn => {
            btn.addEventListener('click', () => handleApproval(db, estateId, btn.dataset.id, false));
        });

    } catch (error) {
        console.error("Error loading pending items: ", error);
        noItemsMsg.textContent = 'Error loading items.';
        noItemsMsg.style.display = 'block';
    }
}

async function handleApproval(db, estateId, itemId, isApproved) {
    const itemRef = db.collection(`estates/${estateId}/bazaar`).doc(itemId);
    const action = isApproved ? 'approved' : 'declined';
    try {
        await itemRef.update({
            is_approved: isApproved,
            is_pending: false, // Explicitly set pending to false
            last_updated: new Date()
        });
        alert(`Item has been ${action}.`);
        loadPendingItems(db); // Refresh the list
    } catch (error) {
        console.error(`Error ${action} item:`, error);
        alert(`Failed to ${action} the item.`);
    }
}

async function sendBroadcast(db, functions) {
    const message = document.getElementById('broadcast-message').value;
    if (!message.trim()) {
        alert("Message cannot be empty.");
        return;
    }

    // Use selected estate
    const estateId = window.selectedEstateId;
    const broadcastFunction = functions.httpsCallable('sendBroadcast');

    try {
        document.getElementById('confirm-broadcast-btn').disabled = true;
        document.getElementById('confirm-broadcast-btn').textContent = 'Sending...';

        const result = await broadcastFunction({ estateId: estateId, message: message });
        
        if (result.data.success) {
            alert("Broadcast sent successfully!");
            document.getElementById('broadcast-message').value = '';
        } else {
            throw new Error(result.data.error || 'Unknown error occurred.');
        }
    } catch (error) {
        console.error("Error sending broadcast:", error);
        alert(`Failed to send broadcast: ${error.message}`);
    } finally {
        document.getElementById('confirmation-modal').style.display = 'none';
        document.getElementById('confirm-broadcast-btn').disabled = false;
        document.getElementById('confirm-broadcast-btn').textContent = 'Yes, Send';
    }
}