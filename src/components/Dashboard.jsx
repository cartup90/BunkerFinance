import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabaseClient';
import { calculateEventDebts } from '../utils/debtCalculator';
import CreateEventModal from './CreateEventModal';
import { 
  Plus, Calendar, Sparkles, 
  RefreshCw, Wallet, ShieldAlert, Flame
} from 'lucide-react';

// Fotos reales del grupo para el hero banner rotativo
const HERO_PHOTOS = [
  '/IMG_20260516_044627.jpg',
  '/20191011_023211.jpg',
  '/20191126_014955.jpg',
  '/MAIN.jpg',
  '/IMG-20190422-WA0015.jpg',
  '/IMG-20200122-WA0011.jpg',
];

export default function Dashboard({ currentUser, onSelectEvent }) {
  const [events, setEvents] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [globalBalance, setGlobalBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPrev, setHeroPrev] = useState(null);
  const [heroFading, setHeroFading] = useState(false);
  const heroTimerRef = useRef(null);

  // Rotate hero photos every 5s with crossfade
  useEffect(() => {
    heroTimerRef.current = setInterval(() => {
      setHeroPrev(heroIdx);
      setHeroFading(true);
      setTimeout(() => {
        setHeroIdx(prev => (prev + 1) % HERO_PHOTOS.length);
        setHeroFading(false);
        setHeroPrev(null);
      }, 600);
    }, 5000);
    return () => clearInterval(heroTimerRef.current);
  }, [heroIdx]);

  useEffect(() => {
    fetchDashboardData();
  }, [currentUser]);

  const fetchDashboardData = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      // 1. Fetch all events where the user is a participant or just all events (since it's a shared app)
      const { data: eventsData, error: eventsErr } = await supabase
        .from('bunker_eventos')
        .select('*')
        .order('fecha', { ascending: false });
      
      if (eventsErr) throw eventsErr;

      // 2. Fetch all participants for all events to display avatars
      const { data: allParts, error: partsErr } = await supabase
        .from('bunker_participantes')
        .select('evento_id, usuario_id, bunker_usuarios(*)');
      if (partsErr) throw partsErr;

      // 3. Fetch all expenses for all events to compute total spent and status
      const { data: allExpenses, error: expensesErr } = await supabase
        .from('bunker_gastos')
        .select('*');
      if (expensesErr) throw expensesErr;

      // 4. Fetch all manual payments to calculate actual pending balances
      const { data: allManualPayments, error: manualErr } = await supabase
        .from('bunker_saldos_manuales')
        .select('*');
      if (manualErr) throw manualErr;

      // 5. Fetch all users
      const { data: usersData, error: usersErr } = await supabase
        .from('bunker_usuarios')
        .select('*');
      if (usersErr) throw usersErr;
      setAllUsers(usersData || []);

      // Mapped events with their details
      let userNetGlobal = 0;
      const mappedEvents = (eventsData || []).map(event => {
        // Find participants for this event
        const eventParticipants = allParts
          .filter(p => p.evento_id === event.id)
          .map(p => p.bunker_usuarios);
        
        // Find expenses for this event
        const eventExpenses = allExpenses.filter(e => e.evento_id === event.id);

        // Find manual payments for this event
        const eventManualPayments = allManualPayments.filter(m => m.evento_id === event.id);

        // Calculate debts for this event
        const { balances, transactions } = calculateEventDebts(
          eventParticipants,
          eventExpenses,
          eventManualPayments
        );

        // Calculate current user's balance in this event
        const userBalance = balances[currentUser.id]?.netBalance || 0;
        userNetGlobal += userBalance;

        // Is it fully settled? (No remaining transactions)
        const isSaldado = transactions.length === 0;

        return {
          ...event,
          participants: eventParticipants,
          expenses: eventExpenses,
          totalSpent: eventExpenses.reduce((sum, e) => sum + e.monto, 0),
          isSaldado,
          userBalance
        };
      });

      setEvents(mappedEvents);
      setGlobalBalance(userNetGlobal);

    } catch (err) {
      console.error('Error fetching dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSuccess = (newEventId) => {
    fetchDashboardData();
    onSelectEvent(newEventId);
  };

  if (loading) {
    return (
      <div className="main-content flex-center" style={{ minHeight: '60vh' }}>
        <RefreshCw className="animate-spin" style={{ width: '32px', height: '32px', color: 'var(--primary)' }} />
      </div>
    );
  }

  return (
    <div className="main-content">

      {/* ── Cinematic Hero Banner with rotating group photos ── */}
      <div style={{
        position: 'relative',
        borderRadius: '22px',
        overflow: 'hidden',
        height: '190px',
        marginBottom: '16px',
        boxShadow: '0 8px 30px rgba(0,0,0,0.7)'
      }}>
        {/* Previous photo fading out */}
        {heroPrev !== null && (
          <img
            key={`prev-${heroPrev}`}
            src={HERO_PHOTOS[heroPrev]}
            alt=""
            style={{
              position: 'absolute', inset: 0, width: '100%', height: '100%',
              objectFit: 'cover',
              filter: 'brightness(0.4) saturate(1.3)',
              transition: 'opacity 0.6s ease',
              opacity: heroFading ? 0 : 1,
              zIndex: 1
            }}
          />
        )}
        {/* Current photo */}
        <img
          key={`hero-${heroIdx}`}
          src={HERO_PHOTOS[heroIdx]}
          alt="Búnker"
          style={{
            position: 'absolute', inset: 0, width: '100%', height: '100%',
            objectFit: 'cover',
            filter: 'brightness(0.38) saturate(1.3)',
            transition: 'opacity 0.6s ease',
            opacity: 1,
            zIndex: 0
          }}
        />
        {/* Gradient overlay */}
        <div style={{
          position: 'absolute', inset: 0, zIndex: 2,
          background: 'linear-gradient(135deg, rgba(0,0,0,0.75) 0%, rgba(249,115,22,0.08) 50%, rgba(0,0,0,0.55) 100%)'
        }} />

        {/* Dot indicator for current slide */}
        <div style={{
          position: 'absolute', bottom: '10px', left: '50%', transform: 'translateX(-50%)',
          display: 'flex', gap: '5px', zIndex: 3
        }}>
          {HERO_PHOTOS.map((_, i) => (
            <div key={i} style={{
              width: i === heroIdx ? '16px' : '5px',
              height: '5px',
              borderRadius: '10px',
              background: i === heroIdx ? 'var(--primary)' : 'rgba(255,255,255,0.3)',
              transition: 'all 0.4s ease',
              cursor: 'pointer'
            }} onClick={() => setHeroIdx(i)} />
          ))}
        </div>

        {/* Content overlay */}
        <div style={{
          position: 'absolute', inset: 0, zIndex: 3,
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between'
        }}>
          {/* Top row: logo + avatar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{
                background: 'linear-gradient(135deg, #f97316 0%, #ef4444 100%)',
                width: '32px', height: '32px', borderRadius: '9px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 0 12px rgba(249,115,22,0.5)'
              }}>
                <Flame style={{ width: '16px', height: '16px', color: '#fff' }} />
              </div>
              <span style={{
                fontSize: '17px', fontWeight: 900, letterSpacing: '-0.5px',
                background: 'linear-gradient(to right, #fff, #ffd700, #ff7043)',
                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
              }}>BÚNKER</span>
            </div>
            <div className="avatar" style={{ width: '38px', height: '38px', fontSize: '14px', border: '2px solid rgba(249,115,22,0.6)' }}>
              {currentUser.nombre.slice(0, 2)}
            </div>
          </div>

          {/* Bottom: Welcome text */}
          <div>
            <h1 style={{
              fontSize: '22px', margin: '0 0 2px', textAlign: 'left',
              letterSpacing: '-0.5px', textShadow: '0 2px 10px rgba(0,0,0,0.7)',
              fontWeight: 800
            }}>
              Hola, {currentUser.nombre} 👋
            </h1>
            {currentUser.alias && (
              <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.65)' }}>
                💳 <a href={`https://mp.me/${currentUser.alias}`} target="_blank" rel="noreferrer"
                  style={{ color: '#34d399', textDecoration: 'none', fontWeight: 600 }}>
                  mp.me/{currentUser.alias}
                </a>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Global Net Balance Card */}
      <div className="glass-card" style={{ 
        position: 'relative',
        background: 'linear-gradient(135deg, rgba(20, 184, 166, 0.08) 0%, rgba(168, 85, 247, 0.08) 100%)',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        padding: '24px 20px',
        overflow: 'hidden'
      }}>
        {/* Glow decoration */}
        <div style={{
          position: 'absolute',
          bottom: '-20px',
          right: '-20px',
          width: '80px',
          height: '80px',
          background: 'var(--primary-glow)',
          borderRadius: '50%',
          filter: 'blur(20px)',
          zIndex: 0
        }} />

        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
            <Wallet style={{ width: '16px', height: '16px', color: 'var(--secondary)' }} />
            <span>BALANCE NETO GLOBAL</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
            <span style={{ 
              fontSize: '36px', 
              fontWeight: 800, 
              color: globalBalance > 0 ? 'var(--success)' : globalBalance < 0 ? '#f87171' : '#fff'
            }}>
              {globalBalance > 0 ? `+ $${globalBalance.toLocaleString('es-AR')}` : globalBalance < 0 ? `- $${Math.abs(globalBalance).toLocaleString('es-AR')}` : '$0'}
            </span>
          </div>

          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '8px' }}>
            {globalBalance > 0 
              ? 'Tus amigos te deben dinero. ¡Compartiles tu alias para cobrar!' 
              : globalBalance < 0 
                ? 'Tenés deudas pendientes en algunas juntadas. Pagá haciendo un toque.' 
                : 'Estás completamente al día con el grupo. ¡Excelente! 😎'
            }
          </p>
        </div>
      </div>

      {/* Security / Trust Warning banner */}
      <div className="glass-card" style={{
        background: 'rgba(245, 158, 11, 0.08)',
        borderColor: 'rgba(245, 158, 11, 0.25)',
        padding: '12px 14px',
        borderRadius: '14px',
        textAlign: 'left',
        marginBottom: '20px',
        display: 'flex',
        gap: '10px',
        alignItems: 'flex-start'
      }}>
        <ShieldAlert style={{ width: '20px', height: '20px', color: '#fbbf24', flexShrink: 0, marginTop: '2px' }} />
        <div>
          <h4 style={{ fontSize: '12px', fontWeight: 700, color: '#fbbf24', marginBottom: '2px' }}>SISTEMA BASADO EN CONFIANZA</h4>
          <p style={{ fontSize: '11px', color: '#fbbf24', opacity: 0.9, lineHeight: '1.4' }}>
            Este sistema se basa en la confianza mutua entre amigos. Las medidas de seguridad son vulnerables (cualquiera puede acceder con tu nombre, registrar gastos o marcar deudas como saldadas).
          </p>
        </div>
      </div>

      {/* Events section */}
      <div className="section-title">
        <h2>Juntadas y Asados</h2>
        <button 
          className="badge badge-primary" 
          style={{ cursor: 'pointer', border: 'none' }}
          onClick={() => setCreateModalOpen(true)}
        >
          <Plus style={{ width: '12px', height: '12px', marginRight: '4px' }} /> Nueva Juntada
        </button>
      </div>

      {events.length === 0 ? (
        <div className="glass-card text-center" style={{ padding: '40px 20px', color: 'var(--text-secondary)' }}>
          <Sparkles style={{ width: '40px', height: '40px', color: 'var(--primary)', marginBottom: '12px' }} />
          <p style={{ marginBottom: '16px' }}>No hay juntadas creadas. ¡Creá la primera para empezar a compartir gastos!</p>
          <button className="btn btn-primary" style={{ width: 'auto' }} onClick={() => setCreateModalOpen(true)}>
            Crear Primer Evento
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {events.map(event => (
            <div 
              key={event.id} 
              style={{ 
                cursor: 'pointer', 
                borderRadius: '20px',
                overflow: 'hidden',
                position: 'relative',
                border: event.isSaldado 
                  ? '1px solid rgba(16, 185, 129, 0.35)' 
                  : '1px solid rgba(245, 158, 11, 0.35)',
                minHeight: event.foto ? '200px' : 'auto',
                background: event.foto 
                  ? 'var(--card-bg)' 
                  : (event.isSaldado ? 'rgba(16, 185, 129, 0.02)' : 'rgba(245, 158, 11, 0.02)')
              }}
              onClick={() => onSelectEvent(event.id)}
            >
              {/* Event photo background */}
              {event.foto && (
                <>
                  <img
                    src={event.foto}
                    alt={event.nombre}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                      filter: 'brightness(0.45) saturate(1.2)',
                      zIndex: 0
                    }}
                  />
                  {/* Gradient overlay for text readability */}
                  <div style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(to top, rgba(14,14,16,0.98) 0%, rgba(14,14,16,0.6) 50%, rgba(14,14,16,0.1) 100%)',
                    zIndex: 1
                  }} />
                </>
              )}

              {/* Content */}
              <div style={{ 
                position: 'relative', 
                zIndex: 2, 
                padding: event.foto ? '16px 16px 14px' : '16px',
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                justifyContent: event.foto ? 'flex-end' : 'flex-start'
              }}>
                {/* If photo: show date + badge at top-right overlay */}
                {event.foto && (
                  <div style={{ 
                    position: 'absolute', 
                    top: '12px', 
                    right: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-end',
                    gap: '6px'
                  }}>
                    <span className={`badge ${event.isSaldado ? 'badge-success' : 'badge-warning'}`}>
                      {event.isSaldado ? 'Saldado ✓' : '⚠ Pendiente'}
                    </span>
                    <span style={{ 
                      fontSize: '11px', 
                      color: 'rgba(255,255,255,0.7)',
                      background: 'rgba(0,0,0,0.4)',
                      backdropFilter: 'blur(4px)',
                      padding: '2px 8px',
                      borderRadius: '20px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}>
                      <Calendar style={{ width: '10px', height: '10px' }} />
                      {new Date(event.fecha + 'T00:00:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}
                    </span>
                  </div>
                )}

                {!event.foto && (
                  <div className="flex-row" style={{ marginBottom: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '12px' }}>
                      <Calendar style={{ width: '13px', height: '13px' }} />
                      <span>{new Date(event.fecha + 'T00:00:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}</span>
                    </div>
                    <span className={`badge ${event.isSaldado ? 'badge-success' : 'badge-warning'}`}>
                      {event.isSaldado ? 'Saldado' : 'Deudas Pendientes'}
                    </span>
                  </div>
                )}

                <h3 style={{ 
                  fontSize: event.foto ? '20px' : '17px', 
                  color: '#fff', 
                  marginBottom: '10px', 
                  textAlign: 'left',
                  textShadow: event.foto ? '0 2px 8px rgba(0,0,0,0.5)' : 'none',
                  fontWeight: 700,
                  letterSpacing: '-0.3px'
                }}>
                  {event.nombre}
                </h3>

                <div className="flex-row" style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '10px' }}>
                  <div>
                    <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.55)', display: 'block' }}>Gasto del grupo</span>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: '#fff' }}>
                      ${event.totalSpent.toLocaleString('es-AR')}
                    </span>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.55)', display: 'block' }}>Tu balance</span>
                    <span style={{ 
                      fontSize: '15px', 
                      fontWeight: 700, 
                      color: event.userBalance > 0 ? 'var(--success)' : event.userBalance < 0 ? '#f87171' : 'rgba(255,255,255,0.5)'
                    }}>
                      {event.userBalance > 0 ? `+ $${event.userBalance.toLocaleString('es-AR')}` : event.userBalance < 0 ? `- $${Math.abs(event.userBalance).toLocaleString('es-AR')}` : '$0'}
                    </span>
                  </div>
                </div>
                
                {/* Avatars preview */}
                <div style={{ display: 'flex', gap: '4px', marginTop: '10px' }}>
                  {event.participants.slice(0, 5).map(p => (
                    <div 
                      key={p.id} 
                      className="avatar" 
                      style={{ width: '22px', height: '22px', fontSize: '8px', border: 'none' }}
                      title={p.nombre}
                    >
                      {p.nombre.slice(0, 2)}
                    </div>
                  ))}
                  {event.participants.length > 5 && (
                    <div className="avatar" style={{ width: '22px', height: '22px', fontSize: '8px', border: 'none', background: 'rgba(255,255,255,0.05)' }}>
                      +{event.participants.length - 5}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Floating Action Button to create event */}
      <button 
        className="fab" 
        onClick={() => setCreateModalOpen(true)}
        aria-label="Nuevo evento"
        title="Nuevo evento"
      >
        <Plus style={{ width: '28px', height: '28px' }} />
      </button>

      {/* Create Event Modal */}
      <CreateEventModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreateSuccess={handleCreateSuccess}
        currentUser={currentUser}
      />
    </div>
  );
}
