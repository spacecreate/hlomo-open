/**
 * main.js
 * Logic for the Sovereign OS Homepage (public/index.html)
 * Handles: Mobile Menu, Scroll Effects, and Pilot Registration
 */


// Sovereign Router: Parse estate slug from URL
function getEstateFromURL() {
    const path = window.location.pathname;
    const parts = path.split('/');
    return parts[1] === 'e' ? parts[2] : null;
}

// --- FOUC Prevention: Apply persona theme as early as possible ---
const estateID = getEstateFromURL();
const personaMap = {
    sophie: {
        banner: '/images/sophies-desk.png.png',
        label: 'Steward (The Curated Bazaar)',
        colors: { primary: '#E6E6FA', accent: '#CFB53B', text: '#333333' },
        typography: { header: 'serif', body: 'sans-serif' },
        desc: 'Steward curates the Bazaar. Your entry is ready. Discover moments of connection.',
        title: 'Welcome to the Bazaar.'
    },
    bro: {
        banner: '/images/bro-concierge.png.png',
        label: 'Steward (The Sovereign Desk)',
        colors: { primary: '#2F4F4F', accent: '#00FFFF', text: '#FFFFFF' },
        typography: { header: 'monospace', body: 'sans-serif' },
        desc: 'Steward keeps the Desk secure. Your sovereign access is live and invitation-governed.',
        title: 'Welcome to the Desk.'
    },
    steward: {
        banner: '/images/steward-office.png.png',
        label: 'The Steward (The Governance Pilot)',
        colors: { primary: '#000080', accent: '#C0C0C0', text: '#FFFFFF' },
        typography: { header: 'Garamond, serif', body: 'serif' },
        desc: 'The Steward authorizes your review. Enter the Gatehouse for a formal briefing.',
        title: 'Welcome to the Pilot.'
    }
};

function applyPersonaThemeEarly(resident_alias) {
    const key = (resident_alias || '').toLowerCase();
    const persona = personaMap[key] || personaMap['steward'];
    const root = document.documentElement;
    root.style.setProperty('--persona-primary', persona.colors.primary);
    root.style.setProperty('--persona-accent', persona.colors.accent);
    root.style.setProperty('--persona-text', persona.colors.text);
    root.style.setProperty('--persona-header-font', persona.typography.header);
    root.style.setProperty('--persona-body-font', persona.typography.body);
}

if (estateID) {
    // Synchronous fallback: apply default theme instantly to prevent FOUC
    applyPersonaThemeEarly('steward');
}

document.addEventListener('DOMContentLoaded', async () => {
    console.log('🏛️ Hlomo Sovereign OS Loaded');

    let personaConfig = null;
    let personaKey = 'steward';
    let persona = personaMap[personaKey];
    if (estateID) {
        try {
            const { db } = await import('./firebase-init.js');
            const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js');
            const docRef = doc(db, 'estates', estateID);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                personaConfig = docSnap.data().personaConfig || docSnap.data();
                personaKey = (personaConfig.resident_alias || estateID || 'steward').toLowerCase();
                persona = personaMap[personaKey] || personaMap['steward'];
                applyPersonaTheme(personaKey, personaConfig);
            } else {
                applyPersonaTheme('steward');
            }
        } catch (err) {
            console.error('Error fetching personaConfig:', err);
            applyPersonaTheme('steward');
        }
    } else {
        const defaultPersona = 'steward';
        personaKey = window.localStorage.getItem('resident_alias') || defaultPersona;
        persona = personaMap[personaKey] || personaMap['steward'];
        applyPersonaTheme(personaKey);
    }

    // Hide header actions (Login/Join) if present
    const headerActions = document.querySelector('.flex.items-center.space-x-4');
    if (headerActions) headerActions.style.display = 'none';

    // Hero action container logic
    const heroAction = document.getElementById('hero-action-container');
    if (heroAction) {
        heroAction.innerHTML = '';
        if (estateID) {
            // Show "Open the Desk" only for valid estateID
            const deskBtn = document.createElement('a');
            deskBtn.href = `/e/${encodeURIComponent(estateID)}`;
            deskBtn.className = 'bg-hlomo-blue text-white font-black px-10 py-5 rounded-2xl text-sm uppercase tracking-widest shadow-xl hover:bg-hlomo-slate transition transform active:scale-95 text-center';
            deskBtn.textContent = 'Open the Desk';
            heroAction.appendChild(deskBtn);
        } else {
            // Persona-aware Invite Only message
            const inviteMsg = document.createElement('div');
            inviteMsg.className = 'text-hlomo-blue text-center font-bold text-lg py-6';
            let personaNotice = 'Access to hlomo Estates is strictly managed via Admin Invitation. Direct authentication is required for entry.';
            if (personaKey === 'sophie') personaNotice = 'Steward curates the Bazaar. Entry is by invitation only.';
            if (personaKey === 'bro') personaNotice = 'Steward keeps the Desk secure. Only invited residents may enter.';
            if (personaKey === 'steward') personaNotice = 'The Steward authorizes entry by invitation only.';
            inviteMsg.textContent = personaNotice;
            heroAction.appendChild(inviteMsg);
        }
    }

    // 1. Visual Interface Logic
    initMobileMenu();
    initScrollEffects();
});



function applyPersonaTheme(resident_alias, personaConfigOverride) {
    const key = (resident_alias || '').toLowerCase();
    let persona = personaMap[key] || personaMap['steward'];
    if (personaConfigOverride) {
        persona = {
            ...persona,
            ...personaConfigOverride,
            colors: { ...persona.colors, ...personaConfigOverride.colors },
            typography: { ...persona.typography, ...personaConfigOverride.typography }
        };
    }
    // Log estateID and primaryColor for verification
    console.log('[Vibe Toggle] estateID:', resident_alias, '| primaryColor:', persona.colors.primary);
    // 1. Inject CSS variables for colors and fonts
    const root = document.documentElement;
    root.style.setProperty('--persona-primary', persona.colors.primary);
    root.style.setProperty('--persona-accent', persona.colors.accent);
    root.style.setProperty('--persona-text', persona.colors.text);
    root.style.setProperty('--persona-header-font', persona.typography.header);
    root.style.setProperty('--persona-body-font', persona.typography.body);

    // 2. Set hero banner background with fade transition
    const banner = document.getElementById('persona-hero-banner');
    if (banner) {
        banner.style.opacity = 0;
        setTimeout(() => {
            banner.style.backgroundImage = `url('${persona.banner}')`;
            banner.style.backgroundPosition = 'center 55%'; // Desk focus
            banner.style.backgroundSize = 'cover';
            banner.style.transition = 'background-image 1.2s cubic-bezier(.4,0,.2,1), opacity 1.2s cubic-bezier(.4,0,.2,1)';
            banner.style.opacity = 1;
        }, 100);
    }

    // 3. Update hero label, title, and desc
    const label = document.getElementById('persona-hero-label');
    if (label) label.textContent = persona.label;
    const title = document.getElementById('persona-hero-title');
    if (title) title.innerHTML = persona.title || 'Reclaim Your <br><span class="text-hlomo-orange">Community Signal.</span>';
    const desc = document.getElementById('persona-hero-desc');
    if (desc) desc.textContent = persona.desc;
}

/* =========================================
   1. VISUAL INTERFACE LOGIC
   ========================================= */

function initMobileMenu() {
    // We dynamically look for the header to inject the mobile menu
    const headerContainer = document.querySelector('header .container');
    
    // Safety check: if we aren't on a page with a header, stop.
    if (!headerContainer) return;

    // A. Create Hamburger Button
    const mobileBtn = document.createElement('button');
    mobileBtn.className = 'md:hidden text-hlomo-blue text-2xl focus:outline-none p-2 ml-auto';
    mobileBtn.innerHTML = '<i class="fas fa-bars"></i>';
    mobileBtn.setAttribute('aria-label', 'Toggle Menu');
    
    // Insert button before the "Log In" desktop actions
    const desktopActions = document.querySelector('.hidden.md\\:flex.items-center.space-x-4');
    if (desktopActions) {
        headerContainer.insertBefore(mobileBtn, desktopActions);
    } else {
        headerContainer.appendChild(mobileBtn);
    }

    // B. Create Mobile Drawer
    const mobileMenu = document.createElement('div');
    mobileMenu.className = 'fixed inset-0 bg-white z-40 transform translate-x-full transition-transform duration-300 ease-in-out md:hidden flex flex-col pt-24 px-6 space-y-6 shadow-2xl';
    
    // The links match your new index.html sections
    mobileMenu.innerHTML = `
        <a href="#resident-intelligence" class="text-xl font-medium text-gray-800 border-b border-gray-100 pb-2">Resident Intelligence</a>
        <a href="#imagine" class="text-xl font-medium text-gray-800 border-b border-gray-100 pb-2">Imagine</a>
        <a href="#airlock" class="text-xl font-medium text-gray-800 border-b border-gray-100 pb-2">Airlock</a>
        <a href="#articles" class="text-xl font-medium text-gray-800 border-b border-gray-100 pb-2">Insights</a>
        <a href="/" class="text-xl font-bold text-hlomo-blue mt-4">Open Desk Portal</a>
        <a href="/the-trajectory" class="bg-hlomo-blue text-white text-center py-3 rounded-lg font-bold">Read the Trajectory</a>
    `;
    document.body.appendChild(mobileMenu);

    // C. Toggle Logic
    let isOpen = false;
    const toggleMenu = () => {
        isOpen = !isOpen;
        if (isOpen) {
            mobileMenu.classList.remove('translate-x-full');
            mobileBtn.innerHTML = '<i class="fas fa-times"></i>';
            document.body.style.overflow = 'hidden'; // Lock scroll
        } else {
            mobileMenu.classList.add('translate-x-full');
            mobileBtn.innerHTML = '<i class="fas fa-bars"></i>';
            document.body.style.overflow = ''; // Unlock scroll
        }
    };

    mobileBtn.addEventListener('click', toggleMenu);

    // Close menu when a link is clicked
    mobileMenu.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', toggleMenu);
    });
}

function initScrollEffects() {
    const header = document.querySelector('header');
    if (!header) return;

    window.addEventListener('scroll', () => {
        if (window.scrollY > 10) {
            header.classList.add('shadow-md', 'bg-white/95');
            header.classList.remove('shadow-sm');
        } else {
            header.classList.remove('shadow-md', 'bg-white/95');
            header.classList.add('shadow-sm');
        }
    });
}

/* =========================================
   2. BUSINESS LOGIC (FIREBASE)
   ========================================= */

// Pilot registration logic removed for public perimeter