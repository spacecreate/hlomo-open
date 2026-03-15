// EstateSwitcher.js
// Dropdown UI for switching between Estates (communities)
import React from 'react';
import { useCommunity } from './CommunityContext';

export default function EstateSwitcher() {
  const { communities, currentCommunity, switchCommunity, loading } = useCommunity();
  if (loading) return <div className="text-slate-400">Loading Estates...</div>;
  if (!communities.length) return <div className="text-slate-400">No Estates</div>;

  const handleSwitch = e => {
    const id = e.target.value;
    const comm = communities.find(c => c.id === id);
    switchCommunity(id);
    localStorage.setItem('hlomo_active_estate', id);
    // Theme injection
    if (comm?.theme) {
      document.body.style.background = comm.theme.primary;
    }
    // Logo injection (if logoUrl exists)
    if (comm?.logoUrl) {
      const logo = document.getElementById('estate-logo');
      if (logo) logo.src = comm.logoUrl;
    }
  };

  return (
    <div className="estate-switcher">
      <select
        className="border border-slate-300 bg-white text-slate-900 font-inter px-3 py-2 rounded shadow-[4px_4px_0px_0px_rgba(26,43,68,1)]"
        value={currentCommunity?.id || ''}
        onChange={handleSwitch}
        style={{ fontFamily: 'Inter, sans-serif', fontWeight: 500 }}
      >
        {communities.map(c => (
          <option key={c.id} value={c.id}>{c.name || c.id}</option>
        ))}
      </select>
      {/* Logo injection */}
      <img id="estate-logo" src={currentCommunity?.logoUrl || '/default-logo.png'} alt="Estate Logo" style={{ height: 40, marginLeft: 8 }} />
    </div>
  );
}
