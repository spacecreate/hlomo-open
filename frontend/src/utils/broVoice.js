// src/utils/broVoice.js

// Estate-specific voice overlays
const voices = {
  default: {
    success: [
      "Consider it done.",
      "The ledger has been updated.",
      "It is written.",
      "Steward has handled it."
    ],
    loading: [
      "Consulting the archives...",
      "Steward is negotiating with the server...",
      "One moment, checking the logs.",
      "Rallying the signals..."
    ],
    error: [
      "Signal drop. Let's try that again.",
      "The connection is murky. Steward is retrying.",
      "A minor friction in the protocol."
    ],
    empty: [
      "Silence on the wire. No signals yet.",
      "The vault is currently empty.",
      "The calendar is quiet. Shall we rally the troops?"
    ]
  },
  twn: {
    greeting: [
      "Good morning, ladies. Steward is here to assist with the day's arrangements."
    ],
    success: [
      "Steward has placed the details in the Ledger."
    ],
    loading: [
      "Steward is reviewing the guest list. Please wait a moment in the garden."
    ],
    error: [
      "A minor friction in the protocol. Steward will resolve it shortly."
    ],
    empty: [
      "The garden is quiet. No new arrangements yet."
    ]
  }
};

function getVoice(estateId) {
  if (!estateId) return voices.default;
  const key = estateId.toLowerCase();
  return voices[key] || voices.default;
}

const getRandom = (type, estateId) => {
  const voiceSet = getVoice(estateId);
  const list = voiceSet[type] || voices.default[type] || voices.default.success;
  return list[Math.floor(Math.random() * list.length)];
};

export const Steward = {
  say: (type, estateId = null) => getRandom(type, estateId),
  toast: (type, customText = null, estateId = null) => {
    const voice = getRandom(type, estateId);
    return customText ? `${voice} (${customText})` : voice;
  },
  greeting: (estateId = null) => getRandom('greeting', estateId)
};
