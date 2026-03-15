/**
 * hlomo-live-chat.js
 * Steward Concierge - The Sovereign Concierge
 * MERGED VERSION: Full Logic + New "Bell" Design.
 */

class BroConcierge {
    constructor(personaConfig = null) {
        this.isOpen = false;
        this.state = {
            stage: 'welcome', // welcome, qualify, capture, closing
            userType: null,   // leader, investor, curious
            name: null,
            email: null,
            history: []
        };

        // Persona config (optional)
        this.persona = personaConfig || this.detectPersona();

        // Persona-driven script
        this.script = this.getPersonaScript();

        this.init();
    }

    detectPersona() {
        // Landing page defaults to Steward to support concierge-led enquiries.
        const isLanding = window.location.pathname === '/' || window.location.pathname.endsWith('/index.html');
        const fallbackAlias = isLanding ? 'steward' : 'bro';
        const key = (window.localStorage.getItem('resident_alias') || fallbackAlias).toLowerCase();
        const personaMap = {
            sophie: {
                name: 'Steward',
                avatar: '🧶',
                color: '#E6E6FA',
            },
            bro: {
                name: 'Steward',
                avatar: '🤙',
                color: '#2F4F4F',
            },
            steward: {
                name: 'The Steward',
                avatar: '🛡️',
                color: '#000080',
            }
        };
        return personaMap[key] || personaMap['bro'];
    }

    getPersonaScript() {
        // Persona-specific system prompts
        if (this.persona && this.persona.name === 'Steward') {
            return {
                welcome: [
                    "Welcome to the Bazaar. I'm Steward.",
                    "I curate moments of connection and commerce.",
                    "Are you here to trade, connect, or just browse?"
                ],
                leader_path: [
                    "Is your group a vibrant marketplace or a quiet lounge?",
                    "How do you keep the balance?"
                ],
                investor_path: [
                    "You're exploring the Bazaar's mechanics.",
                    "Would you like to see the vendor manifest or the curation protocol?"
                ],
                capture_email: [
                    "I can send you a Bazaar entry pass. What's your email?"
                ]
            };
        } else if (this.persona && this.persona.name === 'The Steward') {
            return {
                welcome: [
                    "Welcome to the Pilot. I'm the Steward.",
                    "I oversee governance and transparency.",
                    "Are you here for a briefing or to review impact?"
                ],
                leader_path: [
                    "Is your estate running smoothly or facing challenges?",
                    "What governance tools do you need?"
                ],
                investor_path: [
                    "You're reviewing the Pilot's compass.",
                    "Would you like to see the impact log or the governance charter?"
                ],
                capture_email: [
                    "I can send you a Pilot's Compass. What's your email?"
                ]
            };
        } else {
            // Default: Steward
            return {
                welcome: [
                    "Welcome to the Estate Desk. I'm the Steward.",
                    "I can explain the platform, shape your enquiry, and route your Estate request.",
                    "What would you like to understand first?"
                ],
                leader_path: [
                    "Got it. Is it a WhatsApp group?", 
                    "And be honest... is it organized, or a bit chaotic?"
                ],
                investor_path: [
                    "Understood. You're looking at the mechanics.",
                    "We're building the OS for the 'Chapter 3' web—post-social-media.",
                    "Would you like to see the Pitch Deck or the Tech Stack?"
                ],
                capture_email: [
                    "I can register your Airlock enquiry and send next-step guidance.",
                    "What's the best email for your request?"
                ]
            };
        }
    }

    init() {
        this.injectStyles();
        this.createWidget();
        this.setupListeners();
        
        // Hide the static HTML button if it exists (Prevent Double Steward)
        const staticBtn = document.querySelector('.bro-fab');
        if (staticBtn) staticBtn.style.display = 'none';

        // Auto-greet after 5 seconds
        setTimeout(() => {
            if (!this.isOpen) this.showNotification("Ask Steward about Estates");
        }, 5000);

        console.log('🔔 Steward Concierge is Online.');
    }

    // 1. VISUALS
    injectStyles() {
        const style = document.createElement('style');
        style.textContent = `
            #bro-widget { position: fixed; bottom: 30px; right: 30px; z-index: 9999; font-family: 'Inter', sans-serif; }
            
            /* The Launcher Bubble */
            #bro-launcher {
                width: 60px; height: 60px;
                background: #F97316; /* Hlomo Orange */
                border-radius: 50%;
                box-shadow: 0 4px 14px rgba(0,0,0,0.2);
                cursor: pointer;
                display: flex; align-items: center; justify-content: center;
                transition: transform 0.2s;
                font-size: 24px; color: white;
                border: 2px solid white;
            }
            #bro-launcher:hover { transform: scale(1.05); background: #ea580c; }
            
            /* The Notification Pill */
            #bro-notification {
                position: absolute; right: 70px; top: 10px;
                background: white; color: #1A2B44;
                padding: 8px 16px; border-radius: 20px 20px 4px 20px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                font-size: 14px; font-weight: 600;
                white-space: nowrap;
                opacity: 0; transform: translateX(10px); transition: all 0.3s;
                pointer-events: none;
            }
            #bro-notification.visible { opacity: 1; transform: translateX(0); }

            /* The Chat Window */
            #bro-window {
                position: absolute; bottom: 80px; right: 0;
                width: 360px; height: 500px;
                background: white;
                border-radius: 16px;
                box-shadow: 0 10px 40px rgba(0,0,0,0.15);
                display: flex; flex-direction: column;
                opacity: 0; pointer-events: none; transform: translateY(20px);
                transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
                overflow: hidden;
                border: 1px solid #E5E7EB;
            }
            #bro-window.open { opacity: 1; pointer-events: auto; transform: translateY(0); }

            /* Header */
            .bro-header {
                background: #1A2B44; color: white; padding: 16px;
                display: flex; justify-content: space-between; align-items: center;
            }
            .bro-title { font-weight: 700; font-size: 16px; display: flex; align-items: center; gap: 10px; }
            .bro-status { width: 8px; height: 8px; background: #22C55E; border-radius: 50%; display: inline-block; }

            /* Messages Area */
            #bro-messages {
                flex: 1; padding: 20px; overflow-y: auto;
                background: #F8F9FA;
                display: flex; flex-direction: column; gap: 16px;
            }
            
            /* New Message Bubbles (Avatar Style) */
            .msg-row { display: flex; gap: 12px; animation: popIn 0.3s ease; }
            .msg-row.user { flex-direction: row-reverse; }
            
            .msg-avatar {
                width: 32px; height: 32px; border-radius: 50%;
                display: flex; align-items: center; justify-content: center;
                flex-shrink: 0; font-size: 12px;
            }
            .msg-avatar.bot { background: #1A2B44; color: white; }
            .msg-avatar.user { background: #E5E7EB; color: #6B7280; }

            .msg-bubble {
                max-width: 80%; padding: 12px 16px; border-radius: 16px;
                font-size: 14px; line-height: 1.5; box-shadow: 0 1px 2px rgba(0,0,0,0.05);
            }
            .msg-row.bot .msg-bubble { background: white; border: 1px solid #E5E7EB; border-top-left-radius: 4px; color: #374151; }
            .msg-row.user .msg-bubble { background: #F97316; color: white; border-top-right-radius: 4px; }
            
            /* Typing Indicator */
            .typing { display: flex; gap: 4px; padding: 12px; background: white; border-radius: 12px; width: fit-content; margin-bottom: 8px; display: none; margin-left: 44px; }
            .dot { width: 6px; height: 6px; background: #9CA3AF; border-radius: 50%; animation: bounce 1.4s infinite ease-in-out; }
            .dot:nth-child(1) { animation-delay: -0.32s; }
            .dot:nth-child(2) { animation-delay: -0.16s; }

            /* Inputs */
            #bro-inputs { padding: 16px; background: white; border-top: 1px solid #F3F4F6; }
            .quick-btn {
                display: block; width: 100%; padding: 10px; margin-bottom: 8px;
                background: white; border: 1px solid #E5E7EB; border-radius: 8px;
                color: #1A2B44; font-size: 13px; font-weight: 600; cursor: pointer;
                transition: all 0.2s; text-align: left;
            }
            .quick-btn:hover { background: #F3F4F6; border-color: #F97316; color: #F97316; }
            
            .text-input-area { display: flex; gap: 8px; }
            #bro-text-input {
                flex: 1; padding: 10px; border: 1px solid #E5E7EB; border-radius: 8px;
                font-size: 14px; outline: none;
            }
            #bro-text-input:focus { border-color: #F97316; }
            #bro-send {
                background: #1A2B44; color: white; border: none; padding: 0 16px;
                border-radius: 8px; cursor: pointer; font-weight: 600;
            }
            #bro-send:hover { background: #F97316; }

            @keyframes popIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
            @keyframes bounce { 0%, 80%, 100% { transform: scale(0); } 40% { transform: scale(1); } }
            
            /* Mobile Override */
            @media (max-width: 480px) {
                #bro-window { width: 100vw; height: 100dvh; bottom: 0; right: 0; border-radius: 0; }
                #bro-launcher { bottom: 20px; right: 20px; }
            }
        `;
        document.head.appendChild(style);
    }

    createWidget() {
        const div = document.createElement('div');
        div.id = 'bro-widget';
        div.innerHTML = `
            <div id="bro-notification"></div>
            <div id="bro-launcher"><i class="fas fa-bell"></i></div>
            
            <div id="bro-window">
                <div class="bro-header">
                    <div class="bro-title">
                        <div class="bg-white/20 p-1.5 rounded-full"><i class="fas fa-bell text-sm"></i></div>
                        Steward <span class="text-xs font-normal opacity-70 ml-1">| Concierge</span>
                    </div>
                    <div style="cursor:pointer;" id="bro-close"><i class="fas fa-times"></i></div>
                </div>
                
                <div id="bro-messages"></div>
                
                <div class="typing" id="bro-typing">
                    <div class="dot"></div><div class="dot"></div><div class="dot"></div>
                </div>
                
                <div id="bro-inputs">
                    <div id="quick-options"></div>
                    <div class="text-input-area" style="display:none;" id="text-input-wrapper">
                        <input type="text" id="bro-text-input" placeholder="Ask Steward...">
                        <button id="bro-send"><i class="fas fa-arrow-up"></i></button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(div);
    }

    setupListeners() {
        document.getElementById('bro-launcher').addEventListener('click', () => this.toggleWindow());
        document.getElementById('bro-close').addEventListener('click', () => this.toggleWindow());
        
        document.getElementById('bro-send').addEventListener('click', () => this.handleTextInput());
        document.getElementById('bro-text-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleTextInput();
        });
    }

    toggleWindow() {
        this.isOpen = !this.isOpen;
        const win = document.getElementById('bro-window');
        const badge = document.getElementById('bro-notification');
        
        if (this.isOpen) {
            win.classList.add('open');
            badge.classList.remove('visible');
            if (this.state.history.length === 0) this.startConversation();
        } else {
            win.classList.remove('open');
        }
    }

    showNotification(text) {
        const badge = document.getElementById('bro-notification');
        badge.textContent = text;
        badge.classList.add('visible');
    }

    // 2. CONVERSATION LOGIC (UNCHANGED)
    async startConversation() {
        for (const line of this.script.welcome) {
            await this.botSpeak(line);
        }
        this.showOptions([
            { text: "What exactly is an Estate?", value: "what_estate" },
            { text: "I want to request an Estate", value: "request_estate" },
            { text: "I'm exploring the platform", value: "curious" }
        ]);
    }

    getDisplayText(value, fallback) {
        const map = {
            leader: "I run a community (it's messy)",
            curious: "I'm exploring the platform",
            investor: "I'm an investor",
            chaos: "Exactly. It's chaos.",
            quiet: "No, it's too quiet.",
            deck: "Show me the deck",
            tool: "Read the trajectory article",
            library: "Open the library",
            what_estate: "What exactly is an Estate?",
            request_estate: "I want to request an Estate"
        };
        return map[value] || fallback || value;
    }

    showTextInput(placeholder) {
        const wrapper = document.getElementById('text-input-wrapper');
        const input = document.getElementById('bro-text-input');
        if (!wrapper || !input) return;
        wrapper.style.display = 'flex';
        input.placeholder = placeholder || 'Type your response...';
        input.focus();
    }

    async captureLead(email, source = 'steward-airlock') {
        try {
            const response = await fetch('/api/capture-lead', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, source })
            });
            if (!response.ok) {
                return false;
            }
            return true;
        } catch {
            return false;
        }
    }

    async handleInput(value = null) {
        // If coming from button click, value is passed. Else read input.
        const input = value || document.getElementById('bro-text-input').value;
        if (!input) return;

        // Visuals
        this.userSpeak(this.getDisplayText(value, input));
        document.getElementById('bro-text-input').value = '';
        document.getElementById('quick-options').innerHTML = ''; // Clear buttons
        document.getElementById('text-input-wrapper').style.display = 'none';

        if (this.state.stage === 'capture_email') {
            const email = String(input).trim();
            const looksLikeEmail = /.+@.+\..+/.test(email);
            if (!looksLikeEmail) {
                await this.botSpeak('Please share a valid email so I can route your Estate enquiry.');
                this.showTextInput('name@domain.com');
                return;
            }
            const captured = await this.captureLead(email);
            if (captured) {
                await this.botSpeak('Received. Your enquiry is now in the Airlock queue.');
                await this.botSpeak('You can expect a structured follow-up from the Hlomo desk.');
            } else {
                await this.botSpeak('I could not log that just now. Please retry or email info@hlomo.com.');
            }
            this.state.stage = 'closing';
            this.showOptions([
                { text: 'What exactly is an Estate?', value: 'what_estate' },
                { text: 'Read the trajectory article', value: 'tool' }
            ]);
            return;
        }

        // LOGIC ROUTER
        if (value === 'what_estate' || String(input).toLowerCase().includes('what exactly is an estate') || String(input).toLowerCase().includes('what is an estate')) {
            await this.botSpeak('An Estate is a private operating environment for a real community.');
            await this.botSpeak('It combines governance memory, role-aware resident intelligence, and concierge workflows across family, alumni, or commerce contexts.');
            await this.botSpeak('Think of it as a sovereign command layer for relationships, not a public social feed.');
            this.showOptions([
                { text: 'I want to request an Estate', value: 'request_estate' },
                { text: 'Read the trajectory article', value: 'tool' }
            ]);
        }
        else if (value === 'request_estate') {
            this.state.stage = 'capture_email';
            await this.botSpeak('Excellent. I will open an Airlock enquiry under your email.');
            await this.botSpeak('Please enter the best email for your Estate request.');
            this.showTextInput('name@domain.com');
        }
        else if (this.state.stage === 'welcome') {
            if (input.toLowerCase().includes('run') || value === 'leader') {
                this.state.userType = 'leader';
                this.state.stage = 'qualify';
                await this.botSpeak("Understood. Let me guess: It's on WhatsApp, and it's getting noisy?");
                this.showOptions([
                    { text: "Exactly. It's chaos.", value: "chaos" },
                    { text: "No, it's actually too quiet.", value: "quiet" }
                ]);
            } 
            else if (value === 'investor') {
                this.state.userType = 'investor';
                await this.botSpeak("Respect. We are building the operating system for the next decade of social connection.");
                await this.botSpeak("Would you like to see the Pitch Deck or book a briefing with Tracy?");
                this.showOptions([
                    { text: "Show me the Deck", value: "deck" },
                    { text: "Book Briefing", value: "book" }
                ]);
            }
            else {
                // Default / Curious
                await this.botSpeak("Cool. Feel free to browse the Library.");
                await this.botSpeak("If you want to understand the entropy pattern first, open the trajectory article.");
                this.showOptions([{text: "Go to Library", value: "library"}]);
            }
        } 
        else if (this.state.stage === 'qualify') {
            if (value === 'chaos' || value === 'quiet') {
                await this.botSpeak("We can fix that. But first we need to diagnose it.");
                await this.botSpeak("The trajectory article explains the operating pattern and where governance fails.");
                await this.botSpeak("I can open it for you now.");
                this.showOptions([
                    { text: "Yes, open the article", value: "tool" },
                    { text: "Tell me more first", value: "more" }
                ]);
            }
        }
        // GLOBAL HANDLERS
        else if (value === 'deck') {
            window.open('https://hlomo-8ba54.web.app/sovereign-docs/01-manifesto.html', '_blank');
            await this.botSpeak("I've opened the Manifesto in a new tab.");
        }
        else if (value === 'tool') {
            window.open('https://hlomo-8ba54.web.app/the-trajectory', '_blank');
            await this.botSpeak("Opening the trajectory article...");
        }
        else if (value === 'library') {
            window.open('https://hlomo-8ba54.web.app/sovereign-docs/01-manifesto.html', '_blank');
            await this.botSpeak("I've opened the Library in a new tab.");
        }
    }

    // 3. UTILITIES (UPDATED WITH BELL AVATARS)
    async botSpeak(text) {
        const container = document.getElementById('bro-messages');
        const typing = document.getElementById('bro-typing');

        // Safety: If the chat window isn't found, stop to prevent errors.
        if (!container) return;

        // 1. Show Typing Indicator (if it exists)
        if (typing) {
            typing.style.display = 'flex';
            container.scrollTop = container.scrollHeight;
        }

        // 2. Fake "Think Time" (Natural feel)
        await new Promise(r => setTimeout(r, 800));

        // 3. Hide Typing Indicator
        if (typing) {
            typing.style.display = 'none';
        }

        // 4. Create the Message Row
        const row = document.createElement('div');
        row.className = 'msg-row bot';
        // Persona avatar and color
        const avatar = this.persona && this.persona.avatar ? this.persona.avatar : '<i class="fas fa-robot"></i>';
        const color = this.persona && this.persona.color ? this.persona.color : '#1A2B44';
        row.innerHTML = `
            <div class="msg-avatar bot" style="background:${color};">${avatar}</div>
            <div class="msg-bubble">${text}</div>
        `;

        // 5. THE FIX: Safe Insertion Logic
        if (typing && typing.parentNode === container) {
            container.insertBefore(row, typing);
        } else {
            container.appendChild(row);
            if (typing) container.appendChild(typing);
        }

        container.scrollTop = container.scrollHeight;
    }

    userSpeak(text) {
        const container = document.getElementById('bro-messages');
        const typing = document.getElementById('bro-typing');
        
        const row = document.createElement('div');
        row.className = 'msg-row user';
        row.innerHTML = `
            <div class="msg-avatar user"><i class="fas fa-user"></i></div>
            <div class="msg-bubble">${text}</div>
        `;
        container.insertBefore(row, typing);
        container.scrollTop = container.scrollHeight;
    }

    showOptions(options) {
        const container = document.getElementById('quick-options');
        container.innerHTML = '';
        
        options.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = 'quick-btn';
            btn.textContent = opt.text;
            btn.onclick = () => this.handleInput(opt.value);
            container.appendChild(btn);
        });
    }

    openAndAsk(promptValue) {
        if (!this.isOpen) {
            this.toggleWindow();
        }
        setTimeout(() => this.handleInput(promptValue), 500);
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    window.bro = new BroConcierge();
    window.stewardConcierge = window.bro;
});