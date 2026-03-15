// Dynamic Articles Rendering (Provocative Magazine Style)
// Renders the featured and secondary articles based on JSON data.

const ARTICLES_DATA = [
  {
    id: 'fail-whatsapp',
    category: 'THE TECH TRAP',
    title: 'Why Your WhatsApp Group Is Failing You',
    excerpt: "You aren't a bad admin. You're just trying to run a complex organization on a tool built for casual chat. Here is the anatomy of the failure.",
    readTime: '5 min read',
    featured: true,
    cta: 'See the Data →',
    url: '/article-whatsapp-failing.html',
    meta: '📊 Data-driven'
  },
  {
    id: 'lonely-10k',
    category: 'THE CRISIS',
    title: '10,000 Friends, Never Lonelier',
    excerpt: 'We are drowning in "likes" but starving for care. Why the digital world broke our "Third Places," and why an algorithm cannot fix a broken heart—but it can schedule a meetup.',
    readTime: '4 min read',
    featured: false,
    cta: 'Read the Truth →',
    url: '/article-lonely-10k.html',
    meta: '💔 Personal'
  },
  {
    id: 'noise-capitalism',
    category: 'SOVEREIGNTY',
    title: 'Looking for Community, Finding NOISE and Capitalism',
    excerpt: 'Most "community tools" are actually just sales funnels in disguise. Stop treating your members like "leads" and start treating them like neighbors.',
    readTime: '6 min read',
    featured: false,
    cta: 'Break Free →',
    url: '/article-noise-capitalism.html',
    meta: '🔥 Controversial'
  },
  {
    id: 'human-search-engine',
    category: 'THE UNPAID CEO',
    title: 'The "Human Search Engine" Must Die',
    excerpt: '"What time is the event?" "Where is the link?" If you answer these questions manually, you are burning out. It is time to automate the chaos so you can actually lead.',
    readTime: '5 min read',
    featured: false,
    cta: 'Unbreak Your Group →',
    url: '/article-human-search-engine.html',
    meta: '⚡ Actionable'
  }
];

function renderArticles() {
  const container = document.getElementById('dynamic-articles');
  if (!container) return;

  const featured = ARTICLES_DATA.find(a => a.featured);
  const others = ARTICLES_DATA.filter(a => !a.featured);

  let html = '';

  if (featured) {
    html += `\n<section class="py-12 md:py-16 bg-white">\n  <div class="container mx-auto px-6 max-w-6xl">\n    <article class="bg-gradient-to-br from-red-50 to-orange-50 rounded-3xl shadow-2xl overflow-hidden hover:shadow-3xl transition-all duration-300 border-2 border-hlomo-orange">\n      <div class="grid md:grid-cols-2 gap-8 p-8 md:p-12">\n        <div class="flex flex-col justify-center">\n          <span class="inline-block px-3 py-1 bg-red-600 text-white text-xs font-bold tracking-wider rounded-full mb-4 w-fit">${featured.category}</span>\n          <h2 class="text-4xl md:text-5xl font-extrabold text-gray-900 mb-6 leading-tight editorial-heading">${featured.title}</h2>\n          <p class="text-xl text-gray-700 mb-6 leading-relaxed">${featured.excerpt}</p>\n          <div class="flex items-center gap-4 mb-6">\n            <span class="text-sm text-gray-500 font-medium">⏱ ${featured.readTime}</span>\n            <span class="text-gray-300">|</span>\n            <span class="text-sm text-gray-500 font-medium">${featured.meta}</span>\n          </div>\n          <a href="${featured.url}" class="inline-block bg-hlomo-orange text-white font-bold px-8 py-4 rounded-lg text-lg hover:bg-orange-600 transition shadow-lg hover:shadow-xl w-fit">${featured.cta}</a>\n        </div>\n        <div class="flex items-center justify-center">\n          <div class="relative">\n            <div class="absolute inset-0 bg-gradient-to-tr from-hlomo-orange to-red-500 rounded-2xl blur-2xl opacity-20"></div>\n            <div class="relative bg-white rounded-2xl p-8 shadow-2xl">\n              <div class="text-8xl mb-4">📱</div>\n              <div class="text-red-600 font-bold text-xl">500 UNREAD</div>\n              <div class="text-gray-400 text-sm mt-2">Your community is drowning</div>\n              <svg viewBox="0 0 200 200" class="absolute top-0 left-0 w-full h-full pointer-events-none opacity-30" aria-hidden="true">\n                <path d="M10 10 L190 30 L120 70 L190 110 L80 140 L150 190" stroke="#DC2626" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>\n              </svg>\n            </div>\n          </div>\n        </div>\n      </div>\n    </article>\n  </div>\n</section>`;
  }

  html += `\n<section class="py-12 md:py-16 bg-gray-50">\n  <div class="container mx-auto px-6 max-w-6xl">\n    <div class="grid md:grid-cols-2 gap-8">`;

  others.forEach(article => {
    html += `\n<article class="bg-white rounded-2xl shadow-xl overflow-hidden hover:shadow-2xl transition-all duration-300 border-l-4 ${article.category === 'THE CRISIS' ? 'border-blue-600' : article.category === 'SOVEREIGNTY' ? 'border-purple-600' : 'border-green-600'}">\n  <div class="p-8">\n    <span class="inline-block px-3 py-1 ${article.category === 'THE CRISIS' ? 'bg-blue-600' : article.category === 'SOVEREIGNTY' ? 'bg-purple-600' : 'bg-green-600'} text-white text-xs font-bold tracking-wider rounded-full mb-4">${article.category}</span>\n    <h3 class="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4 leading-tight editorial-heading">${article.title}</h3>\n    <p class="text-lg text-gray-700 mb-6 leading-relaxed">${article.excerpt}</p>\n    <div class="flex items-center gap-4 mb-6">\n      <span class="text-sm text-gray-500 font-medium">⏱ ${article.readTime}</span>\n      <span class="text-gray-300">|</span>\n      <span class="text-sm text-gray-500 font-medium">${article.meta}</span>\n    </div>\n    <a href="${article.url}" class="inline-block bg-gray-900 text-white font-bold px-6 py-3 rounded-lg hover:bg-gray-800 transition">${article.cta}</a>\n  </div>\n</article>`;
  });

  html += `\n    </div>\n  </div>\n</section>`;

  container.innerHTML = html;
}

// Render when DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', renderArticles);
} else {
  renderArticles();
}
