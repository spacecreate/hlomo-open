// Article Share Functionality

// Get article metadata from meta tags
function getArticleMetadata() {
    return {
        title: document.querySelector('meta[property="og:title"]')?.content || document.title,
        description: document.querySelector('meta[property="og:description"]')?.content || '',
        url: window.location.href
    };
}

function shareToLinkedIn() {
    const meta = getArticleMetadata();
    const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(meta.url)}`;
    window.open(linkedInUrl, '_blank', 'width=600,height=600');
}

function shareViaEmail() {
    const meta = getArticleMetadata();
    const subject = encodeURIComponent(meta.title);
    const body = encodeURIComponent(`I thought you might find this interesting:\n\n${meta.title}\n${meta.description}\n\nRead more: ${meta.url}\n\n— Shared from hlomo`);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
}

async function copyLink() {
    const url = window.location.href;
    try {
        await navigator.clipboard.writeText(url);
        showCopyFeedback();
    } catch (err) {
        // Fallback for older browsers
        const textArea = document.createElement('textarea');
        textArea.value = url;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        showCopyFeedback();
    }
}

function showCopyFeedback() {
    const feedback = document.getElementById('copy-feedback');
    if (feedback) {
        feedback.style.opacity = '1';
        setTimeout(() => {
            feedback.style.opacity = '0';
        }, 2000);
    }
}

// Show share bar after user scrolls a bit
window.addEventListener('scroll', () => {
    const shareBar = document.getElementById('article-share-bar');
    if (shareBar && window.scrollY > 200) {
        shareBar.classList.remove('hidden');
        shareBar.classList.add('flex');
    }
});

// Load share component HTML
fetch('/article-share.html')
    .then(response => response.text())
    .then(html => {
        document.body.insertAdjacentHTML('beforeend', html);
    });
