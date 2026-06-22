import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { User, Tag, ArrowRight, ShieldAlert, Phone, Flame } from 'lucide-react';

const BUNKER_ACTIVITIES = [
  { emoji: '🍖', label: 'Asado' },
  { emoji: '🔥', label: 'Fuego' },
  { emoji: '🃏', label: 'Truco' },
  { emoji: '🍺', label: 'Fernet' },
  { emoji: '🎲', label: 'Poker' },
  { emoji: '🐉', label: 'Munchkin' },
  { emoji: '🎰', label: 'Apuestas' },
  { emoji: '🥦', label: 'Clima' }
];

export default function Login({ onLogin }) {
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Guest creation state
  const [showAddGuest, setShowAddGuest] = useState(false);
  const [guestNombre, setGuestNombre] = useState('');
  const [guestTelefono, setGuestTelefono] = useState('');
  const [guestAlias, setGuestAlias] = useState('');
  const [guestLoading, setGuestLoading] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const { data, error: fetchError } = await supabase
        .from('bunker_usuarios')
        .select('*')
        .order('nombre', { ascending: true });

      if (fetchError) throw fetchError;
      setUsers(data || []);
      
      // Auto-select first user if available
      if (data && data.length > 0) {
        setSelectedUserId(data[0].id);
      }
    } catch (err) {
      console.error(err);
      setError('Error al cargar la lista de amigos. Intentá de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectUser = (e) => {
    e.preventDefault();
    if (!selectedUserId) return;
    const user = users.find(u => u.id === selectedUserId);
    if (user) {
      onLogin(user);
    }
  };

  const handleAddGuest = async (e) => {
    e.preventDefault();
    if (!guestNombre.trim()) return;

    setGuestLoading(true);
    setError('');

    // Clean phone: keep only numbers and leading +
    const cleanPhone = guestTelefono.trim().replace(/[^0-9+]/g, '');
    const cleanAlias = guestAlias.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '') || null;

    try {
      const { data, error: insertError } = await supabase
        .from('bunker_usuarios')
        .insert([{ 
          nombre: guestNombre.trim(), 
          alias: cleanAlias, 
          telefono: cleanPhone || null 
        }])
        .select()
        .single();

      if (insertError) {
        if (insertError.code === '23505') {
          throw new Error('El alias ingresado ya existe en la base de datos.');
        }
        throw insertError;
      }

      if (data) {
        setUsers(prev => [...prev, data].sort((a, b) => a.nombre.localeCompare(b.nombre)));
        setSelectedUserId(data.id);
        
        setGuestNombre('');
        setGuestTelefono('');
        setGuestAlias('');
        setShowAddGuest(false);
        
        onLogin(data);
      }
    } catch (err) {
      console.error(err);
      setError(err.message || 'Error al agregar invitado. Intentá de nuevo.');
    } finally {
      setGuestLoading(false);
    }
  };

  return (
    <div className="main-content flex-center" style={{ minHeight: 'calc(100vh - 100px)', padding: '16px' }}>
      <div className="glass-card w-full text-center mb-md" style={{ width: '100%', maxWidth: '400px', padding: '0 0 20px', overflow: 'hidden' }}>
        
        {/* Hero: foto MAIN a full width con overlay */}
        <div style={{
          position: 'relative',
          height: '220px',
          overflow: 'hidden'
        }}>
          <img
            src="/MAIN.jpg"
            alt="El Búnker"
            style={{
              width: '100%', height: '100%',
              objectFit: 'cover',
              objectPosition: 'center 35%',
              filter: 'brightness(0.35) saturate(1.4)'
            }}
          />
          {/* Gradient */}
          <div style={{
            position: 'absolute', inset: 0,
            background: 'linear-gradient(to top, #110d0a 0%, rgba(17,13,10,0.3) 50%, rgba(17,13,10,0.7) 100%)'
          }} />
          {/* Logo + title centered */}
          <div style={{
            position: 'absolute', inset: 0,
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: '10px'
          }}>
            <div className="logo-icon animate-pulse" style={{ width: '54px', height: '54px', borderRadius: '16px' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width: '28px', height: '28px', color: '#fff' }}>
                <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"/>
              </svg>
            </div>
            <h1 style={{
              fontSize: '38px', margin: 0, fontWeight: 900,
              letterSpacing: '-1px',
              background: 'linear-gradient(to right, #fff 0%, #ffd700 50%, #ff5722 100%)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
              textShadow: 'none'
            }}>
              BÚNKER
            </h1>
            <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '12px', margin: 0 }}>
              Asados · Truco · Fernet · Cuentas
            </p>
          </div>
        </div>

        {/* Strip of group photos */}
        <div style={{
          display: 'flex', gap: '3px', height: '56px',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          marginBottom: '18px'
        }}>
          {[
            '/IMG_20260516_044627.jpg',
            '/20191011_023211.jpg',
            '/20191126_014955.jpg',
            '/IMG-20190422-WA0015.jpg',
            '/IMG-20200823-WA0004.jpg',
          ].map((src, i) => (
            <div key={i} style={{ flex: 1, overflow: 'hidden' }}>
              <img src={src} alt="" style={{
                width: '100%', height: '100%', objectFit: 'cover',
                filter: 'brightness(0.5) saturate(1.2)',
                display: 'block'
              }} />
            </div>
          ))}
        </div>

        <div style={{ padding: '0 20px' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13px', margin: '8px 0 20px' }}>
            Dividí los gastos de asados, truco y compras grupales 🔥
          </p>

          {/* Trust Warning banner */}
          <div className="glass-card" style={{
            background: 'rgba(245, 158, 11, 0.06)',
            borderColor: 'rgba(245, 158, 11, 0.2)',
            padding: '12px',
            borderRadius: '14px',
            textAlign: 'left',
            marginBottom: '16px',
            display: 'flex',
            gap: '8px',
            alignItems: 'flex-start'
          }}>
            <ShieldAlert style={{ width: '18px', height: '18px', color: '#fbbf24', flexShrink: 0, marginTop: '2px' }} />
            <div>
              <h4 style={{ fontSize: '11px', fontWeight: 800, color: '#fbbf24', marginBottom: '2px' }}>AVISO DE CONFIANZA</h4>
              <p style={{ fontSize: '10px', color: '#fbbf24', opacity: 0.85, lineHeight: '1.4' }}>
                Este sistema se basa en la confianza mutua entre amigos. Cualquiera puede ingresar con tu nombre, cargar gastos o marcar deudas como saldadas.
              </p>
            </div>
          </div>

          {/* Motive activities grid */}
          <div className="activities-grid" style={{ marginBottom: '20px' }}>
            {BUNKER_ACTIVITIES.map((act, i) => (
              <div key={i} className="activity-badge">
                <span>{act.emoji}</span>
                <label>{act.label}</label>
              </div>
            ))}
          </div>

          {error && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#f87171',
              padding: '10px 12px',
              borderRadius: '12px',
              fontSize: '12px',
              marginBottom: '16px',
              textAlign: 'left'
            }}>
              {error}
            </div>
          )}

          {!showAddGuest ? (
            <form onSubmit={handleSelectUser}>
              <div className="form-group">
                <label className="form-label">Seleccioná tu nombre</label>
                <select
                  className="input-field"
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  disabled={loading}
                  style={{ appearance: 'none', backgroundPosition: 'right 14px center', backgroundRepeat: 'no-repeat' }}
                  required
                >
                  {loading && <option>Cargando amigos...</option>}
                  {users.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.nombre} {u.telefono ? `(${u.telefono.replace('549', '0')})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '20px' }}>
                <button type="submit" className="btn btn-primary" disabled={loading || !selectedUserId}>
                  Ingresar <ArrowRight style={{ width: '16px', height: '16px' }} />
                </button>
                
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowAddGuest(true)}
                  disabled={loading}
                >
                  Agregar Amigo Invitado
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleAddGuest}>
              <h3 style={{ fontSize: '14px', color: '#fff', marginBottom: '14px', textAlign: 'left' }}>Agregar amigo invitado</h3>
              
              <div className="form-group">
                <label className="form-label">Nombre del Amigo</label>
                <div style={{ position: 'relative' }}>
                  <User style={{
                    position: 'absolute',
                    left: '14px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: '18px',
                    height: '18px',
                    color: 'var(--text-muted)'
                  }} />
                  <input
                    type="text"
                    placeholder="ej: Lucho"
                    className="input-field"
                    style={{ paddingLeft: '44px' }}
                    value={guestNombre}
                    onChange={(e) => setGuestNombre(e.target.value)}
                    disabled={guestLoading}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Celular</label>
                <div style={{ position: 'relative' }}>
                  <Phone style={{
                    position: 'absolute',
                    left: '14px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: '18px',
                    height: '18px',
                    color: 'var(--text-muted)'
                  }} />
                  <input
                    type="text"
                    placeholder="ej: +54 9 3584 01-5789"
                    className="input-field"
                    style={{ paddingLeft: '44px' }}
                    value={guestTelefono}
                    onChange={(e) => setGuestTelefono(e.target.value)}
                    disabled={guestLoading}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Alias Mercado Pago (Opcional)</label>
                <div style={{ position: 'relative' }}>
                  <Tag style={{
                    position: 'absolute',
                    left: '14px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: '18px',
                    height: '18px',
                    color: 'var(--text-muted)'
                  }} />
                  <input
                    type="text"
                    placeholder="ej: lucho.mp"
                    className="input-field"
                    style={{ paddingLeft: '44px' }}
                    value={guestAlias}
                    onChange={(e) => setGuestAlias(e.target.value)}
                    disabled={guestLoading}
                  />
                </div>
              </div>

              <div className="grid-2" style={{ marginTop: '20px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowAddGuest(false);
                    setError('');
                  }}
                  disabled={guestLoading}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={guestLoading || !guestNombre.trim()}>
                  {guestLoading ? 'Creando...' : 'Agregar'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
