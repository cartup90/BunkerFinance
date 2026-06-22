import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { X, DollarSign, Tag, Check, Users } from 'lucide-react';

const COMMON_EXPENSE_SUGGESTIONS = [
  'Asado 🍖',
  'Fernet 🥃',
  'Bebidas 🥤',
  'Carbón 🪵',
  'Pan y Ensaladas 🥖',
  'Helado 🍦',
  'Hielo ❄️',
  'Picada 🧀'
];

export default function AddExpenseModal({ isOpen, onClose, eventId, participants, onExpenseAdded, currentUser }) {
  const [descripcion, setDescripcion] = useState('');
  const [monto, setMonto] = useState('');
  const [pagadorId, setPagadorId] = useState('');
  const [selectedConsumerIds, setSelectedConsumerIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setDescripcion('');
      setMonto('');
      // Default pagador is current user if participating
      if (currentUser && participants.some(p => p.id === currentUser.id)) {
        setPagadorId(currentUser.id);
      } else if (participants.length > 0) {
        setPagadorId(participants[0].id);
      }
      // By default, everyone participating in the event shares the expense
      setSelectedConsumerIds(participants.map(p => p.id));
      setError('');
    }
  }, [isOpen, participants, currentUser]);

  const toggleConsumer = (userId) => {
    if (selectedConsumerIds.includes(userId)) {
      setSelectedConsumerIds(selectedConsumerIds.filter(id => id !== userId));
    } else {
      setSelectedConsumerIds([...selectedConsumerIds, userId]);
    }
  };

  const handleSelectAllConsumers = () => {
    setSelectedConsumerIds(participants.map(p => p.id));
  };

  const handleSelectNoneConsumers = () => {
    setSelectedConsumerIds([]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const parsedMonto = parseInt(monto, 10);

    if (!descripcion.trim() || isNaN(parsedMonto) || parsedMonto <= 0 || !pagadorId) {
      setError('Por favor completá una descripción válida, un monto mayor a 0 y seleccioná quién pagó.');
      return;
    }

    if (selectedConsumerIds.length === 0) {
      setError('Por favor selecciona al menos 1 amigo que consuma o participe de este gasto.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // 1. Insert expense
      const { data: expenseData, error: insertErr } = await supabase
        .from('bunker_gastos')
        .insert([{
          evento_id: eventId,
          descripcion: descripcion.trim(),
          monto: parsedMonto,
          pagador_id: pagadorId
        }])
        .select()
        .single();

      if (insertErr) throw insertErr;

      // 2. Insert expense consumers relations
      const consumerRows = selectedConsumerIds.map(uid => ({
        gasto_id: expenseData.id,
        usuario_id: uid
      }));

      const { error: consErr } = await supabase
        .from('bunker_gasto_participantes')
        .insert(consumerRows);

      if (consErr) throw consErr;

      onExpenseAdded();
      onClose();
    } catch (err) {
      console.error(err);
      setError('Error al registrar el gasto. Intentá de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestionClick = (sug) => {
    setDescripcion(sug);
    
    // Premium helper: Auto filter consumers based on suggestion tags!
    // E.g. if meat suggestion is clicked, we could help, but manual toggle is better.
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Cargar Gasto</h3>
          <button className="modal-close-btn" onClick={onClose} aria-label="Cerrar modal">
            <X style={{ width: '18px', height: '18px' }} />
          </button>
        </div>

        <div className="modal-body">
          {error && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#f87171',
              padding: '10px 14px',
              borderRadius: '12px',
              fontSize: '13px',
              marginBottom: '16px'
            }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {/* Quick description suggestions */}
            <div style={{ marginBottom: '16px' }}>
              <label className="form-label" style={{ marginBottom: '8px', display: 'block' }}>Sugerencias rápidas</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {COMMON_EXPENSE_SUGGESTIONS.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    className="badge"
                    style={{
                      cursor: 'pointer',
                      background: descripcion === sug ? 'rgba(168, 85, 247, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                      color: descripcion === sug ? '#c084fc' : 'var(--text-primary)',
                      border: descripcion === sug ? '1px solid var(--primary)' : '1px solid rgba(255, 255, 255, 0.08)',
                      padding: '6px 12px',
                      fontSize: '12px'
                    }}
                    onClick={() => handleSuggestionClick(sug)}
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>

            {/* Description input */}
            <div className="form-group">
              <label className="form-label">Detalle del Gasto</label>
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
                  placeholder="ej: Carne de asado"
                  className="input-field"
                  style={{ paddingLeft: '44px' }}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  disabled={loading}
                  required
                />
              </div>
            </div>

            {/* Amount input */}
            <div className="form-group">
              <label className="form-label">Monto (en Pesos ARS)</label>
              <div style={{ position: 'relative' }}>
                <DollarSign style={{
                  position: 'absolute',
                  left: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: '18px',
                  height: '18px',
                  color: 'var(--text-muted)'
                }} />
                <input
                  type="number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="ej: 50000"
                  className="input-field"
                  style={{ paddingLeft: '44px' }}
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  disabled={loading}
                  required
                />
              </div>
            </div>

            {/* Pagador chips selector */}
            <div className="form-group" style={{ marginBottom: '16px' }}>
              <label className="form-label">¿Quién pagó?</label>
              <div className="participants-select-grid">
                {participants.map((p) => {
                  const isSelected = pagadorId === p.id;
                  const isSelf = currentUser && p.id === currentUser.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`chip-select ${isSelected ? 'selected' : ''}`}
                      onClick={() => setPagadorId(p.id)}
                      style={{
                        padding: '8px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '12px'
                      }}
                    >
                      <div className="avatar" style={{ width: '18px', height: '18px', fontSize: '8px', border: 'none' }}>
                        {p.nombre.slice(0, 2)}
                      </div>
                      {p.nombre} {isSelf && <span style={{ opacity: 0.6, fontSize: '9px' }}>(Vos)</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Consumers selector (Vegetarians filter) */}
            <div className="form-group" style={{ marginBottom: '24px' }}>
              <div className="flex-row" style={{ width: '100%' }}>
                <label className="form-label" style={{ margin: 0 }}>¿Quiénes consumen / participan en este gasto?</label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button type="button" className="badge" style={{ cursor: 'pointer', border: 'none', background: 'rgba(255,255,255,0.05)' }} onClick={handleSelectAllConsumers}>
                    Todos
                  </button>
                  <button type="button" className="badge" style={{ cursor: 'pointer', border: 'none', background: 'rgba(255,255,255,0.05)' }} onClick={handleSelectNoneConsumers}>
                    Ninguno
                  </button>
                </div>
              </div>
              <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: '2px 0 6px' }}>
                Desmarcar a los amigos que no deben pagar este gasto (ej. los vegetarianos de la carne).
              </p>
              <div className="participants-select-grid">
                {participants.map((p) => {
                  const isSelected = selectedConsumerIds.includes(p.id);
                  const isSelf = currentUser && p.id === currentUser.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`chip-select ${isSelected ? 'selected' : ''}`}
                      onClick={() => toggleConsumer(p.id)}
                      style={{
                        padding: '8px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '12px'
                      }}
                    >
                      {isSelected ? (
                        <Check style={{ width: '13px', height: '13px', color: 'var(--secondary)' }} />
                      ) : (
                        <span style={{ width: '13px', height: '13px', display: 'inline-block' }} />
                      )}
                      {p.nombre} {isSelf && <span style={{ opacity: 0.6, fontSize: '9px' }}>(Vos)</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            <button 
              type="submit" 
              className="btn btn-primary" 
              disabled={loading || !descripcion.trim() || !monto || !pagadorId || selectedConsumerIds.length === 0}
            >
              {loading ? 'Cargando...' : 'Cargar Gasto'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
