/**
 * First-Time User Helper
 * Simple, elderly-friendly onboarding for inviting members
 */

export class FirstTimeHelper {
    constructor(communityId, communityName) {
        this.communityId = communityId;
        this.communityName = communityName;
        this.currentStep = 0;
        this.inviteLink = null;
    }

    // Check if user needs onboarding
    static shouldShow() {
        const hasSeenHelper = localStorage.getItem('hlomo_has_invited_members');
        return !hasSeenHelper;
    }

    // Mark as completed
    static markComplete() {
        localStorage.setItem('hlomo_has_invited_members', 'true');
    }

    // Show the helper modal
    show() {
        this.createModal();
        this.showWelcome();
    }

    createModal() {
        const modal = document.createElement('div');
        modal.id = 'first-time-helper-modal';
        modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4';
        modal.innerHTML = `
            <div class="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                <div id="helper-content" class="p-8"></div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    showWelcome() {
        const content = document.getElementById('helper-content');
        content.innerHTML = `
            <div class="text-center">
                <div class="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                    <svg class="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                    </svg>
                </div>
                
                <h2 class="text-3xl font-bold text-gray-900 mb-3">Your Community is Ready!</h2>
                <p class="text-xl text-gray-600 mb-8">${this.communityName}</p>
                
                <div class="bg-blue-50 border-2 border-blue-200 rounded-xl p-6 mb-8">
                    <p class="text-lg text-gray-700 mb-2">
                        <strong>Next step:</strong> Invite your first members
                    </p>
                    <p class="text-gray-600">
                        We'll show you exactly how (it's easy!)
                    </p>
                </div>
                
                <button onclick="window.firstTimeHelper.showChooseMethod()" 
                        class="w-full bg-blue-600 text-white text-xl font-bold py-5 px-8 rounded-xl hover:bg-blue-700 transition-colors shadow-lg">
                    Show Me How to Invite People →
                </button>
                
                <button onclick="window.firstTimeHelper.skip()" 
                        class="mt-4 text-gray-500 hover:text-gray-700 text-sm">
                    I'll do this later
                </button>
            </div>
        `;
    }

    showChooseMethod() {
        const content = document.getElementById('helper-content');
        content.innerHTML = `
            <div>
                <div class="text-center mb-8">
                    <span class="inline-block bg-blue-100 text-blue-800 text-sm font-semibold px-4 py-2 rounded-full mb-4">
                        Step 1 of 2
                    </span>
                    <h2 class="text-2xl font-bold text-gray-900 mb-2">How Would You Like to Invite People?</h2>
                    <p class="text-gray-600">Choose the easiest option for you</p>
                </div>
                
                <!-- Option 1: Copy Link (Recommended) -->
                <button onclick="window.firstTimeHelper.showCopyLink()" 
                        class="w-full bg-gradient-to-r from-green-50 to-blue-50 border-3 border-green-400 rounded-xl p-6 mb-4 hover:shadow-lg transition-all text-left group">
                    <div class="flex items-start gap-4">
                        <div class="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                            <svg class="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"></path>
                            </svg>
                        </div>
                        <div class="flex-1">
                            <div class="flex items-center gap-2 mb-2">
                                <h3 class="text-xl font-bold text-gray-900">I'll Copy a Link to Share</h3>
                                <span class="bg-green-500 text-white text-xs font-bold px-2 py-1 rounded">EASIEST</span>
                            </div>
                            <p class="text-gray-700 text-lg mb-3">
                                Click one button to copy a link, then paste it into your email or WhatsApp
                            </p>
                            <p class="text-green-700 font-semibold text-sm">
                                ✓ Best if you already have a group chat or email list
                            </p>
                        </div>
                        <svg class="w-8 h-8 text-green-500 flex-shrink-0 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M9 5l7 7-7 7"></path>
                        </svg>
                    </div>
                </button>
                
                <!-- Option 2: Email Addresses -->
                <button onclick="window.firstTimeHelper.showEmailInvite()" 
                        class="w-full bg-gray-50 border-2 border-gray-300 rounded-xl p-6 hover:border-blue-400 hover:shadow-lg transition-all text-left group">
                    <div class="flex items-start gap-4">
                        <div class="w-16 h-16 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                            <svg class="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
                            </svg>
                        </div>
                        <div class="flex-1">
                            <h3 class="text-xl font-bold text-gray-900 mb-2">I Have Email Addresses</h3>
                            <p class="text-gray-700 text-lg mb-3">
                                Type in email addresses and we'll send professional invitations for you
                            </p>
                            <p class="text-blue-700 font-semibold text-sm">
                                ✓ Best if you need to send individual invitations
                            </p>
                        </div>
                        <svg class="w-8 h-8 text-gray-400 flex-shrink-0 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M9 5l7 7-7 7"></path>
                        </svg>
                    </div>
                </button>
                
                <button onclick="window.firstTimeHelper.skip()" 
                        class="mt-6 w-full text-gray-500 hover:text-gray-700 py-2">
                    I'll do this later
                </button>
            </div>
        `;
    }

    async showCopyLink() {
        const content = document.getElementById('helper-content');
        content.innerHTML = `
            <div class="text-center">
                <span class="inline-block bg-blue-100 text-blue-800 text-sm font-semibold px-4 py-2 rounded-full mb-4">
                    Step 2 of 2
                </span>
                <h2 class="text-2xl font-bold text-gray-900 mb-6">Copy Your Invitation Link</h2>
                
                <div class="bg-yellow-50 border-2 border-yellow-300 rounded-xl p-6 mb-6">
                    <p class="text-lg text-gray-700 mb-4">
                        <strong>Step 1:</strong> Click the button below to copy your link
                    </p>
                    <div id="copy-status" class="hidden mb-4">
                        <div class="bg-green-500 text-white text-lg font-bold py-3 px-6 rounded-lg inline-flex items-center gap-2">
                            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                            </svg>
                            Link Copied!
                        </div>
                    </div>
                    <button id="copy-link-btn" class="w-full bg-blue-600 text-white text-xl font-bold py-5 px-8 rounded-xl hover:bg-blue-700 transition-colors shadow-lg mb-6">
                        <svg class="w-6 h-6 inline mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"></path>
                        </svg>
                        Click Here to Copy Link
                    </button>
                    
                    <div id="next-steps" class="hidden">
                        <p class="text-lg text-gray-700 mb-2">
                            <strong>Step 2:</strong> Paste the link into:
                        </p>
                        <ul class="text-left text-gray-700 text-lg space-y-2 max-w-md mx-auto">
                            <li class="flex items-start gap-3">
                                <span class="text-2xl">📧</span>
                                <span>Your email (Compose → Paste)</span>
                            </li>
                            <li class="flex items-start gap-3">
                                <span class="text-2xl">💬</span>
                                <span>WhatsApp message</span>
                            </li>
                            <li class="flex items-start gap-3">
                                <span class="text-2xl">📱</span>
                                <span>Text message</span>
                            </li>
                        </ul>
                    </div>
                </div>
                
                <button onclick="window.firstTimeHelper.complete()" 
                        class="w-full bg-green-600 text-white text-lg font-bold py-4 px-6 rounded-xl hover:bg-green-700 transition-colors">
                    Done! Take Me to My Community
                </button>
            </div>
        `;

        // Generate link and set up copy functionality
        await this.generateLink();
        
        document.getElementById('copy-link-btn').addEventListener('click', () => {
            navigator.clipboard.writeText(this.inviteLink);
            document.getElementById('copy-status').classList.remove('hidden');
            document.getElementById('next-steps').classList.remove('hidden');
        });
    }

    showEmailInvite() {
        const content = document.getElementById('helper-content');
        content.innerHTML = `
            <div>
                <span class="inline-block bg-blue-100 text-blue-800 text-sm font-semibold px-4 py-2 rounded-full mb-4">
                    Step 2 of 2
                </span>
                <h2 class="text-2xl font-bold text-gray-900 mb-2">Send Email Invitations</h2>
                <p class="text-gray-600 mb-6">We'll send a professional invitation email for you</p>
                
                <div class="bg-blue-50 border border-blue-200 rounded-xl p-6 mb-6">
                    <p class="text-gray-700 mb-4">Type email addresses below (one per line):</p>
                    <textarea id="email-list" rows="6" 
                              class="w-full px-4 py-3 border border-gray-300 rounded-lg text-lg"
                              placeholder="friend@email.com&#10;family@email.com&#10;neighbor@email.com"></textarea>
                    <p class="text-sm text-gray-600 mt-2">Tip: You can paste multiple emails at once</p>
                </div>
                
                <button onclick="window.firstTimeHelper.sendEmailInvites()" 
                        class="w-full bg-blue-600 text-white text-xl font-bold py-5 px-6 rounded-xl hover:bg-blue-700 transition-colors shadow-lg mb-4">
                    Send Invitations
                </button>
                
                <button onclick="window.firstTimeHelper.showChooseMethod()" 
                        class="w-full text-gray-600 hover:text-gray-800 py-2">
                    ← Go Back
                </button>
            </div>
        `;
    }

    async generateLink() {
        try {
            const { getFunctions, httpsCallable } = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-functions.js');
            const { auth } = await import('./firebase-init.js');
            const functions = getFunctions();
            const generateLinkFn = httpsCallable(functions, 'generateInviteLink');
            
            const result = await generateLinkFn({
                communityId: this.communityId,
                expiryDays: 30
            });
            
            // Add inviter name for personalization
            const user = auth.currentUser;
            const inviterName = user?.displayName || user?.email?.split('@')[0] || 'A friend';
            this.inviteLink = `${result.data.inviteLink}&inviter=${encodeURIComponent(inviterName)}`;
        } catch (error) {
            console.error('Error generating link:', error);
            this.inviteLink = `${window.location.origin}/join-community.html?id=${this.communityId}`;
        }
    }

    async sendEmailInvites() {
        const emailList = document.getElementById('email-list').value;
        const emails = emailList.split('\n').map(e => e.trim()).filter(e => e);
        
        if (emails.length === 0) {
            alert('Please enter at least one email address');
            return;
        }
        
        // Show loading state
        const content = document.getElementById('helper-content');
        content.innerHTML = `
            <div class="text-center py-12">
                <div class="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p class="text-xl text-gray-700">Sending invitations...</p>
            </div>
        `;
        
        // Send invitations
        try {
            const { getFunctions, httpsCallable } = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-functions.js');
            const functions = getFunctions();
            const inviteFn = httpsCallable(functions, 'inviteMemberByEmail');
            
            for (const email of emails) {
                await inviteFn({
                    communityId: this.communityId,
                    email: email,
                    communityName: this.communityName
                });
            }
            
            // Show success
            content.innerHTML = `
                <div class="text-center">
                    <div class="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                        <svg class="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                        </svg>
                    </div>
                    <h2 class="text-3xl font-bold text-gray-900 mb-4">Invitations Sent!</h2>
                    <p class="text-xl text-gray-600 mb-8">
                        We sent ${emails.length} invitation${emails.length > 1 ? 's' : ''}
                    </p>
                    <button onclick="window.firstTimeHelper.complete()" 
                            class="w-full bg-green-600 text-white text-lg font-bold py-4 px-6 rounded-xl hover:bg-green-700 transition-colors">
                        Done! Take Me to My Community
                    </button>
                </div>
            `;
        } catch (error) {
            console.error('Error sending invites:', error);
            
            let errorMsg = 'There was an error sending email invitations. ';
            
            if (error.code === 'functions/not-found') {
                errorMsg += '\n\nThe email service is not configured yet. You can still invite members by sharing your community link!';
            } else if (error.message && (error.message.includes('RESEND') || error.message.includes('API'))) {
                errorMsg += '\n\nThe email service is not configured yet. You can still invite members by sharing your community link!';
            } else {
                errorMsg += '\n\nYou can skip this step and invite members later by sharing your community link.';
            }
            
            alert(errorMsg);
            this.skip(); // Skip to next step instead of staying on error
        }
    }

    skip() {
        this.close();
    }

    complete() {
        FirstTimeHelper.markComplete();
        this.close();
    }

    close() {
        const modal = document.getElementById('first-time-helper-modal');
        if (modal) {
            modal.remove();
        }
    }
}

// Make it globally accessible
window.FirstTimeHelper = FirstTimeHelper;
