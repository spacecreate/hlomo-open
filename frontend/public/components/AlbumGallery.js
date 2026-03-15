/**
 * AlbumGallery.js
 * The Heritage Vault - Sovereign Photo Exhibition
 * 
 * Design: Paper & Glass Aesthetic
 * Feel: High-end photography exhibition with generous whitespace
 * Philosophy: Photos never expire, provenance always visible
 */

class AlbumGallery {
    constructor(containerId, options = {}) {
        this.container = document.getElementById(containerId);
        this.options = {
            residentId: options.residentId || null,
            communityId: options.communityId || null,
            showProvenance: true,
            ...options
        };
        this.albums = [];
        this.focusMode = null;
    }

    async init() {
        if (!this.container) {
            console.error('AlbumGallery: Container not found');
            return;
        }
        await this.loadAlbums();
        this.render();
    }

    async loadAlbums() {
        try {
            const db = firebase.firestore();
            let query = db.collection('albums');

            if (this.options.residentId) {
                query = query.where('residentId', '==', this.options.residentId);
            } else if (this.options.communityId) {
                query = query.where('communityId', '==', this.options.communityId)
                            .where('visibility', 'in', ['community', 'public']);
            }

            const snapshot = await query.orderBy('createdAt', 'desc').get();
            this.albums = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            
            console.log(`AlbumGallery: Loaded ${this.albums.length} albums`);
        } catch (error) {
            console.error('AlbumGallery: Failed to load albums:', error);
            this.albums = [];
        }
    }

    render() {
        if (this.albums.length === 0) {
            this.container.innerHTML = this.renderEmptyState();
            return;
        }

        const html = `
            <div class="heritage-vault">
                <!-- Header -->
                <div class="vault-header mb-12 text-center">
                    <h1 class="font-serif text-5xl text-slate-900 mb-4">Heritage Vault</h1>
                    <p class="text-lg text-slate-600 max-w-2xl mx-auto">
                        Sovereign storage for your community's memories. High-resolution originals preserved forever.
                    </p>
                </div>

                <!-- Albums Grid -->
                <div class="albums-masonry">
                    ${this.albums.map(album => this.renderAlbumCard(album)).join('')}
                </div>
            </div>

            <!-- Focus Mode Overlay (Hidden by default) -->
            <div id="focus-mode" class="focus-mode hidden">
                <div class="focus-overlay"></div>
                <div class="focus-content">
                    <button class="focus-close" onclick="albumGallery.closeFocusMode()">
                        <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                        </svg>
                    </button>
                    <div class="focus-image-container"></div>
                    <div class="focus-metadata"></div>
                </div>
            </div>
        `;

        this.container.innerHTML = html;
        this.attachEventListeners();
    }

    renderAlbumCard(album) {
        const photoCount = album.photos?.length || 0;
        const coverPhoto = album.coverPhotoUrl || album.photos?.[0]?.url || '/assets/placeholder-album.jpg';
        const createdDate = album.createdAt?.toDate?.() || new Date();

        return `
            <div class="album-card group cursor-pointer" data-album-id="${album.id}">
                <!-- Cover Image -->
                <div class="album-cover relative overflow-hidden rounded-lg border-2 border-slate-300 
                            group-hover:border-slate-400 transition-all duration-300
                            group-hover:shadow-[6px_6px_0px_0px_rgba(26,43,68,0.1)]">
                    <img src="${coverPhoto}" 
                         alt="${album.albumName}"
                         class="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-500"
                         loading="lazy">
                    
                    <!-- Photo Count Badge -->
                    <div class="absolute top-4 right-4 bg-white/90 backdrop-blur-sm px-3 py-1 
                                rounded-full border border-slate-300 text-sm font-medium text-slate-700">
                        <svg class="w-4 h-4 inline mr-1" fill="currentColor" viewBox="0 0 20 20">
                            <path fill-rule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clip-rule="evenodd"/>
                        </svg>
                        ${photoCount} ${photoCount === 1 ? 'photo' : 'photos'}
                    </div>
                </div>

                <!-- Album Info -->
                <div class="album-info mt-4 px-2">
                    <h3 class="font-serif text-2xl font-bold text-slate-900 mb-2">${album.albumName}</h3>
                    ${album.description ? `<p class="text-sm text-slate-600 mb-3">${album.description}</p>` : ''}
                    
                    <!-- Metadata -->
                    <div class="flex items-center gap-4 text-xs text-slate-500">
                        <span>${createdDate.toLocaleDateString('en-ZA', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                        ${this.options.showProvenance ? `
                            <span class="flex items-center gap-1">
                                <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                                    <path fill-rule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clip-rule="evenodd"/>
                                </svg>
                                Sovereign Vault
                            </span>
                        ` : ''}
                    </div>
                </div>
            </div>
        `;
    }

    renderEmptyState() {
        return `
            <div class="empty-vault text-center py-20">
                <div class="inline-block p-6 bg-slate-50 rounded-full mb-6">
                    <svg class="w-16 h-16 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/>
                    </svg>
                </div>
                <h3 class="font-serif text-3xl text-slate-900 mb-3">No Albums Yet</h3>
                <p class="text-slate-600 max-w-md mx-auto mb-6">
                    Upload photos via Steward on WhatsApp to create your first Heritage Vault album.
                </p>
                <div class="inline-flex items-center gap-2 px-4 py-2 bg-green-50 border border-green-200 
                            rounded-lg text-sm text-green-800">
                    <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
                    </svg>
                    Send photos to Steward on WhatsApp
                </div>
            </div>
        `;
    }

    attachEventListeners() {
        const albumCards = this.container.querySelectorAll('.album-card');
        albumCards.forEach(card => {
            card.addEventListener('click', () => {
                const albumId = card.dataset.albumId;
                this.openAlbum(albumId);
            });
        });
    }

    async openAlbum(albumId) {
        const album = this.albums.find(a => a.id === albumId);
        if (!album || !album.photos || album.photos.length === 0) return;

        // Show first photo in Focus Mode
        this.showFocusMode(album, 0);
    }

    showFocusMode(album, photoIndex) {
        const photo = album.photos[photoIndex];
        const focusMode = document.getElementById('focus-mode');
        const imageContainer = focusMode.querySelector('.focus-image-container');
        const metadataContainer = focusMode.querySelector('.focus-metadata');

        const uploadDate = photo.uploadedAt?.toDate?.() || new Date();

        imageContainer.innerHTML = `
            <img src="${photo.url}" 
                 alt="${photo.caption || album.albumName}"
                 class="focus-image">
        `;

        metadataContainer.innerHTML = `
            <div class="focus-caption font-serif text-2xl text-white mb-4">
                ${photo.caption || album.albumName}
            </div>
            <div class="focus-date text-white/80 mb-6">
                ${uploadDate.toLocaleDateString('en-ZA', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                })}
            </div>
            ${this.options.showProvenance ? `
                <div class="focus-provenance inline-flex items-center gap-2 px-4 py-2 
                            bg-white/10 backdrop-blur-sm border border-white/20 rounded-lg text-sm text-white/90">
                    <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                        <path fill-rule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clip-rule="evenodd"/>
                    </svg>
                    Stored in ${album.albumName} Sovereign Vault · Encrypted at rest
                </div>
            ` : ''}
            <div class="focus-navigation mt-6 flex items-center gap-4">
                ${photoIndex > 0 ? `
                    <button onclick="albumGallery.showFocusMode(albumGallery.albums.find(a => a.id === '${album.id}'), ${photoIndex - 1})"
                            class="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg transition-colors">
                        ← Previous
                    </button>
                ` : ''}
                <span class="text-white/70">${photoIndex + 1} / ${album.photos.length}</span>
                ${photoIndex < album.photos.length - 1 ? `
                    <button onclick="albumGallery.showFocusMode(albumGallery.albums.find(a => a.id === '${album.id}'), ${photoIndex + 1})"
                            class="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg transition-colors">
                        Next →
                    </button>
                ` : ''}
            </div>
        `;

        focusMode.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }

    closeFocusMode() {
        const focusMode = document.getElementById('focus-mode');
        focusMode.classList.add('hidden');
        document.body.style.overflow = '';
    }
}

// CSS to be added to page (could be in <style> tag or external stylesheet)
const albumGalleryStyles = `
<style>
    .albums-masonry {
        column-count: 3;
        column-gap: 2rem;
    }

    @media (max-width: 1024px) {
        .albums-masonry { column-count: 2; }
    }

    @media (max-width: 640px) {
        .albums-masonry { column-count: 1; }
    }

    .album-card {
        break-inside: avoid;
        margin-bottom: 2rem;
    }

    .focus-mode {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 9999;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .focus-overlay {
        position: absolute;
        inset: 0;
        background: rgba(15, 23, 42, 0.95);
        backdrop-filter: blur(10px);
    }

    .focus-content {
        position: relative;
        max-width: 90vw;
        max-height: 90vh;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2rem;
    }

    .focus-close {
        position: absolute;
        top: -60px;
        right: 0;
        color: white;
        opacity: 0.8;
        transition: opacity 0.2s;
    }

    .focus-close:hover {
        opacity: 1;
    }

    .focus-image {
        max-width: 90vw;
        max-height: 70vh;
        object-fit: contain;
        border-radius: 0.5rem;
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
    }

    .focus-metadata {
        text-align: center;
        max-width: 600px;
    }
</style>
`;

// Global instance for onclick handlers
let albumGallery = null;

// Export for manual initialization
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AlbumGallery;
}
