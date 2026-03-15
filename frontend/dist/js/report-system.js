// public/js/report-system.js
import { auth, db } from './firebase-init.js';
import { 
    collection, 
    addDoc, 
    serverTimestamp 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

export class ReportSystem {
    constructor() {
        this.setupReportModal();
    }

    setupReportModal() {
        // Create report modal HTML if it doesn't exist
        if (!document.getElementById('report-modal')) {
            const modalHTML = `
                <div id="report-modal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50">
                    <div class="flex items-center justify-center min-h-screen p-4">
                        <div class="bg-white rounded-lg shadow-xl max-w-md w-full">
                            <div class="p-6">
                                <div class="flex justify-between items-center mb-4">
                                    <h3 class="text-lg font-semibold text-gray-900">Report Content</h3>
                                    <button id="close-report-modal" class="text-gray-400 hover:text-gray-600">
                                        <i class="fas fa-times"></i>
                                    </button>
                                </div>
                                
                                <form id="report-form" class="space-y-4">
                                    <div>
                                        <label class="block text-sm font-medium text-gray-700 mb-2">Report Type</label>
                                        <select id="report-type" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" required>
                                            <option value="">Select a reason</option>
                                            <option value="spam">Spam</option>
                                            <option value="harassment">Harassment</option>
                                            <option value="inappropriate">Inappropriate Content</option>
                                            <option value="violence">Violence or Threats</option>
                                            <option value="hate-speech">Hate Speech</option>
                                            <option value="misinformation">Misinformation</option>
                                            <option value="other">Other</option>
                                        </select>
                                    </div>
                                    
                                    <div>
                                        <label class="block text-sm font-medium text-gray-700 mb-2">Description</label>
                                        <textarea id="report-description" rows="4" 
                                                  class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" 
                                                  placeholder="Please provide additional details about this report..." required></textarea>
                                    </div>
                                    
                                    <div class="flex justify-end space-x-3 pt-4">
                                        <button type="button" id="cancel-report" 
                                                class="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors">
                                            Cancel
                                        </button>
                                        <button type="submit" 
                                                class="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition-colors">
                                            Submit Report
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            
            document.body.insertAdjacentHTML('beforeend', modalHTML);
            this.setupEventListeners();
        }
    }

    setupEventListeners() {
        const modal = document.getElementById('report-modal');
        const closeBtn = document.getElementById('close-report-modal');
        const cancelBtn = document.getElementById('cancel-report');
        const form = document.getElementById('report-form');

        // Close modal handlers
        [closeBtn, cancelBtn].forEach(btn => {
            if (btn) {
                btn.addEventListener('click', () => this.hideModal());
            }
        });

        // Close on backdrop click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.hideModal();
            }
        });

        // Form submission
        if (form) {
            form.addEventListener('submit', (e) => this.handleSubmit(e));
        }
    }

    showModal(targetId = null, targetType = 'message', additionalData = {}) {
        this.currentTarget = { targetId, targetType, ...additionalData };
        document.getElementById('report-modal').classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }

    hideModal() {
        document.getElementById('report-modal').classList.add('hidden');
        document.body.style.overflow = '';
        this.resetForm();
        this.currentTarget = null;
    }

    resetForm() {
        const form = document.getElementById('report-form');
        if (form) form.reset();
    }

    async handleSubmit(e) {
        e.preventDefault();
        
        if (!auth.currentUser) {
            alert('You must be logged in to report content.');
            return;
        }

        const type = document.getElementById('report-type').value;
        const description = document.getElementById('report-description').value;

        if (!type || !description) {
            alert('Please fill in all required fields.');
            return;
        }

        try {
            const reportData = {
                type,
                description,
                reporterId: auth.currentUser.uid,
                reporterEmail: auth.currentUser.email,
                status: 'pending',
                createdAt: serverTimestamp(),
                ...this.currentTarget
            };

            await addDoc(collection(db, 'reports'), reportData);
            
            this.hideModal();
            this.showSuccessMessage();
        } catch (error) {
            console.error('Error submitting report:', error);
            alert('Failed to submit report. Please try again.');
        }
    }

    showSuccessMessage() {
        // Create a temporary success notification
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-green-600 text-white px-6 py-3 rounded-lg shadow-lg z-50';
        notification.innerHTML = `
            <div class="flex items-center">
                <i class="fas fa-check-circle mr-2"></i>
                Report submitted successfully. Thank you for helping keep our community safe.
            </div>
        `;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 5000);
    }

    // Method to add report buttons to messages
    addReportButton(messageElement, messageId, senderId) {
        if (!auth.currentUser || auth.currentUser.uid === senderId) {
            return; // Don't show report button for own messages or when not logged in
        }

        const reportBtn = document.createElement('button');
        reportBtn.className = 'text-gray-400 hover:text-red-500 text-xs ml-2 opacity-0 group-hover:opacity-100 transition-opacity';
        reportBtn.innerHTML = '<i class="fas fa-flag"></i>';
        reportBtn.title = 'Report this message';
        
        reportBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.showModal(messageId, 'message', { senderId });
        });

        // Find the message actions area or create one
        let actionsArea = messageElement.querySelector('.message-actions');
        if (!actionsArea) {
            actionsArea = document.createElement('div');
            actionsArea.className = 'message-actions';
            messageElement.appendChild(actionsArea);
        }
        
        actionsArea.appendChild(reportBtn);
    }

    // Method to add report buttons to user profiles
    addUserReportButton(userElement, userId) {
        if (!auth.currentUser || auth.currentUser.uid === userId) {
            return;
        }

        const reportBtn = document.createElement('button');
        reportBtn.className = 'text-red-600 hover:text-red-700 text-sm';
        reportBtn.innerHTML = '<i class="fas fa-flag mr-1"></i>Report User';
        
        reportBtn.addEventListener('click', () => {
            this.showModal(userId, 'user', { reportedUserId: userId });
        });

        userElement.appendChild(reportBtn);
    }
}

// Initialize report system when DOM is ready
document.addEventListener('firebase-ready', () => {
    window.reportSystem = new ReportSystem();
});