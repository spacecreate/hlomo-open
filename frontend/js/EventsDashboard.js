// EventsDashboard.js
// React component for Chronos Engine (Events module)
// Multi-tenant: scoped to currentCommunity
import React, { useEffect, useState } from 'react';
import { useCommunity } from './CommunityContext';
import { getFirestore, collection, query, getDocs } from 'firebase/firestore';
import { Steward } from '../src/utils/broVoice';

function calculateVitalityScore(event, totalMembers) {
  const rsvpCount = event.rsvps ? Object.keys(event.rsvps).length : 0;
  return totalMembers ? ((rsvpCount / totalMembers) * 100).toFixed(1) : '0.0';
}

export default function EventsDashboard({ totalMembers }) {
  const { currentCommunity, loading } = useCommunity();
  const [events, setEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);

  useEffect(() => {
    async function fetchEvents() {
      if (!currentCommunity) return;
      setLoadingEvents(true);
      const db = getFirestore();
      const q = query(collection(db, 'communities', currentCommunity.id, 'events'));
      const snapshot = await getDocs(q);
      const fetched = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setEvents(fetched);
      setLoadingEvents(false);
    }
    fetchEvents();
  }, [currentCommunity]);

  if (loading || loadingEvents) return <div className="text-gray-500">{Steward.say('loading')}</div>;
  if (!events.length) return <div className="text-gray-500">{Steward.say('empty')}</div>;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-hlomo-blue">Estate Events</h1>
        <div>
          <span className="font-semibold mr-2">Vitality Score:</span>
          <span className="text-hlomo-orange">{calculateVitalityScore(events[0], totalMembers)}%</span>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {events.map(event => (
          <div key={event.id} className="border rounded-lg p-4 bg-white shadow-md">
            <div className="font-bold text-lg mb-2">{event.title}</div>
            <div className="mb-2 text-hlomo-orange">{event.date}</div>
            <div className="mb-2 text-gray-700">{event.description}</div>
            <div className="mb-2 text-sm text-gray-500">RSVPs: {event.rsvps ? Object.keys(event.rsvps).length : 0}</div>
            <button className="bg-hlomo-orange text-white px-4 py-2 rounded mt-2" onClick={() => console.log('Town Crier:', event.id)}>Town Crier</button>
          </div>
        ))}
      </div>
    </div>
  );
}
