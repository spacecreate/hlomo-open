// template_map.js
// Maps each resident_alias to a specific SVG watermark for PDF theming

export const templateMap = {
  sophie: '/images/bazaar-seal.svg', // The Bazaar Seal
  bro: '/images/circle-badge.svg',   // The Circle Badge
  steward: '/images/pilots-compass.svg' // The Pilot's Compass
};

// Usage: import { templateMap } from './template_map.js';
// const svgPath = templateMap[resident_alias];
