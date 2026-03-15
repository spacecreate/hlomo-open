/**
 * API Configuration for Hlomo Platform
 * Detects environment and provides the correct API base URL
 */

function getApiBaseUrl() {
    const hostname = window.location.hostname;
    
    // Production: use Render backend
    if (hostname === 'hlomo.com' || hostname === 'www.hlomo.com') {
        return 'https://hlomo-backend.onrender.com';
    }
    
    // Local development
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
        return 'http://localhost:3000';
    }
    
    // Fallback: same origin (relative paths)
    return '';
}

// Export the API base URL
window.API_BASE_URL = getApiBaseUrl();

// Helper function to build full API URL
window.getApiUrl = function(endpoint) {
    // Remove leading slash from endpoint if present
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : '/' + endpoint;
    return window.API_BASE_URL + cleanEndpoint;
};

console.log('🌐 API Configuration loaded:', {
    hostname: window.location.hostname,
    apiBaseUrl: window.API_BASE_URL
});
