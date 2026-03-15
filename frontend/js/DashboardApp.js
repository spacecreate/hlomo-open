// DashboardApp.js
// Entry point for React dashboard integration
import React from 'react';
import { CommunityProvider } from './CommunityContext';
import EstateSwitcher from './EstateSwitcher';
import MarketDashboard from './MarketDashboard';
import EventsDashboard from './EventsDashboard';
import GalleryDashboard from './GalleryDashboard';

export default function DashboardApp() {
  // For demo, totalMembers is hardcoded; in production, fetch from Firestore
  const totalMembers = 50;
  return (
    <CommunityProvider>
      <div className="p-8">
        <div className="mb-6">
          <EstateSwitcher />
        </div>
        <div className="mb-12">
          <MarketDashboard />
        </div>
        <div className="mb-12">
          <EventsDashboard totalMembers={totalMembers} />
        </div>
        <div className="mb-12">
          <GalleryDashboard />
        </div>
      </div>
      <footer className="w-full text-center py-6 mt-12 text-hlomo-blue font-semibold bg-white border-t border-hlomo-orange">
        <span>Resident Intelligence &mdash; Sovereign Networks by Hlomo &copy; 2026</span>
      </footer>
    </CommunityProvider>
  );
}
