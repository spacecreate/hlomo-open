import { db } from './firebase-init.js';
import { collection, getDocs, query, where, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

document.addEventListener('DOMContentLoaded', () => {
    loadBazaarItems();
});

async function loadBazaarItems() {
    const bazaarGrid = document.getElementById('bazaar-grid');
    const loadingState = document.getElementById('loading-state');

    try {
        // For now, we'll hardcode the estate ID. This will be dynamic later.
        const estateId = 'twn_primary';
        const bazaarRef = collection(db, `estates/${estateId}/bazaar`);
        // Query for approved items only
        const q = query(bazaarRef, where("is_approved", "==", true), orderBy('createdAt', 'desc'));

        const querySnapshot = await getDocs(q);

        if (querySnapshot.empty) {
            loadingState.textContent = 'The Bazaar is currently empty. Check back soon!';
            return;
        }

        bazaarGrid.innerHTML = ''; // Clear loading state

        querySnapshot.forEach(doc => {
            const item = doc.data();
            const itemId = doc.id;
            const itemCard = createItemCard(item, itemId);
            if (itemCard) {
                bazaarGrid.appendChild(itemCard);
            }
        });

    } catch (error) {
        console.error("Error loading Bazaar items:", error);
        loadingState.innerHTML = `<p class="text-red-500">Error loading Bazaar. Please refresh the page.</p>`;
    }
}

function createItemCard(item, id) {
    const card = document.createElement('div');
    
    // Polymorphic Card Styling
    if (item.category === 'REQUEST') {
        card.className = 'bg-yellow-50 border-2 border-yellow-200 rounded-2xl shadow-lg overflow-hidden flex flex-col p-6';
        return createRequestCard(item, id); // Use a dedicated function for requests
    } else {
        card.className = 'bg-white rounded-2xl shadow-lg overflow-hidden flex flex-col';
    }


    // Expiry Logic
    let isExpired = false;
    if (item.category === 'PERISHABLE' && item.expiry_timestamp) {
        const now = new Date();
        const expiry = item.expiry_timestamp.toDate();
        if (now > expiry) {
            isExpired = true;
        }
    }

    // Image
    const imageHtml = `<div class="relative">
        <img src="${item.media_url || 'https://placehold.co/600x400/e2e8f0/4a5568?text=No+Image'}" alt="${item.title}" class="w-full h-48 object-cover">
        ${isExpired ? '<div class="absolute inset-0 bg-black bg-opacity-60 flex items-center justify-center"><span class="text-white font-bold text-xl">EXPIRED</span></div>' : ''}
        ${item.category === 'PERISHABLE' && !isExpired ? '<div class="absolute top-2 right-2 bg-green-500 text-white text-xs font-bold px-2 py-1 rounded-full">FRESH</div>' : ''}
    </div>`;

    // Body
    const body = document.createElement('div');
    body.className = 'p-6 flex-grow flex flex-col';
    
    const title = `<h3 class="text-xl font-bold text-hlomo-blue mb-2 flex-grow">${item.title}</h3>`;
    const description = `<p class="text-gray-600 text-sm mb-4">${item.description || ''}</p>`;
    
    let details = '';
    switch (item.category) {
        case 'PRODUCT':
            details = `<p class="text-2xl font-extrabold text-hlomo-orange">${item.price ? `R${item.price}` : 'Price on request'}</p>`;
            break;
        case 'SERVICE':
            details = `<div class="mt-auto pt-4">
                           <p class="text-sm text-gray-500">Duration</p>
                           <p class="text-lg font-semibold text-gray-800">${item.duration || 'Not specified'}</p>
                       </div>`;
            break;
        case 'EVENT':
            const eventDate = item.event_timestamp ? item.event_timestamp.toDate() : null;
            details = `<div class="mt-auto pt-4 border-t border-gray-100">
                           <p class="text-sm text-gray-500">When & Where</p>
                           <p class="text-lg font-semibold text-gray-800">${eventDate ? eventDate.toLocaleString('en-ZA', { weekday: 'long', hour: 'numeric', minute: 'numeric' }) : 'Date TBC'}</p>
                           <p class="text-sm text-gray-600">${item.meeting_point || 'Location TBC'}</p>
                       </div>`;
            break;
        case 'REQUEST':
            details = `<p class="text-blue-600 font-semibold">Request for Help</p>`;
            break;
        case 'PERISHABLE':
             details = `<p class="text-2xl font-extrabold text-hlomo-orange">${item.price ? `R${item.price}` : 'Price on request'}</p>`;
            break;
    }

    body.innerHTML = title + description + details;

    // Footer (Button)
    const footer = document.createElement('div');
    footer.className = 'p-6 pt-0';

    const handshakeLink = generateWhatsAppLink(item.vendor_phone, item.title);
    let buttonText = 'Contact Seller';
    if (item.category === 'REQUEST') {
        buttonText = 'I can help!';
    } else if (item.category === 'SERVICE') {
        buttonText = 'Book Now';
    } else if (item.category === 'EVENT') {
        buttonText = "I'm Interested!";
    }

    const button = `<a href="${handshakeLink}" target="_blank" class="block w-full text-center bg-hlomo-orange text-white font-bold py-3 px-4 rounded-lg hover:bg-orange-600 transition ${isExpired ? 'opacity-50 cursor-not-allowed' : ''}">
        ${buttonText}
    </a>`;

    footer.innerHTML = button;

    card.innerHTML = imageHtml;
    card.appendChild(body);
    card.appendChild(footer);

    return card;
}

function createRequestCard(item, id) {
    const card = document.createElement('div');
    card.className = 'bg-yellow-50 border-2 border-yellow-200 rounded-2xl shadow-lg overflow-hidden flex flex-col p-6 h-full';

    const handshakeLink = generateWhatsAppLink(item.vendor_phone, item.title);

    // Match Score UI
    let matchScoreHtml = '';
    if (item.potentialMatches && item.potentialMatches.length > 0) {
        const matchCount = item.potentialMatches.length;
        matchScoreHtml = `
            <div class="mt-4 p-3 bg-green-100 border border-green-200 rounded-lg">
                <p class="text-sm font-bold text-green-800">
                    <span class="font-mono bg-green-200 px-1.5 py-0.5 rounded">W</span> has found ${matchCount} potential match${matchCount > 1 ? 'es' : ''} for this request.
                </p>
            </div>
        `;
    } else if (item.matcherRunAt) {
        matchScoreHtml = `
            <div class="mt-4 p-3 bg-gray-100 border border-gray-200 rounded-lg">
                <p class="text-sm text-gray-600">
                     <span class="font-mono bg-gray-200 px-1.5 py-0.5 rounded">W</span> has analyzed this request. No direct matches found yet.
                </p>
            </div>
        `;
    }


    card.innerHTML = `
        <div class="flex-grow">
            <p class="text-sm font-bold text-yellow-700 mb-2">COMMUNITY REQUEST</p>
            <h3 class="text-xl font-bold text-gray-800 mb-3">${item.title}</h3>
            <p class="text-gray-700 text-sm">${item.description || ''}</p>
        </div>
        <div class="mt-6">
             ${matchScoreHtml}
            <a href="${handshakeLink}" target="_blank" class="block w-full text-center bg-yellow-400 text-yellow-900 font-bold py-3 px-4 rounded-lg hover:bg-yellow-500 transition mt-4">
                I can help!
            </a>
        </div>
    `;
    return card;
}


function generateWhatsAppLink(phone, title, customText) {
    if (!phone) return '#';
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const message = customText ? encodeURIComponent(customText) : encodeURIComponent(`Hi! I saw your listing for "${title}" on the Hlomo Bazaar and I'm interested.`);
    return `https://wa.me/${cleanPhone}?text=${message}`;
}
