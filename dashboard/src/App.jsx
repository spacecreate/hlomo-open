// UPDATED FILE: C:\Users\tracy\dashboard\src\App.jsx
import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import './App.css';
import Archive from './Archive';
import Bazaar from './Bazaar';
import Dashboard from './Dashboard';
import Login from './Login';
import Memory from './Memory';
import Knowledge from './Knowledge';
import { auth } from './firebase';

function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  async function handleSignOut() {
    await signOut(auth);
  }

  if (!authReady) {
    return <div style={{ minHeight: '100vh', background: '#07111b' }} />;
  }

  if (!user) {
    return <Login />;
  }

  return (
    <BrowserRouter>
      <style>{`
        .sovereign-shell {
          position: relative;
          min-height: 100vh;
        }

        .sovereign-nav {
          position: fixed;
          top: 0.75rem;
          left: 0.75rem;
          right: 0.75rem;
          z-index: 70;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 0.75rem;
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 12px;
          background: rgba(7, 17, 27, 0.74);
          backdrop-filter: blur(8px);
          padding: 0.45rem;
        }

        .nav-group {
          display: flex;
          gap: 0.4rem;
          flex-wrap: wrap;
        }

        .nav-link {
          border: 1px solid rgba(255, 255, 255, 0.16);
          border-radius: 9px;
          background: rgba(255, 255, 255, 0.04);
          color: #dce9fa;
          text-decoration: none;
          padding: 0.45rem 0.68rem;
          font-size: 0.76rem;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          font-weight: 700;
        }

        .nav-link.active {
          border-color: rgba(34, 197, 94, 0.65);
          background: rgba(34, 197, 94, 0.2);
          color: #f3fff8;
        }

        .signout-btn {
          border: 1px solid rgba(255, 255, 255, 0.2);
          background: rgba(9, 20, 33, 0.72);
          color: #dce9fa;
          border-radius: 8px;
          padding: 0.42rem 0.62rem;
          font-size: 0.75rem;
          letter-spacing: 0.03em;
          cursor: pointer;
        }

        .route-stage {
          padding-top: 3.9rem;
        }

        @media (max-width: 640px) {
          .sovereign-nav {
            align-items: stretch;
            flex-direction: column;
          }

          .nav-group {
            width: 100%;
          }

          .nav-link {
            flex: 1;
            text-align: center;
          }

          .signout-btn {
            width: 100%;
          }

          .route-stage {
            padding-top: 10.2rem;
          }
        }
      `}</style>

      <div className="sovereign-shell">
        <header className="sovereign-nav">
          <nav className="nav-group" aria-label="Command views">
            <NavLink to="/triage" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`.trim()}>
              Triage (Pending)
            </NavLink>
            <NavLink to="/archive" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`.trim()}>
              The Archive (Resolved)
            </NavLink>
            <NavLink to="/bazaar" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`.trim()}>
              Bazaar
            </NavLink>
            <NavLink to="/memory" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`.trim()}>
              Memory CRM
            </NavLink>
            <NavLink to="/knowledge" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`.trim()}>
              Knowledge
            </NavLink>
          </nav>

          <button onClick={handleSignOut} type="button" className="signout-btn">
            Sign Out
          </button>
        </header>

        <div className="route-stage">
          <Routes>
            <Route path="/triage" element={<Dashboard />} />
            <Route path="/archive" element={<Archive />} />
            <Route path="/bazaar" element={<Bazaar />} />
            <Route path="/memory" element={<Memory />} />
            <Route path="/knowledge" element={<Knowledge />} />
            <Route path="*" element={<Navigate to="/triage" replace />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;