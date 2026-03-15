/**
 * TeamGallery.js
 * Sovereign Team Profile Component
 * 
 * Displays hlomo team with high-trust profile cards
 * Uses Merriweather serif for names, Inter for bios
 * 2x2 grid (desktop) → single column (mobile)
 */

class TeamGallery {
    constructor(containerId, options = {}) {
        this.container = document.getElementById(containerId);
        this.options = {
            showFundingImpact: true,
            ...options
        };
        this.teamData = null;
    }

    async init() {
        await this.loadTeamData();
        this.render();
    }

    async loadTeamData() {
        try {
            console.log('TeamGallery: Fetching team profiles...');
            const cacheBuster = '?v=' + new Date().getTime();
            const response = await fetch('/data/team-profiles.json' + cacheBuster);
            console.log('TeamGallery: Response status:', response.status);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();
            console.log('TeamGallery: Loaded data:', data);
            this.teamData = data.team;
            console.log('TeamGallery: Team members:', this.teamData.length);
        } catch (error) {
            console.error('TeamGallery: Failed to load team profiles:', error);
            this.teamData = [];
        }
    }

    render() {
        if (!this.container || !this.teamData) return;

        const html = `
            <div class="team-gallery-wrapper">
                <div class="team-header mb-12 text-center">
                    <h2 class="font-serif text-4xl md:text-5xl text-slate-900 mb-4">The Sovereign Team</h2>
                    <p class="text-lg text-slate-600 max-w-2xl mx-auto">
                        Building infrastructure for Chapter Three communities—where dignity meets technology.
                    </p>
                </div>
                
                <div class="team-grid grid grid-cols-1 md:grid-cols-2 gap-8 max-w-6xl mx-auto">
                    ${this.teamData.map(member => this.renderCard(member)).join('')}
                </div>
            </div>
        `;

        this.container.innerHTML = html;
    }

    renderCard(member) {
        const hasFundingImpact = member.fundingImpact && this.options.showFundingImpact;
        
        return `
            <div class="team-card group relative bg-white border-2 border-slate-300 rounded-lg overflow-hidden
                        transition-all duration-300 hover:shadow-[8px_8px_0px_0px_rgba(26,43,68,0.15)]
                        hover:-translate-y-1">
                
                <!-- Profile Header -->
                <div class="p-8">
                    <div class="flex items-start gap-6 mb-6">
                        <!-- Avatar (Initials Placeholder) -->
                        <div class="flex-shrink-0">
                            <div class="w-20 h-20 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 
                                        border-2 border-slate-300 flex items-center justify-center
                                        group-hover:border-slate-400 transition-colors">
                                <span class="font-serif text-2xl font-bold text-slate-700">${member.initials}</span>
                            </div>
                        </div>
                        
                        <!-- Name & Role -->
                        <div class="flex-1">
                            <a href="${member.linkedIn}" 
                               target="_blank" 
                               rel="noopener noreferrer"
                               class="font-serif text-2xl font-bold text-slate-900 hover:text-blue-600 
                                      transition-colors inline-flex items-center gap-2 mb-2">
                                ${member.shortName}
                                <svg class="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" 
                                     fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
                                </svg>
                            </a>
                            <p class="text-base text-slate-600 mb-3">${member.role}</p>
                            
                            <!-- Sovereign Specialty Badge -->
                            <div class="inline-flex items-center gap-2 px-3 py-1 
                                        bg-gradient-to-r from-blue-50 to-slate-50
                                        border border-slate-300 rounded-full text-sm font-medium text-slate-700">
                                <svg class="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                                    <path fill-rule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/>
                                </svg>
                                ${member.sovereignSpecialty}
                            </div>
                        </div>
                    </div>
                    
                    <!-- Bio -->
                    <p class="text-sm text-slate-600 leading-relaxed mb-4">
                        ${member.provenance.substring(0, 180)}...
                    </p>
                    
                    ${hasFundingImpact ? `
                        <!-- Funding Impact Highlight (Nadeema only) -->
                        <div class="mt-4 p-4 bg-gradient-to-r from-green-50 to-emerald-50 
                                    border-l-4 border-green-500 rounded-r">
                            <div class="flex items-start gap-2">
                                <svg class="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                                    <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/>
                                </svg>
                                <div>
                                    <p class="text-xs font-semibold text-green-800 mb-1">Funding Impact</p>
                                    <p class="text-sm text-green-700">${member.fundingImpact}</p>
                                </div>
                            </div>
                        </div>
                    ` : ''}
                </div>
                
                <!-- Hover Overlay: Role in OS -->
                <div class="absolute inset-0 bg-gradient-to-br from-slate-900/95 to-slate-800/95
                            opacity-0 group-hover:opacity-100 transition-opacity duration-300
                            flex items-center justify-center p-8">
                    <div class="text-center">
                        <div class="inline-flex items-center gap-2 px-4 py-2 
                                    bg-white/10 backdrop-blur-sm border border-white/20 
                                    rounded-full text-xs font-medium text-white/80 mb-4">
                            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                <path d="M10.394 2.08a1 1 0 00-.788 0l-7 3a1 1 0 000 1.84L5.25 8.051a.999.999 0 01.356-.257l4-1.714a1 1 0 11.788 1.838L7.667 9.088l1.94.831a1 1 0 00.787 0l7-3a1 1 0 000-1.838l-7-3zM3.31 9.397L5 10.12v4.102a8.969 8.969 0 00-1.05-.174 1 1 0 01-.89-.89 11.115 11.115 0 01.25-3.762zM9.3 16.573A9.026 9.026 0 007 14.935v-3.957l1.818.78a3 3 0 002.364 0l5.508-2.361a11.026 11.026 0 01.25 3.762 1 1 0 01-.89.89 8.968 8.968 0 00-5.35 2.524 1 1 0 01-1.4 0zM6 18a1 1 0 001-1v-2.065a8.935 8.935 0 00-2-.712V17a1 1 0 001 1z"/>
                            </svg>
                            Role in the OS
                        </div>
                        <p class="text-xl font-serif text-white leading-relaxed">
                            ${member.roleInOS}
                        </p>
                    </div>
                </div>
            </div>
        `;
    }
}

// Auto-initialize if container exists
document.addEventListener('DOMContentLoaded', () => {
    console.log('TeamGallery: DOMContentLoaded fired');
    const container = document.getElementById('team-gallery');
    console.log('TeamGallery: Container found:', !!container);
    if (container) {
        console.log('TeamGallery: Initializing gallery...');
        const gallery = new TeamGallery('team-gallery');
        gallery.init().then(() => {
            console.log('TeamGallery: Initialization complete');
        }).catch(err => {
            console.error('TeamGallery: Initialization failed:', err);
        });
    }
});

// Export for manual initialization
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TeamGallery;
}
