// hlomo-onboarding-journey.js
// Interactive onboarding tour for new users

(function() {
    'use strict';

    // Configuration
    const ONBOARDING_KEY = 'hlomo_onboarding_completed';
    // Civitas-specific bypass
    function isCivitasResident() {
        // Try to detect Civitas by estateID in URL or localStorage
        const urlEstate = (() => {
            const path = window.location.pathname;
            const parts = path.split('/');
            // e/civitas/dashboard.html or similar
            return parts.includes('civitas');
        })();
        const localAlias = (window.localStorage.getItem('resident_alias') || '').toLowerCase();
        return urlEstate || localAlias === 'civitas';
    }
    const STEPS = [
        {
            id: 'welcome',
            target: null, // Full screen overlay
            title: '👋 Welcome to hlomo!',
            content: 'Let\'s take a quick 30-second tour to show you how hlomo helps community leaders like you thrive.',
            position: 'center',
            buttons: ['Skip Tour', 'Start Tour']
        },
        {
            id: 'communities',
            target: '#communities-grid, .community-card',
            title: '🏘️ Your Communities',
            content: 'This is your community hub. Click any community card to see conversations, events, and member insights.',
            position: 'bottom', // Onboarding step position
            buttons: ['Next']
        },
        {
            id: 'create',
            target: '#create-community-btn, .create-community-trigger',
            title: '➕ Create or Connect',
            content: 'Start by creating a new community or connecting your existing WhatsApp group. AI will start organizing conversations immediately!',
            position: 'bottom',
            buttons: ['Next']
        },
        {
            id: 'profile',
            target: 'a[href="/profile.html"], a[href="profile.html"]',
            title: '👤 Your Profile',
            content: 'Upload a profile picture and add your details. This helps members recognize you across communities.',
            position: 'bottom',
            buttons: ['Next']
        },
        {
            id: 'demo',
            target: 'a[href="/demo-board-meeting.html"]',
            title: '🎬 See the Vision',
            content: 'Want to see what hlomo can do? Check out our interactive demo showing event detection, AI suggestions, and conversation threading.',
            position: 'bottom',
            buttons: ['Finish Tour']
        }
    ];

    class OnboardingTour {
        constructor() {
            this.currentStep = 0;
            this.overlay = null;
            this.spotlight = null;
            this.tooltip = null;
            this.isActive = false;
        }

        init() {
            // Civitas hard bypass: kill onboarding if estate=civitas or localStorage estate_id is civitas
            if (window.location.search.includes('estate=civitas') || localStorage.getItem('estate_id') === 'civitas') {
                console.log("Civitas detected: Bypassing Generic Onboarding.");
                localStorage.setItem('hlomo_onboarding_completed', 'true');
                return;
            }
            // Civitas bypass: skip onboarding for Civitas residents
            if (isCivitasResident()) {
                localStorage.setItem(ONBOARDING_KEY, 'true');
                return;
            }
            // Check if onboarding already completed
            if (this.isCompleted()) {
                return;
            }
            // Wait for DOM to be ready
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => this.start());
            } else {
                // DOM already loaded, start after short delay
                setTimeout(() => this.start(), 1000);
            }
        }

        isCompleted() {
            return localStorage.getItem(ONBOARDING_KEY) === 'true';
        }

        markCompleted() {
            localStorage.setItem(ONBOARDING_KEY, 'true');
        }

        start() {
            // Only show on dashboard page
            if (!window.location.pathname.includes('dashboard')) {
                return;
            }

            this.isActive = true;
            this.currentStep = 0;
            this.createOverlay();
            this.showStep(0);
        }

        createOverlay() {
            // Create dark overlay
            this.overlay = document.createElement('div');
            this.overlay.id = 'onboarding-overlay';
            this.overlay.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.7);
                z-index: 9998;
                transition: opacity 0.3s ease;
            `;
            document.body.appendChild(this.overlay);

            // Create spotlight (transparent hole)
            this.spotlight = document.createElement('div');
            this.spotlight.id = 'onboarding-spotlight';
            this.spotlight.style.cssText = `
                position: fixed;
                border: 3px solid #F97316;
                border-radius: 12px;
                box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.7), 0 0 30px rgba(249, 115, 22, 0.5);
                z-index: 9999;
                pointer-events: none;
                transition: all 0.3s ease;
            `;
            document.body.appendChild(this.spotlight);

            // Create tooltip
            this.tooltip = document.createElement('div');
            this.tooltip.id = 'onboarding-tooltip';
            this.tooltip.style.cssText = `
                position: fixed;
                background: white;
                border-radius: 12px;
                padding: 24px;
                max-width: 400px;
                box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
                z-index: 10000;
                transition: all 0.3s ease;
            `;
            document.body.appendChild(this.tooltip);
        }

        showStep(stepIndex) {
            if (stepIndex >= STEPS.length) {
                this.complete();
                return;
            }

            const step = STEPS[stepIndex];
            this.currentStep = stepIndex;

            // Update spotlight position
            if (step.target) {
                const element = document.querySelector(step.target);
                if (element) {
                    this.positionSpotlight(element);
                    this.positionTooltip(element, step.position);
                } else {
                    // Element not found, skip to next step
                    console.warn(`Onboarding: Element not found - ${step.target}`);
                    this.showStep(stepIndex + 1);
                    return;
                }
            } else {
                // Center tooltip for welcome step
                this.spotlight.style.display = 'none';
                this.centerTooltip();
            }

            // Update tooltip content
            this.updateTooltipContent(step, stepIndex);
        }

        positionSpotlight(element) {
            const rect = element.getBoundingClientRect();
            const padding = 8;

            this.spotlight.style.display = 'block';
            this.spotlight.style.top = `${rect.top - padding}px`;
            this.spotlight.style.left = `${rect.left - padding}px`;
            this.spotlight.style.width = `${rect.width + padding * 2}px`;
            this.spotlight.style.height = `${rect.height + padding * 2}px`;
        }

        positionTooltip(element, position) {
            const rect = element.getBoundingClientRect();
            const tooltipRect = this.tooltip.getBoundingClientRect();
            const spacing = 20;

            let top, left;

            switch (position) {
                case 'bottom':
                    top = rect.bottom + spacing;
                    left = rect.left + (rect.width / 2) - (tooltipRect.width / 2);
                    break;
                case 'top':
                    top = rect.top - tooltipRect.height - spacing;
                    left = rect.left + (rect.width / 2) - (tooltipRect.width / 2);
                    break;
                case 'left':
                    top = rect.top + (rect.height / 2) - (tooltipRect.height / 2);
                    left = rect.left - tooltipRect.width - spacing;
                    break;
                case 'right':
                    top = rect.top + (rect.height / 2) - (tooltipRect.height / 2);
                    left = rect.right + spacing;
                    break;
                default:
                    top = rect.bottom + spacing;
                    left = rect.left;
            }

            // Keep tooltip on screen
            const maxLeft = window.innerWidth - tooltipRect.width - 20;
            const maxTop = window.innerHeight - tooltipRect.height - 20;
            left = Math.max(20, Math.min(left, maxLeft));
            top = Math.max(20, Math.min(top, maxTop));

            this.tooltip.style.top = `${top}px`;
            this.tooltip.style.left = `${left}px`;
        }

        centerTooltip() {
            this.tooltip.style.top = '50%';
            this.tooltip.style.left = '50%';
            this.tooltip.style.transform = 'translate(-50%, -50%)';
        }

        updateTooltipContent(step, stepIndex) {
            const progress = `${stepIndex + 1}/${STEPS.length}`;
            
            this.tooltip.innerHTML = `
                <div style="margin-bottom: 8px; color: #718096; font-size: 13px; font-weight: 600;">
                    STEP ${progress}
                </div>
                <h3 style="font-size: 22px; font-weight: 700; color: #1A2B44; margin: 0 0 12px 0;">
                    ${step.title}
                </h3>
                <p style="color: #4A5568; line-height: 1.6; margin: 0 0 20px 0; font-size: 15px;">
                    ${step.content}
                </p>
                <div style="display: flex; gap: 10px; justify-content: flex-end;">
                    ${step.buttons.map((btnText, idx) => {
                        const isPrimary = idx === step.buttons.length - 1;
                        return `
                            <button 
                                class="onboarding-btn ${isPrimary ? 'primary' : 'secondary'}"
                                data-action="${idx === 0 && stepIndex === 0 ? 'skip' : 'next'}"
                                style="
                                    padding: 10px 20px;
                                    border-radius: 8px;
                                    font-weight: 600;
                                    cursor: pointer;
                                    transition: all 0.2s;
                                    border: none;
                                    font-size: 14px;
                                    ${isPrimary 
                                        ? 'background: #F97316; color: white;' 
                                        : 'background: #E2E8F0; color: #4A5568;'}
                                ">
                                ${btnText}
                            </button>
                        `;
                    }).join('')}
                </div>
                <div style="margin-top: 16px; padding-top: 16px; border-top: 1px solid #E2E8F0;">
                    <div style="display: flex; gap: 4px;">
                        ${STEPS.map((_, idx) => `
                            <div style="
                                flex: 1;
                                height: 4px;
                                background: ${idx <= stepIndex ? '#F97316' : '#E2E8F0'};
                                border-radius: 2px;
                                transition: background 0.3s ease;
                            "></div>
                        `).join('')}
                    </div>
                </div>
            `;

            // Add event listeners to buttons
            this.tooltip.querySelectorAll('.onboarding-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const action = e.target.dataset.action;
                    if (action === 'skip') {
                        this.complete();
                    } else {
                        this.next();
                    }
                });

                // Hover effects
                btn.addEventListener('mouseenter', (e) => {
                    if (e.target.classList.contains('primary')) {
                        e.target.style.background = '#EA580C';
                        e.target.style.transform = 'translateY(-2px)';
                    } else {
                        e.target.style.background = '#CBD5E0';
                    }
                });
                btn.addEventListener('mouseleave', (e) => {
                    if (e.target.classList.contains('primary')) {
                        e.target.style.background = '#F97316';
                        e.target.style.transform = 'translateY(0)';
                    } else {
                        e.target.style.background = '#E2E8F0';
                    }
                });
            });
        }

        next() {
            this.showStep(this.currentStep + 1);
        }

        complete() {
            this.markCompleted();
            this.destroy();
        }

        destroy() {
            if (this.overlay) {
                this.overlay.style.opacity = '0';
                this.spotlight.style.opacity = '0';
                this.tooltip.style.opacity = '0';

                setTimeout(() => {
                    if (this.overlay) this.overlay.remove();
                    if (this.spotlight) this.spotlight.remove();
                    if (this.tooltip) this.tooltip.remove();
                    this.isActive = false;
                }, 300);
            }
        }

        // Public method to restart tour
        restart() {
            localStorage.removeItem(ONBOARDING_KEY);
            if (this.isActive) {
                this.destroy();
                setTimeout(() => this.start(), 500);
            } else {
                this.start();
            }
        }
    }

    // Initialize onboarding
    const onboarding = new OnboardingTour();
    onboarding.init();

    // Expose to window for manual restart
    window.hlomoOnboarding = {
        restart: () => onboarding.restart(),
        skip: () => onboarding.complete(),
        isCompleted: () => onboarding.isCompleted()
    };

})();
