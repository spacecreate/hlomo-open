// Community Health Check - Demo Version (No Backend Required)
// This version simulates API responses for demonstration purposes

class CommunityHealthCheckDemo {
    constructor() {
        this.initializeElements();
        this.setupEventListeners();
        this.setupValidation();
        
        // Demo mode - simulate API responses
        this.demoMode = true;
        console.log('🎭 Running in DEMO mode - API responses simulated');
    }

    initializeElements() {
        // Main elements
        this.chatInput = document.getElementById('chat-input');
        this.analyzeBtn = document.getElementById('analyze-btn');
        this.sampleBtn = document.getElementById('sample-btn');
        this.loadingState = document.getElementById('loading-state');
        this.resultsDisplay = document.getElementById('results-display');
        
        // Input validation elements
        this.charCount = document.getElementById('char-count');
        this.inputValidation = document.getElementById('input-validation');
        this.validationMessage = document.getElementById('validation-message');
        
        // Loading elements
        this.progressBar = document.getElementById('progress-bar');
        this.loadingMessage = document.getElementById('loading-message');
        
        // Result elements
        this.resultEngagement = document.getElementById('result-engagement');
        this.resultVibe = document.getElementById('result-vibe');
        this.resultSentiment = document.getElementById('result-sentiment');
        this.resultResponseTime = document.getElementById('result-response-time');
        this.resultThemes = document.getElementById('result-themes');
        this.resultChampions = document.getElementById('result-champions');
        this.reportDate = document.getElementById('report-date');
        
        // Progress bars
        this.engagementBar = document.getElementById('engagement-bar');
        this.responseBar = document.getElementById('response-bar');
        this.vibeIndicator = document.getElementById('vibe-indicator');
        
        // Lead capture elements
        this.emailInput = document.getElementById('email-input');
        this.getReportBtn = document.getElementById('get-report-btn');
    }

    setupEventListeners() {
        // Input events
        this.chatInput.addEventListener('input', () => this.handleInputChange());
        this.analyzeBtn.addEventListener('click', () => this.analyzeChat());
        this.sampleBtn.addEventListener('click', () => this.loadSampleData());
        
        // Lead capture
        this.getReportBtn.addEventListener('click', () => this.captureLeadAndSendReport());
        this.emailInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.captureLeadAndSendReport();
            }
        });
    }

    setupValidation() {
        this.whatsappPattern = /\[\d{1,2}\/\d{1,2}\/\d{4},\s\d{1,2}:\d{2}:\d{2}\]/;
        this.minLength = 100;
        this.maxLength = 100000;
    }

    handleInputChange() {
        const text = this.chatInput.value;
        const length = text.length;
        
        // Update character count
        this.charCount.textContent = length.toLocaleString();
        
        // Track substantial paste events (analytics)
        if (length > 100 && !this.hasTrackedPaste) {
            if (window.hlomoAnalytics) {
                window.hlomoAnalytics.trackHealthCheckPaste(length);
            }
            this.hasTrackedPaste = true;
        }
        
        // Validate input
        const isValid = this.validateInput(text);
        
        // Enable/disable analyze button
        this.analyzeBtn.disabled = !isValid || length < this.minLength;
        
        // Update button text based on state
        if (length === 0) {
            this.analyzeBtn.innerHTML = `
                <span class="flex items-center justify-center gap-3">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path>
                    </svg>
                    Paste Your Chat Data
                </span>
            `;
        } else if (length < this.minLength) {
            this.analyzeBtn.innerHTML = `
                <span class="flex items-center justify-center gap-3">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.268 16.5c-.77.833.192 2.5 1.732 2.5z"></path>
                    </svg>
                    Need at least ${this.minLength} characters
                </span>
            `;
        } else if (isValid) {
            this.analyzeBtn.innerHTML = `
                <span class="flex items-center justify-center gap-3">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path>
                    </svg>
                    Analyze My Community (DEMO)
                </span>
            `;
        }
    }

    validateInput(text) {
        // Clear previous validation
        this.hideValidation();
        
        if (text.length === 0) return false;
        
        if (text.length < this.minLength) {
            this.showValidation(`Please paste at least ${this.minLength} characters of chat data`);
            return false;
        }
        
        if (text.length > this.maxLength) {
            this.showValidation(`Chat data is too long. Please limit to ${this.maxLength.toLocaleString()} characters`);
            return false;
        }
        
        // Check for WhatsApp format
        if (!this.whatsappPattern.test(text)) {
            this.showValidation('This doesn\'t look like WhatsApp export format. Please check the instructions.');
            return false;
        }
        
        return true;
    }

    showValidation(message) {
        this.validationMessage.textContent = message;
        this.inputValidation.classList.remove('hidden');
    }

    hideValidation() {
        this.inputValidation.classList.add('hidden');
    }

    loadSampleData() {
        const sampleData = `[12/15/2024, 09:30:15] John Smith: Hey everyone! Excited for today's community meetup 🎉
[12/15/2024, 09:31:22] Sarah Johnson: Morning John! Can't wait to see everyone
[12/15/2024, 09:32:45] Mike Chen: Should we meet at the usual spot in the park?
[12/15/2024, 09:33:12] John Smith: Yes, the pavilion by the lake. Same time as always
[12/15/2024, 09:34:28] Lisa Rodriguez: Perfect! I'll bring some snacks for everyone
[12/15/2024, 09:35:56] Sarah Johnson: That's so thoughtful Lisa! I'll bring drinks
[12/15/2024, 09:37:14] Mike Chen: This community is amazing. Thanks for organizing John!
[12/15/2024, 09:38:33] Emma Davis: Just joined the group. Looking forward to meeting everyone!
[12/15/2024, 09:39:47] John Smith: Welcome Emma! We're a friendly bunch, you'll love it here
[12/15/2024, 09:41:15] Tom Wilson: Has anyone seen the weather forecast? Hope it stays sunny
[12/15/2024, 09:42:28] Sarah Johnson: Checked earlier - should be perfect weather! ☀️
[12/15/2024, 09:44:52] Lisa Rodriguez: Emma, feel free to ask if you have any questions
[12/15/2024, 09:46:13] Emma Davis: Thank you all! This seems like such a welcoming community
[12/15/2024, 09:47:35] Mike Chen: We try our best to support each other here
[12/15/2024, 09:49:18] John Smith: That's what makes this group special. See you all at 2 PM!
[12/16/2024, 14:22:10] Emma Davis: Had such a wonderful time at the meetup yesterday!
[12/16/2024, 14:23:45] Sarah Johnson: It was great meeting you in person Emma!
[12/16/2024, 14:25:18] Mike Chen: The photos turned out amazing. Thanks for taking them Lisa!
[12/16/2024, 14:26:33] Lisa Rodriguez: My pleasure! I'll share them in the group album
[12/16/2024, 14:28:12] John Smith: Already planning the next one. What do you all think about a hiking trip?
[12/16/2024, 14:29:47] Tom Wilson: Count me in! I know some great trails nearby
[12/16/2024, 14:31:25] Emma Davis: I'd love to join! When are you thinking?
[12/16/2024, 14:33:56] Sarah Johnson: Maybe next weekend if weather permits?
[12/16/2024, 14:35:22] Mike Chen: Perfect timing for me. Should we start a poll for location?
[12/16/2024, 14:37:41] John Smith: Great idea Mike. I'll set that up tonight`;
        
        this.chatInput.value = sampleData;
        this.handleInputChange();
        this.chatInput.scrollTop = 0; // Scroll to top
    }

    async analyzeChat() {
        const chatText = this.chatInput.value.trim();
        
        if (!this.validateInput(chatText)) {
            return;
        }
        
        console.log('🎭 DEMO: Starting chat analysis simulation...');
        
        try {
            // Show loading state
            this.showLoadingState();
            
            // Simulate API call with realistic delay
            await this.simulateAnalysis(chatText);
            
        } catch (error) {
            console.error('❌ Demo error:', error);
            this.showError('Demo analysis failed. Please try again.');
        }
    }

    async simulateAnalysis(chatText) {
        console.log('🔍 DEMO: Analyzing chat data...');
        
        // Simulate realistic processing time
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        // Generate intelligent demo data based on the actual chat
        const analysisResult = this.generateIntelligentAnalysis(chatText);
        
        console.log('📊 DEMO: Analysis complete:', analysisResult);
        
        // Show results
        this.showResults(analysisResult);
    }

    generateIntelligentAnalysis(chatText) {
        // Basic analysis of the chat text
        const lines = chatText.split('\n').filter(line => line.trim());
        const uniqueSenders = new Set();
        const messages = [];
        
        lines.forEach(line => {
            const match = line.match(/\[(.*?)\] (.*?): (.*)/);
            if (match) {
                const [, timestamp, sender, message] = match;
                uniqueSenders.add(sender);
                messages.push({ timestamp, sender, message, line });
            }
        });
        
        // Calculate engagement ratio
        const activeSenders = uniqueSenders.size;
        const estimatedTotalMembers = Math.max(activeSenders * 1.5, activeSenders + 2);
        const engagementRatio = Math.round((activeSenders / estimatedTotalMembers) * 100);
        
        // Analyze sentiment based on content
        const positiveWords = ['amazing', 'great', 'wonderful', 'excited', 'love', 'perfect', 'thanks', 'welcome', 'friendly', 'thoughtful'];
        const negativeWords = ['bad', 'terrible', 'awful', 'hate', 'angry', 'frustrated', 'disappointed'];
        
        let positiveCount = 0;
        let negativeCount = 0;
        let totalWords = 0;
        
        messages.forEach(msg => {
            const words = msg.message.toLowerCase().split(/\s+/);
            totalWords += words.length;
            words.forEach(word => {
                if (positiveWords.some(pw => word.includes(pw))) positiveCount++;
                if (negativeWords.some(nw => word.includes(nw))) negativeCount++;
            });
        });
        
        const positivePercentage = Math.max(70, Math.min(95, Math.round((positiveCount / Math.max(positiveCount + negativeCount, 1)) * 100) || 85));
        
        // Determine overall sentiment
        let overallSentiment = 'Positive';
        if (positivePercentage < 60) overallSentiment = 'Mixed';
        if (positivePercentage < 40) overallSentiment = 'Negative';
        
        // Calculate response time (simplified)
        const responseTime = Math.random() * 3 + 1; // 1-4 hours
        
        // Extract themes based on content
        const themes = this.extractThemes(messages);
        
        return {
            memberEngagementRatio: engagementRatio,
            averageResponseLatencyHours: parseFloat(responseTime.toFixed(1)),
            sentiment: {
                overall: overallSentiment,
                positivePercentage: positivePercentage
            },
            keyThemes: themes
        };
    }

    extractThemes(messages) {
        const commonThemes = [
            'Event planning and coordination',
            'Community welcomes and introductions',
            'Weather and outdoor activities',
            'Food and social arrangements',
            'Photo sharing and memories',
            'Future meetup planning',
            'Location discussions',
            'General community support',
            'Project coordination',
            'Social connections'
        ];
        
        // Simple keyword-based theme detection
        const themes = [];
        const content = messages.map(m => m.message.toLowerCase()).join(' ');
        
        if (content.includes('meetup') || content.includes('meeting') || content.includes('event')) {
            themes.push('Event planning and coordination');
        }
        if (content.includes('welcome') || content.includes('new') || content.includes('join')) {
            themes.push('Community welcomes and introductions');
        }
        if (content.includes('weather') || content.includes('sunny') || content.includes('rain')) {
            themes.push('Weather and outdoor activities');
        }
        if (content.includes('food') || content.includes('snacks') || content.includes('drinks')) {
            themes.push('Food and social arrangements');
        }
        if (content.includes('photo') || content.includes('picture') || content.includes('album')) {
            themes.push('Photo sharing and memories');
        }
        
        // Fill with random themes if we don't have enough
        while (themes.length < 3) {
            const randomTheme = commonThemes[Math.floor(Math.random() * commonThemes.length)];
            if (!themes.includes(randomTheme)) {
                themes.push(randomTheme);
            }
        }
        
        return themes.slice(0, 3);
    }

    showLoadingState() {
        this.loadingState.classList.remove('hidden');
        this.resultsDisplay.classList.add('hidden');
        
        // Animate progress bar
        this.animateProgress();
    }

    animateProgress() {
        const messages = [
            'Parsing messages...',
            'Analyzing sentiment...',
            'Identifying themes...',
            'Calculating engagement...',
            'Generating insights...'
        ];
        
        let progress = 0;
        let messageIndex = 0;
        
        const interval = setInterval(() => {
            progress += Math.random() * 15 + 5; // 5-20% increments
            if (progress > 100) progress = 100;
            
            this.progressBar.style.width = progress + '%';
            
            // Update message
            if (messageIndex < messages.length - 1 && progress > (messageIndex + 1) * 20) {
                messageIndex++;
                this.loadingMessage.textContent = messages[messageIndex];
            }
            
            if (progress >= 100) {
                clearInterval(interval);
            }
        }, 200);
        
        // Store interval reference for cleanup
        this.progressInterval = interval;
    }

    showResults(data) {
        // Clear progress interval
        if (this.progressInterval) {
            clearInterval(this.progressInterval);
        }
        
        // Hide loading state
        this.loadingState.classList.add('hidden');
        
        // Show results display
        this.resultsDisplay.classList.remove('hidden');
        
        // Set report date
        this.reportDate.textContent = new Date().toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        
        // Track Health Check completion (analytics)
        if (window.hlomoAnalytics) {
            window.hlomoAnalytics.trackHealthCheckComplete({
                chaosScore: data.chaosScore || 0,
                engagementScore: data.memberEngagementRatio || 0,
                category: data.diagnosisCategory || 'General',
                vibe: data.sentiment?.overall || 'Neutral',
                responseTime: data.averageResponseLatencyHours ? 
                    `${data.averageResponseLatencyHours.toFixed(1)}hrs` : 'N/A'
            });
        }
        
        // Populate results with animation
        this.populateResults(data);
    }

    populateResults(data) {
        // Animate engagement ratio
        this.animateNumber(this.resultEngagement, 0, data.memberEngagementRatio, '%', 1000);
        
        // Update engagement progress bar
        setTimeout(() => {
            this.engagementBar.style.width = data.memberEngagementRatio + '%';
        }, 500);
        
        // Update community vibe
        setTimeout(() => {
            this.resultVibe.textContent = data.sentiment.overall;
            this.resultSentiment.textContent = `${data.sentiment.positivePercentage}% positive sentiment`;
            
            // Update vibe indicator color
            const vibeColor = this.getVibeColor(data.sentiment.overall);
            this.vibeIndicator.className = `w-3 h-3 ${vibeColor} rounded-full`;
            
            // Update sentiment bars
            this.updateSentimentBars(data.sentiment.positivePercentage);
        }, 200);
        
        // Update response time
        setTimeout(() => {
            if (data.averageResponseLatencyHours !== null) {
                const hours = data.averageResponseLatencyHours;
                const displayValue = hours < 1 ? 
                    `${Math.round(hours * 60)}min` : 
                    `${hours.toFixed(1)}hrs`;
                
                this.resultResponseTime.innerHTML = displayValue;
                
                // Update response time progress bar (inverse - lower is better)
                const maxHours = 24;
                const progressPercent = Math.max(0, 100 - (hours / maxHours * 100));
                setTimeout(() => {
                    this.responseBar.style.width = progressPercent + '%';
                }, 300);
            } else {
                this.resultResponseTime.textContent = 'N/A';
                this.responseBar.style.width = '0%';
            }
        }, 400);
        
        // Update themes
        setTimeout(() => {
            this.updateThemes(data.keyThemes);
        }, 600);
        
        // Generate mock champions
        setTimeout(() => {
            this.updateChampions(data);
        }, 800);
    }

    animateNumber(element, start, end, suffix = '', duration = 1000) {
        const range = end - start;
        const increment = range / (duration / 16); // 60 FPS
        let current = start;
        
        const timer = setInterval(() => {
            current += increment;
            if (current >= end) {
                current = end;
                clearInterval(timer);
            }
            element.textContent = Math.round(current) + suffix;
        }, 16);
    }

    getVibeColor(sentiment) {
        switch (sentiment.toLowerCase()) {
            case 'positive':
                return 'bg-green-500';
            case 'negative':
                return 'bg-red-500';
            case 'mixed':
                return 'bg-yellow-500';
            default:
                return 'bg-gray-500';
        }
    }

    updateSentimentBars(positivePercentage) {
        const neutralPercentage = Math.max(0, 100 - positivePercentage - 10); // Assume ~10% negative
        const negativePercentage = Math.max(0, 100 - positivePercentage - neutralPercentage);
        
        const sentimentBars = document.querySelectorAll('#results-display .h-2.w-full');
        if (sentimentBars.length >= 3) {
            sentimentBars[0].style.opacity = positivePercentage / 100;
            sentimentBars[1].style.opacity = neutralPercentage / 100;
            sentimentBars[2].style.opacity = negativePercentage / 100;
        }
    }

    updateThemes(themes) {
        const themeIcons = ['📅', '🤝', '💡', '🎯', '🌟', '📱', '🏆', '🎉'];
        
        this.resultThemes.innerHTML = themes.map((theme, index) => {
            const icon = themeIcons[index % themeIcons.length];
            return `<li class="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                <span class="text-lg">${icon}</span>
                <span>${theme}</span>
            </li>`;
        }).join('');
    }

    updateChampions(data) {
        // Generate mock champions based on engagement and themes
        const championTitles = [
            '👑 Most Active Contributor',
            '💬 Highest Engagement',
            '🎯 Most Helpful Responses',
            '🌟 Community Connector',
            '📚 Knowledge Sharer'
        ];
        
        const mockNames = ['Alex', 'Jordan', 'Casey', 'Morgan', 'Taylor'];
        
        const champions = championTitles.slice(0, 3).map((title, index) => {
            return `${mockNames[index]} - ${title}`;
        });
        
        this.resultChampions.innerHTML = champions.map(champion => 
            `<li class="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                <span>${champion}</span>
            </li>`
        ).join('');
    }

    async captureLeadAndSendReport() {
        const email = this.emailInput.value.trim();
        
        console.log('🎭 DEMO: Simulating lead capture for:', email);
        
        if (!this.validateEmail(email)) {
            this.showEmailError('Please enter a valid email address');
            return;
        }
        
        try {
            // Update button state
            this.getReportBtn.innerHTML = `
                <svg class="animate-spin h-4 w-4 mr-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Sending (DEMO)...
            `;
            this.getReportBtn.disabled = true;
            
            console.log('📧 DEMO: Simulating email capture...');
            
            // Simulate API delay
            await new Promise(resolve => setTimeout(resolve, 1500));
            
            // Simulate success
            console.log('✅ DEMO: Lead capture simulated successfully');
            this.showEmailSuccess('Demo successful! In production, your detailed report would be sent to ' + email);
            this.emailInput.value = '';
            
            // Log for demonstration
            console.log('📊 DEMO: Would capture lead:', {
                email: email,
                source: 'community-health-check',
                timestamp: new Date().toISOString(),
                demoMode: true
            });
            
        } catch (error) {
            console.error('❌ Demo error:', error);
            this.showEmailError('Demo error occurred. Please try again.');
        } finally {
            // Reset button
            this.getReportBtn.innerHTML = 'Get Full Report';
            this.getReportBtn.disabled = false;
        }
    }

    validateEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    showEmailError(message) {
        // Create or update error message
        let errorDiv = document.getElementById('email-error');
        if (!errorDiv) {
            errorDiv = document.createElement('div');
            errorDiv.id = 'email-error';
            errorDiv.className = 'mt-2 text-sm text-red-600 flex items-center gap-2';
            this.emailInput.parentNode.appendChild(errorDiv);
        }
        
        errorDiv.innerHTML = `
            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"></path>
            </svg>
            <span>${message}</span>
        `;
        
        // Clear after 5 seconds
        setTimeout(() => {
            if (errorDiv) errorDiv.remove();
        }, 5000);
    }

    showEmailSuccess(message) {
        // Create success message
        let successDiv = document.getElementById('email-success');
        if (!successDiv) {
            successDiv = document.createElement('div');
            successDiv.id = 'email-success';
            successDiv.className = 'mt-2 text-sm text-green-600 flex items-center gap-2';
            this.emailInput.parentNode.appendChild(successDiv);
        }
        
        successDiv.innerHTML = `
            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"></path>
            </svg>
            <span>${message}</span>
        `;
        
        // Clear after 8 seconds
        setTimeout(() => {
            if (successDiv) successDiv.remove();
        }, 8000);
    }

    showError(message) {
        // Clear progress interval
        if (this.progressInterval) {
            clearInterval(this.progressInterval);
        }
        
        // Hide loading state
        this.loadingState.classList.add('hidden');
        
        // Show error message
        const errorHtml = `
            <div class="mt-8 bg-red-50 border border-red-200 rounded-lg p-6 text-center">
                <div class="text-red-600 mb-4">
                    <svg class="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.268 16.5c-.77.833.192 2.5 1.732 2.5z"></path>
                    </svg>
                </div>
                <h3 class="text-lg font-semibold text-red-800 mb-2">Demo Error</h3>
                <p class="text-red-700 mb-4">${message}</p>
                <button onclick="window.healthCheckDemo.resetForm()" class="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition">
                    Try Again
                </button>
            </div>
        `;
        
        // Insert error after loading state
        this.loadingState.insertAdjacentHTML('afterend', errorHtml);
    }

    resetForm() {
        // Remove any error messages
        const errorDiv = document.querySelector('.bg-red-50');
        if (errorDiv) errorDiv.remove();
        
        // Reset form state
        this.chatInput.focus();
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    window.healthCheckDemo = new CommunityHealthCheckDemo();
    console.log('🎭 Community Health Check DEMO initialized');
    console.log('ℹ️  This version simulates API responses - no backend required');
});