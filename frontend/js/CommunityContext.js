// CommunityContext.js
// Core context for multi-tenancy. Provides currentCommunity, switchCommunity, and persistence.
import React, { createContext, useContext, useState, useEffect } from 'react';
import { getAuth } from 'firebase/auth';
import { getFirestore, collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';

const CommunityContext = createContext();

export function useCommunity() {
  return useContext(CommunityContext);
}

export function CommunityProvider({ children }) {
  const [communities, setCommunities] = useState([]);
  const [currentCommunity, setCurrentCommunity] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCommunities() {
      setLoading(true);
      const auth = getAuth();
      const db = getFirestore();
      const user = auth.currentUser;
      if (!user) return;
      const q = query(collection(db, 'communities'), where('admins', 'array-contains', user.uid));
      const snapshot = await getDocs(q);
      const comms = snapshot.docs.map(doc => {
        const data = doc.data();
        // Theme injection: fallback if missing
        const theme = data.theme || (data.name === 'Civitas' ? { primary: '#1A2B44', accent: '#F97316' } : data.name === 'Alumni' ? { primary: '#064E3B', accent: '#D1FAE5' } : { primary: '#1A2B44', accent: '#F97316' });
        return { id: doc.id, ...data, theme };
      });
      setCommunities(comms);
      // Restore last selected
      const last = localStorage.getItem('hlomo_active_estate');
      const found = comms.find(c => c.id === last) || comms[0];
      setCurrentCommunity(found);
      setLoading(false);
    }
    fetchCommunities();
  }, []);

  function switchCommunity(id) {
    const comm = communities.find(c => c.id === id);
    setCurrentCommunity(comm);
    localStorage.setItem('hlomo_active_estate', id);
    window.location.reload(); // force full refresh for now
  }

  return (
    <CommunityContext.Provider value={{ communities, currentCommunity, switchCommunity, loading }}>
      <div style={{ background: currentCommunity?.theme?.primary || '#fff', minHeight: '100vh' }}>
        {children}
      </div>
    </CommunityContext.Provider>
  );
}
