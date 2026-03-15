// public/js/desk-upload.js
// Direct upload logic for CEO Handbook and event attachments
import { storage, db, auth } from './firebase-init.js';

export function setupDeskUpload() {
    const uploadInput = document.getElementById('ceo-upload-input');
    const uploadBtn = document.getElementById('ceo-upload-btn');
    const status = document.getElementById('ceo-upload-status');
    if (!uploadInput || !uploadBtn) return;

    uploadBtn.addEventListener('click', async () => {
        const file = uploadInput.files[0];
        if (!file) {
            status.textContent = 'Please select a file.';
            status.style.color = 'red';
            return;
        }
        status.textContent = 'Uploading...';
        status.style.color = '#1A2B44';
        try {
            const user = auth.currentUser;
            if (!user) throw new Error('Not authenticated');
            const estateId = window.selectedEstateId;
            if (!estateId) throw new Error('No estate selected');
            const storageRef = storage.ref(`estates/${estateId}/uploads/${file.name}`);
            await storageRef.put(file);
            const url = await storageRef.getDownloadURL();
            await db.collection('estates').doc(estateId).update({ ceoHandbookUrl: url });
            status.textContent = 'Upload successful!';
            status.style.color = 'green';
        } catch (err) {
            status.textContent = 'Upload failed: ' + err.message;
            status.style.color = 'red';
        }
    });
}
