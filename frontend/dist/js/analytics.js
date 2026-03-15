/**
 * hlomo Analytics Wrapper
 * Supports PostHog (primary) and GA4 (fallback)
 * Tracks both "Pain" and "Value" funnels
 */

class HlomoAnalytics {
    constructor() {
        // Auto-detect analytics provider
        this.provider = this.detectProvider();
        this.sessionId = this.generateSessionId();
        
        // Log initialization
        console.log(`[HlomoAnalytics] Initialized with provider: ${this.provider}`);
    }

    detectProvider() {
        if (window.posthog) return 'posthog';
        if (window.gtag) return 'ga4';
        return 'console'; // Development mode
    }

    generateSessionId() {
        return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    // ============================================
    // BARREL 1: HEALTH CHECK (PAIN FUNNEL)
    // ============================================

    /**
     * User pasted WhatsApp chat into Health Check
     * @param {number} textLength - Length of pasted text
     */
    trackHealthCheckPaste(textLength) {
        this.track('health_check_paste', {
            text_length: textLength,
            session_id: this.sessionId,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Health Check analysis completed
     * @param {Object} result - Analysis results
     * @param {number} result.chaosScore - Chaos rating (0-100)
     * @param {number} result.engagementScore - Engagement percentage
     * @param {string} result.category - Diagnosis category
     * @param {string} result.vibe - Overall vibe (Positive/Neutral/Negative)
     * @param {string} result.responseTime - Average response time
     */
    trackHealthCheckComplete(result) {
        this.track('health_check_complete', {
            chaos_score: result.chaosScore || 0,
            engagement_score: result.engagementScore || 0,
            diagnosis_category: result.category || 'unknown',
            vibe: result.vibe || 'unknown',
            response_time_avg: result.responseTime || 'N/A',
            session_id: this.sessionId,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * User clicked "Hire hlomo" CTA
     * @param {string} source - Where the click originated (health_check, article, homepage)
     */
    trackConversionClick(source) {
        this.track('conversion_click_hire', {
            source: source,
            session_id: this.sessionId,
            timestamp: new Date().toISOString()
        });
    }

    // ============================================
    // BARREL 2: BRIEFING (POWER FUNNEL)
    // ============================================

    /**
     * User started the community briefing wizard
     * @param {string} communityId - Firestore community ID
     */
    trackBriefingStart(communityId) {
        this.track('briefing_start', {
            community_id: communityId,
            session_id: this.sessionId,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * User reached a milestone in the briefing flow
     * @param {number} step - Current step number
     * @param {number} totalSteps - Total number of steps
     * @param {string} communityId - Firestore community ID
     */
    trackBriefingMilestone(step, totalSteps, communityId) {
        const progressPercent = Math.round((step / totalSteps) * 100);
        const dropOffRisk = step <= 3 ? 'high' : (step <= 6 ? 'medium' : 'low');

        this.track('briefing_milestone', {
            step: step,
            total_steps: totalSteps,
            progress_percent: progressPercent,
            community_id: communityId,
            session_id: this.sessionId,
            timestamp: new Date().toISOString()
        });

        // Track in-progress state separately for drop-off analysis
        if (step < totalSteps) {
            this.track('briefing_in_progress', {
                current_question: step,
                drop_off_risk: dropOffRisk,
                community_id: communityId,
                session_id: this.sessionId
            });
        }
    }

    /**
     * User completed the briefing wizard
     * @param {string} communityId - Firestore community ID
     * @param {number} timeToDraft - Time in seconds from start to completion
     */
    trackBriefingComplete(communityId, timeToDraft) {
        this.track('briefing_complete', {
            community_id: communityId,
            time_to_draft_seconds: timeToDraft,
            time_to_draft_minutes: Math.round(timeToDraft / 60 * 10) / 10,
            session_id: this.sessionId,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * User abandoned the briefing wizard
     * @param {number} step - Step where they abandoned
     * @param {string} communityId - Firestore community ID
     */
    trackBriefingAbandoned(step, communityId) {
        this.track('briefing_abandoned', {
            abandoned_at_step: step,
            community_id: communityId,
            session_id: this.sessionId,
            timestamp: new Date().toISOString()
        });
    }

    // ============================================
    // ACTIVATION TRACKING
    // ============================================

    /**
     * WhatsApp Resident was successfully activated
     * @param {string} communityId - Firestore community ID
     * @param {string} residentType - 'bro', 'harmony', or 'bro+harmony'
     */
    trackResidentActivated(communityId, residentType) {
        this.track('resident_activated', {
            community_id: communityId,
            resident_type: residentType,
            session_id: this.sessionId,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * User viewed their dashboard for the first time
     * @param {string} communityId - Firestore community ID
     * @param {boolean} isPopulated - Whether community has charter/events
     */
    trackDashboardFirstView(communityId, isPopulated) {
        this.track('dashboard_first_view', {
            community_id: communityId,
            has_charter: isPopulated,
            has_events: isPopulated,
            has_vault_content: isPopulated,
            session_id: this.sessionId,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * User successfully connected WhatsApp
     * @param {string} communityId - Firestore community ID
     */
    trackWhatsAppConnected(communityId) {
        this.track('whatsapp_connected', {
            community_id: communityId,
            session_id: this.sessionId,
            timestamp: new Date().toISOString()
        });
    }

    // ============================================
    // GENERIC TRACKING METHOD
    // ============================================

    /**
     * Generic event tracking (adapter pattern)
     * @param {string} eventName - Name of the event
     * @param {Object} properties - Event properties
     */
    track(eventName, properties = {}) {
        try {
            switch (this.provider) {
                case 'posthog':
                    if (window.posthog && typeof window.posthog.capture === 'function') {
                        window.posthog.capture(eventName, properties);
                    }
                    break;

                case 'ga4':
                    if (window.gtag && typeof window.gtag === 'function') {
                        window.gtag('event', eventName, properties);
                    }
                    break;

                case 'console':
                default:
                    console.log(`[Analytics] ${eventName}`, properties);
                    break;
            }
        } catch (error) {
            console.error('[HlomoAnalytics] Error tracking event:', error);
        }
    }

    // ============================================
    // UTILITY METHODS
    // ============================================

    /**
     * Identify user (call after authentication)
     * @param {string} userId - Firebase user ID
     * @param {Object} traits - User properties
     */
    identify(userId, traits = {}) {
        try {
            if (this.provider === 'posthog' && window.posthog) {
                window.posthog.identify(userId, traits);
            } else if (this.provider === 'ga4' && window.gtag) {
                window.gtag('set', 'user_properties', traits);
            }
            console.log(`[HlomoAnalytics] Identified user: ${userId}`);
        } catch (error) {
            console.error('[HlomoAnalytics] Error identifying user:', error);
        }
    }

    /**
     * Reset session (call on logout)
     */
    reset() {
        try {
            if (this.provider === 'posthog' && window.posthog) {
                window.posthog.reset();
            }
            this.sessionId = this.generateSessionId();
            console.log('[HlomoAnalytics] Session reset');
        } catch (error) {
            console.error('[HlomoAnalytics] Error resetting session:', error);
        }
    }
}

// Initialize global instance
window.hlomoAnalytics = new HlomoAnalytics();
