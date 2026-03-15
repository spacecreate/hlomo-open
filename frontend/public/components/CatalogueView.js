/**
 * CatalogueView.js
 * The Sovereign Bazaar - Premium Directory for Artisan Goods & Services
 * 
 * Design: Paper & Glass Aesthetic
 * Feel: Bespoke Golden Pages for a private estate
 * Philosophy: Keep economic velocity inside the community
 */

class CatalogueView {
    constructor(containerId, options = {}) {
        this.container = document.getElementById(containerId);
        this.options = {
            communityId: options.communityId || null,
            category: options.category || 'all',
            showTrustBadges: true,
            ...options
        };
        this.items = [];
        this.categories = [];
    }

    async init() {
        if (!this.container) {
            console.error('CatalogueView: Container not found');
            return;
        }
        await this.loadCatalogue();
        this.render();
    }

    async loadCatalogue() {
        try {
            const db = firebase.firestore();
            let query = db.collection('catalogue').where('active', '==', true);

            if (this.options.communityId) {
                query = query.where('communityId', '==', this.options.communityId);
            }

            const snapshot = await query.orderBy('createdAt', 'desc').get();
            this.items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            // Extract unique categories
            this.categories = [...new Set(this.items.map(item => item.category))].sort();
            
            console.log(`CatalogueView: Loaded ${this.items.length} items across ${this.categories.length} categories`);
        } catch (error) {
            console.error('CatalogueView: Failed to load catalogue:', error);
            this.items = [];
        }
    }

    render() {
        const filteredItems = this.options.category === 'all' 
            ? this.items 
            : this.items.filter(item => item.category === this.options.category);

        const html = `
            <div class="sovereign-bazaar">
                <!-- Header -->
                <div class="bazaar-header mb-12">
                    <h1 class="font-serif text-5xl text-slate-900 mb-4 text-center">Sovereign Bazaar</h1>
                    <p class="text-lg text-slate-600 max-w-2xl mx-auto text-center mb-8">
                        Trusted artisans and professional services from verified residents.
                    </p>

                    <!-- Category Filter -->
                    ${this.renderCategoryFilter()}
                </div>

                <!-- Catalogue Grid -->
                ${filteredItems.length > 0 ? `
                    <div class="catalogue-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        ${filteredItems.map(item => this.renderCatalogueCard(item)).join('')}
                    </div>
                ` : this.renderEmptyState()}
            </div>
        `;

        this.container.innerHTML = html;
        this.attachEventListeners();
    }

    renderCategoryFilter() {
        return `
            <div class="category-filter flex flex-wrap justify-center gap-2">
                <button class="category-btn ${this.options.category === 'all' ? 'active' : ''}" 
                        data-category="all">
                    All Services
                </button>
                ${this.categories.map(cat => `
                    <button class="category-btn ${this.options.category === cat ? 'active' : ''}" 
                            data-category="${cat}">
                        ${cat}
                    </button>
                `).join('')}
            </div>
        `;
    }

    renderCatalogueCard(item) {
        const createdDate = item.createdAt?.toDate?.() || new Date();
        const memberSince = createdDate.getFullYear();
        const primaryImage = item.images?.[0]?.url || '/assets/placeholder-service.jpg';
        const isPriceNegotiable = item.priceType === 'negotiable';
        const isQuoteRequired = item.priceType === 'quote';

        return `
            <div class="catalogue-card group bg-white border-2 border-slate-300 rounded-lg overflow-hidden
                        transition-all duration-300 hover:shadow-[8px_8px_0px_0px_rgba(26,43,68,0.15)]
                        hover:-translate-y-1">
                
                <!-- Service Image -->
                <div class="card-image relative h-48 overflow-hidden bg-slate-100">
                    <img src="${primaryImage}" 
                         alt="${item.title}"
                         class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                         loading="lazy">
                    
                    <!-- Category Badge -->
                    <div class="absolute top-4 left-4 px-3 py-1 bg-white/90 backdrop-blur-sm 
                                border border-slate-300 rounded-full text-xs font-semibold text-slate-700">
                        ${item.category}
                    </div>

                    ${item.featured ? `
                        <div class="absolute top-4 right-4 px-3 py-1 bg-blue-500 text-white 
                                    rounded-full text-xs font-semibold">
                            ⭐ Featured
                        </div>
                    ` : ''}
                </div>

                <!-- Card Content -->
                <div class="card-content p-6">
                    <!-- Title & Price -->
                    <div class="mb-4">
                        <h3 class="font-serif text-2xl font-bold text-slate-900 mb-2">${item.title}</h3>
                        <div class="flex items-baseline gap-2">
                            ${!isQuoteRequired ? `
                                <span class="text-3xl font-bold text-slate-900">${item.currency} ${item.price.toLocaleString()}</span>
                                ${isPriceNegotiable ? `
                                    <span class="text-sm text-slate-500">negotiable</span>
                                ` : ''}
                            ` : `
                                <span class="text-lg font-semibold text-slate-700">Request Quote</span>
                            `}
                        </div>
                    </div>

                    <!-- Description -->
                    <p class="text-sm text-slate-600 mb-4 line-clamp-3">
                        ${item.description}
                    </p>

                    <!-- Trust Badge -->
                    ${this.options.showTrustBadges ? `
                        <div class="trust-badge inline-flex items-center gap-2 px-3 py-1 mb-4
                                    bg-gradient-to-r from-green-50 to-emerald-50
                                    border border-green-200 rounded-full text-sm">
                            <svg class="w-4 h-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                <path fill-rule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/>
                            </svg>
                            <span class="font-medium text-green-800">Verified Resident since ${memberSince}</span>
                        </div>
                    ` : ''}

                    <!-- Tags -->
                    ${item.tags && item.tags.length > 0 ? `
                        <div class="tags flex flex-wrap gap-2 mb-4">
                            ${item.tags.slice(0, 3).map(tag => `
                                <span class="px-2 py-1 bg-slate-100 text-slate-600 text-xs rounded">
                                    ${tag}
                                </span>
                            `).join('')}
                        </div>
                    ` : ''}

                    <!-- CTA Button -->
                    <button class="request-service-btn w-full flex items-center justify-center gap-2 
                                   px-6 py-3 bg-slate-900 text-white font-semibold rounded-lg
                                   hover:bg-slate-800 transition-colors duration-200
                                   shadow-[4px_4px_0px_0px_rgba(26,43,68,1)]
                                   hover:shadow-[2px_2px_0px_0px_rgba(26,43,68,1)]
                                   hover:translate-x-[2px] hover:translate-y-[2px]
                                   active:shadow-none active:translate-x-[4px] active:translate-y-[4px]"
                            data-item-id="${item.id}"
                            data-whatsapp="${item.contactInfo?.whatsApp || ''}">
                        <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
                        </svg>
                        Request Service via Steward
                    </button>
                </div>
            </div>
        `;
    }

    renderEmptyState() {
        return `
            <div class="empty-bazaar text-center py-20">
                <div class="inline-block p-6 bg-slate-50 rounded-full mb-6">
                    <svg class="w-16 h-16 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
                    </svg>
                </div>
                <h3 class="font-serif text-3xl text-slate-900 mb-3">No Listings Yet</h3>
                <p class="text-slate-600 max-w-md mx-auto mb-6">
                    ${this.options.category === 'all' 
                        ? 'Be the first to list your service in the Sovereign Bazaar.'
                        : `No ${this.options.category} services listed yet.`}
                </p>
                <div class="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 border border-blue-200 
                            rounded-lg text-sm text-blue-800">
                    <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
                    </svg>
                    Tell Steward "I want to list my service"
                </div>
            </div>
        `;
    }

    attachEventListeners() {
        // Category filter buttons
        const categoryBtns = this.container.querySelectorAll('.category-btn');
        categoryBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                this.options.category = btn.dataset.category;
                this.render();
            });
        });

        // Request Service buttons
        const serviceBtns = this.container.querySelectorAll('.request-service-btn');
        serviceBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const itemId = btn.dataset.itemId;
                const whatsApp = btn.dataset.whatsapp;
                this.requestService(itemId, whatsApp);
            });
        });
    }

    requestService(itemId, whatsAppNumber) {
        const item = this.items.find(i => i.id === itemId);
        if (!item) return;

        // Send request via Steward (WhatsApp Business API)
        const message = `I would like to request: ${item.title}`;
        
        // In production, this would trigger a Cloud Function to route through Steward
        // For now, open WhatsApp directly with pre-filled message
        const whatsappUrl = `https://wa.me/${whatsAppNumber}?text=${encodeURIComponent(message)}`;
        window.open(whatsappUrl, '_blank');

        console.log(`Requesting service: ${item.title} from ${whatsAppNumber}`);
    }
}

// CSS Styles
const catalogueViewStyles = `
<style>
    .category-btn {
        padding: 0.5rem 1rem;
        border: 2px solid rgb(203 213 225);
        border-radius: 0.5rem;
        background: white;
        color: rgb(71 85 105);
        font-weight: 500;
        font-size: 0.875rem;
        transition: all 0.2s;
    }

    .category-btn:hover {
        border-color: rgb(148 163 184);
        background: rgb(248 250 252);
    }

    .category-btn.active {
        border-color: rgb(15 23 42);
        background: rgb(15 23 42);
        color: white;
        box-shadow: 4px 4px 0px 0px rgba(26, 43, 68, 1);
    }

    .line-clamp-3 {
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
    }
</style>
`;

// Export for manual initialization
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CatalogueView;
}
