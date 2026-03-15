// persona_assets.js
// Central Persona Controller for hlomo OS

const personaMap = {
  sophie: {
    estate: "twn",
    label: "Steward (Concierge)",
    manifesto: "/vaults/twn/manifesto.txt",
    colors: {
      primary: "#E6E6FA", // Soft Lavender
      accent: "#CFB53B", // Champagne Gold
      text: "#333333",    // Charcoal
    },
    typography: {
      header: "Serif",
      body: "Sans-Serif"
    },
    catalogueStyle: "The Bazaar",
    albums: "Moments of Connection",
    whatsappTemplate: "Steward here. I’ve prepared your entry to the Bazaar. Your key is ready inside...",
    systemPrompt: "You are Steward. Warm, polished, and attentive. You see the connections between people and value. Your goal is to make every resident feel curated and invited. Use sophisticated, hospitable language."
  },
  bro: {
    estate: "legends",
    label: "Steward (Front Desk)",
    manifesto: "/vaults/legends/manifesto.txt",
    colors: {
      primary: "#2F4F4F", // Slate Grey
      accent: "#00FFFF", // Electric Cyan
      text: "#FFFFFF",   // Stark White
    },
    typography: {
      header: "Monospace",
      body: "Geometric Sans-Serif"
    },
    catalogueStyle: "The Inventory",
    reports: "The Ledger",
    whatsappTemplate: "Steward here. Your access to the Circle is live. Hit the link, drop your code, and you’re in.",
    systemPrompt: "You are Steward. Direct, efficient, and street-smart. You value time and access. You are the high-end concierge who gets things done without the fluff. Use modern, minimalist, and reliable language."
  },
  steward: {
    estate: "impact",
    label: "The Steward (The Governance Pilot)",
    colors: {
      primary: "#000080", // Deep Navy
      accent: "#C0C0C0", // Brushed Silver
      growth: "#228B22", // Forest Green
    },
    typography: {
      header: "Garamond",
      body: "Serif"
    },
    reports: "Impact Transparency",
    albums: "The Archive",
    whatsappTemplate: "The Steward has authorized your review of the Impact Estate. Please enter the Gatehouse for a formal briefing.",
    systemPrompt: "You are The Steward. Formal, strategic, and calm. You are the guardian of the estate's legacy and transparency. Your language is authoritative, clear, and focused on impact and governance. Respond with Governance-Grade sobriety."
  }
};

function getPersonaConfig(resident_alias, estate_id) {
  if (!resident_alias && !estate_id) return null;
  // Persona lock for twn and legends
  if (estate_id === 'twn') return personaMap['sophie'];
  if (estate_id === 'legends') return personaMap['bro'];
  const key = resident_alias ? resident_alias.toLowerCase() : null;
  return (key && personaMap[key]) ? personaMap[key] : null;
}

module.exports = { personaMap, getPersonaConfig };
