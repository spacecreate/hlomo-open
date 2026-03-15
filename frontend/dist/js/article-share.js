/**
 * article-share.js
 * Generates social share buttons dynamically based on the current page.
 * Supports: WhatsApp, LinkedIn, X (Twitter), Facebook, and Copy Link.
 */

document.addEventListener('DOMContentLoaded', () => {
    const shareContainer = document.getElementById('share-buttons');
    
    if (shareContainer) {
        const url = encodeURIComponent(window.location.href);
        const title = encodeURIComponent(document.title);
        
        shareContainer.innerHTML = `
            <div class="border-t border-gray-200 pt-8 mt-12">
                <h3 class="text-lg font-bold text-hlomo-blue mb-4 flex items-center gap-2">
                    <i class="fas fa-share-alt text-hlomo-orange"></i> Share this Signal
                </h3>
                <div class="flex flex-wrap gap-3">
                    <a href="https://wa.me/?text=${title}%20${url}" target="_blank" rel="noopener noreferrer" 
                       class="bg-green-500 text-white px-5 py-3 rounded-lg font-bold flex items-center gap-2 hover:bg-green-600 transition shadow-sm">
                        <i class="fab fa-whatsapp text-xl"></i> WhatsApp
                    </a>
                    
                    <a href="https://www.linkedin.com/sharing/share-offsite/?url=${url}" target="_blank" rel="noopener noreferrer" 
                       class="bg-[#0077b5] text-white px-5 py-3 rounded-lg font-bold flex items-center gap-2 hover:opacity-90 transition shadow-sm">
                        <i class="fab fa-linkedin text-xl"></i> LinkedIn
                    </a>
                    
                    <a href="https://twitter.com/intent/tweet?text=${title}&url=${url}" target="_blank" rel="noopener noreferrer" 
                       class="bg-black text-white px-5 py-3 rounded-lg font-bold flex items-center gap-2 hover:bg-gray-800 transition shadow-sm">
                        <i class="fab fa-x-twitter text-xl"></i> Post
                    </a>
                    
                    <a href="https://www.facebook.com/sharer/sharer.php?u=${url}" target="_blank" rel="noopener noreferrer" 
                       class="bg-[#1877F2] text-white px-5 py-3 rounded-lg font-bold flex items-center gap-2 hover:opacity-90 transition shadow-sm">
                        <i class="fab fa-facebook text-xl"></i> Share
                    </a>

                    <button onclick="navigator.clipboard.writeText(window.location.href); alert('Link copied to clipboard!');" 
                       class="bg-gray-200 text-gray-700 px-5 py-3 rounded-lg font-bold flex items-center gap-2 hover:bg-gray-300 transition shadow-sm">
                        <i class="fas fa-link text-xl"></i> Copy
                    </button>
                </div>
            </div>
        `;
    }
});