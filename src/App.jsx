import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import EventDetail from './components/EventDetail';
import Profile from './components/Profile';
import { Home, User, Flame } from 'lucide-react';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' or 'profile'
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [appLoading, setAppLoading] = useState(true);

  // Load user from localStorage on mount
  useEffect(() => {
    const savedUser = localStorage.getItem('bunker_user');
    if (savedUser) {
      try {
        setCurrentUser(JSON.parse(savedUser));
      } catch (err) {
        console.error('Error parsing saved user:', err);
        localStorage.removeItem('bunker_user');
      }
    }
    setAppLoading(false);
  }, []);

  const handleLogin = (user) => {
    setCurrentUser(user);
    localStorage.setItem('bunker_user', JSON.stringify(user));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setSelectedEventId(null);
    setActiveTab('dashboard');
    localStorage.removeItem('bunker_user');
  };

  const handleSelectEvent = (eventId) => {
    setSelectedEventId(eventId);
  };

  const handleBackToDashboard = () => {
    setSelectedEventId(null);
  };

  if (appLoading) {
    return (
      <div className="main-content flex-center" style={{ minHeight: '100vh' }}>
        <div className="logo-icon animate-pulse" style={{ width: '48px', height: '48px' }}>
          <Flame style={{ width: '28px', height: '28px', color: '#fff' }} />
        </div>
      </div>
    );
  }

  // Not logged in: show Login screen
  if (!currentUser) {
    return (
      <>
        {/* Simple Static Header */}
        <header className="app-header">
          <div className="logo-container">
            <div className="logo-icon">
              <Flame style={{ width: '20px', height: '20px' }} />
            </div>
            <span className="logo-text">BÚNKER</span>
          </div>
        </header>
        <Login onLogin={handleLogin} />
      </>
    );
  }

  // Logged in layout
  return (
    <>
      {/* Header */}
      <header className="app-header">
        <div className="logo-container" style={{ cursor: 'pointer' }} onClick={() => { setSelectedEventId(null); setActiveTab('dashboard'); }}>
          <div className="logo-icon">
            <Flame style={{ width: '20px', height: '20px' }} />
          </div>
          <span className="logo-text">BÚNKER</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
            {currentUser.nombre}
          </span>
          <div className="avatar" style={{ width: '28px', height: '28px', fontSize: '10px', border: '1px solid rgba(255,255,255,0.2)' }}>
            {currentUser.nombre.slice(0, 2)}
          </div>
        </div>
      </header>

      {/* Main Screen Router */}
      {selectedEventId ? (
        <EventDetail 
          eventId={selectedEventId} 
          onBack={handleBackToDashboard}
          currentUser={currentUser}
        />
      ) : activeTab === 'dashboard' ? (
        <Dashboard 
          currentUser={currentUser} 
          onSelectEvent={handleSelectEvent}
        />
      ) : (
        <Profile 
          currentUser={currentUser} 
          onLogout={handleLogout}
        />
      )}

      {/* Bottom Nav Bar (visible when logged in and not looking at event detail,
          or we can keep it always to let them switch tabs easily) */}
      {!selectedEventId && (
        <nav className="bottom-nav">
          <button 
            className={`nav-tab ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => { setSelectedEventId(null); setActiveTab('dashboard'); }}
            aria-label="Ir a Inicio"
          >
            <Home />
            <span>Inicio</span>
          </button>
          <button 
            className={`nav-tab ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => { setSelectedEventId(null); setActiveTab('profile'); }}
            aria-label="Ir a Mi Perfil"
          >
            <User />
            <span>Mi Perfil</span>
          </button>
        </nav>
      )}
    </>
  );
}
