import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { calculateEventDebts } from '../utils/debtCalculator';
import AddExpenseModal from './AddExpenseModal';
import { 
  ArrowLeft, Plus, DollarSign, Calendar, Users, 
  Trash2, Send, CheckCircle2, RefreshCw, Copy, Check, MessageCircle, ShieldAlert 
} from 'lucide-react';

export default function EventDetail({ eventId, onBack, currentUser }) {
  const [event, setEvent] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [manualPayments, setManualPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [copiedAlias, setCopiedAlias] = useState('');
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: null
  });

  const handleCopyAlias = (alias) => {
    if (!alias) return;
    navigator.clipboard.writeText(alias);
    setCopiedAlias(alias);
    setTimeout(() => setCopiedAlias(''), 2000);
  };

  useEffect(() => {
    fetchEventData();
  }, [eventId]);

  const fetchEventData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Event
      const { data: eventData, error: eventErr } = await supabase
        .from('bunker_eventos')
        .select('*')
        .eq('id', eventId)
        .single();
      if (eventErr) throw eventErr;
      setEvent(eventData);

      // 2. Fetch Participants
      const { data: partData, error: partErr } = await supabase
        .from('bunker_participantes')
        .select('usuario_id, bunker_usuarios(*)')
        .eq('evento_id', eventId);
      if (partErr) throw partErr;

      const mappedParticipants = partData.map(p => p.bunker_usuarios);
      setParticipants(mappedParticipants);

      // 3. Fetch Expenses
      const { data: expData, error: expErr } = await supabase
        .from('bunker_gastos')
        .select('*')
        .eq('evento_id', eventId)
        .order('created_at', { ascending: false });
      if (expErr) throw expErr;

      let mappedExpenses = [];
      if (expData && expData.length > 0) {
        const expenseIds = expData.map(e => e.id);
        const { data: gpdData, error: gpdErr } = await supabase
          .from('bunker_gasto_participantes')
          .select('gasto_id, usuario_id')
          .in('gasto_id', expenseIds);
        if (gpdErr) throw gpdErr;

        mappedExpenses = expData.map(exp => {
          const consumerIds = (gpdData || [])
            .filter(gpd => gpd.gasto_id === exp.id)
            .map(gpd => gpd.usuario_id);
          return {
            ...exp,
            participantes_ids: consumerIds
          };
        });
      }
      setExpenses(mappedExpenses);

      // 4. Fetch Manual Payments
      const { data: payData, error: payErr } = await supabase
        .from('bunker_saldos_manuales')
        .select('*')
        .eq('evento_id', eventId)
        .order('created_at', { ascending: false });
      if (payErr) throw payErr;
      setManualPayments(payData || []);

    } catch (err) {
      console.error('Error fetching event data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddExpenseClick = () => {
    setExpenseModalOpen(true);
  };

  const handleExpenseAdded = () => {
    fetchEventData();
  };

  const handleDeleteExpense = (expenseId) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Borrar Gasto',
      message: '¿Seguro que querés borrar este gasto?',
      onConfirm: async () => {
        try {
          const { error } = await supabase
            .from('bunker_gastos')
            .delete()
            .eq('id', expenseId);
          if (error) throw error;
          fetchEventData();
        } catch (err) {
          console.error(err);
          alert('No se pudo borrar el gasto');
        }
      }
    });
  };

  const handleSettleDebt = (deudorId, acreedorId, monto) => {
    const deudorName = participants.find(p => p.id === deudorId)?.nombre || 'Alguien';
    const acreedorName = participants.find(p => p.id === acreedorId)?.nombre || 'Alguien';

    setConfirmDialog({
      isOpen: true,
      title: 'Saldar Deuda',
      message: `¿Confirmás que ${deudorName} le pagó $${monto.toLocaleString('es-AR')} a ${acreedorName}?`,
      onConfirm: async () => {
        try {
          const { error } = await supabase
            .from('bunker_saldos_manuales')
            .insert([{
              evento_id: eventId,
              deudor_id: deudorId,
              acreedor_id: acreedorId,
              monto: monto
            }]);

          if (error) throw error;
          fetchEventData();
        } catch (err) {
          console.error(err);
          alert('Error al saldar la deuda');
        }
      }
    });
  };

  const handleDeleteManualPayment = (paymentId) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Eliminar Pago Manual',
      message: '¿Seguro que querés deshacer este pago manual?',
      onConfirm: async () => {
        try {
          const { error } = await supabase
            .from('bunker_saldos_manuales')
            .delete()
            .eq('id', paymentId);
          if (error) throw error;
          fetchEventData();
        } catch (err) {
          console.error(err);
          alert('Error al eliminar el pago manual');
        }
      }
    });
  };

  const handleCopyCobro = (tx, index) => {
    const textToShare = `Che, me debés $${tx.monto.toLocaleString('es-AR')} del evento "${event.nombre}". Pagame por Mercado Pago ingresando acá: https://mp.me/${tx.acreedor_alias}`;
    
    if (navigator.share) {
      navigator.share({
        title: 'Búnker Cobro',
        text: textToShare,
        url: `https://mp.me/${tx.acreedor_alias}`
      }).catch(err => console.log(err));
    } else {
      navigator.clipboard.writeText(textToShare);
      setCopiedId(index);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  if (loading) {
    return (
      <div className="main-content flex-center" style={{ minHeight: '60vh' }}>
        <RefreshCw className="animate-spin" style={{ width: '32px', height: '32px', color: 'var(--primary)' }} />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="main-content text-center">
        <p>No se encontró el evento.</p>
        <button className="btn btn-secondary mt-md" onClick={onBack}>Volver</button>
      </div>
    );
  }

  // Calculate debts
  const { balances, transactions, totalExpenses, share, isEventSaldado } = calculateEventDebts(
    participants,
    expenses,
    manualPayments
  );

  return (
    <div className="main-content">
      {/* Header with optional photo banner */}
      {event.foto ? (
        <div style={{ 
          position: 'relative', 
          borderRadius: '20px', 
          overflow: 'hidden',
          marginBottom: '20px',
          minHeight: '180px'
        }}>
          <img
            src={event.foto}
            alt={event.nombre}
            style={{
              width: '100%',
              height: '180px',
              objectFit: 'cover',
              display: 'block',
              filter: 'brightness(0.4) saturate(1.1)'
            }}
          />
          <div style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(to top, rgba(14,14,16,1) 0%, rgba(14,14,16,0.65) 50%, rgba(14,14,16,0.1) 100%)'
          }} />
          <div style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            padding: '16px'
          }}>
            <button 
              onClick={onBack}
              style={{ 
                background: 'rgba(255,255,255,0.12)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(255,255,255,0.15)', 
                borderRadius: '50%', 
                width: '36px', 
                height: '36px', 
                display: 'inline-flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                color: 'white',
                cursor: 'pointer',
                marginBottom: '10px'
              }}
              aria-label="Volver"
            >
              <ArrowLeft style={{ width: '18px', height: '18px' }} />
            </button>
            <h1 style={{ fontSize: '24px', margin: 0, textAlign: 'left', letterSpacing: '-0.5px', textShadow: '0 2px 12px rgba(0,0,0,0.6)', fontWeight: 800 }}>
              {event.nombre}
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'rgba(255,255,255,0.65)', fontSize: '13px', marginTop: '4px' }}>
              <Calendar style={{ width: '13px', height: '13px' }} />
              <span>{new Date(event.fecha + 'T00:00:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
            </div>
          </div>
        </div>
      ) : (
        /* No photo: original plain header */
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
          <button 
            onClick={onBack}
            style={{ 
              background: 'rgba(255,255,255,0.05)', 
              border: 'none', 
              borderRadius: '50%', 
              width: '40px', 
              height: '40px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              color: 'white',
              cursor: 'pointer'
            }}
            aria-label="Volver"
          >
            <ArrowLeft style={{ width: '20px', height: '20px' }} />
          </button>
          <div>
            <h1 style={{ fontSize: '22px', margin: 0, textAlign: 'left', letterSpacing: '-0.5px' }}>
              {event.nombre}
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)', fontSize: '13px' }}>
              <Calendar style={{ width: '13px', height: '13px' }} />
              <span>{new Date(event.fecha + 'T00:00:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
            </div>
          </div>
        </div>
      )}

      {/* Summary Card */}
      <div 
        className="glass-card" 
        style={{ 
          display: 'flex', 
          padding: '16px 20px', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          border: isEventSaldado 
            ? '1px solid rgba(16, 185, 129, 0.35)' 
            : '1px solid rgba(245, 158, 11, 0.35)',
          background: isEventSaldado 
            ? 'rgba(16, 185, 129, 0.03)' 
            : 'rgba(245, 158, 11, 0.03)'
        }}
      >
        <div>
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', fontWeight: 500 }}>GASTO TOTAL</span>
          <span style={{ fontSize: '28px', fontWeight: 800, color: '#fff' }}>${totalExpenses.toLocaleString('es-AR')}</span>
        </div>
        <div style={{ textAlign: 'right' }}>
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', fontWeight: 500 }}>
            {isEventSaldado ? 'Saldado 🎉' : 'Pendiente ⚠️'}
          </span>
          <span style={{ fontSize: '20px', fontWeight: 700, color: isEventSaldado ? 'var(--success)' : 'var(--warning)' }}>
            ${share.toLocaleString('es-AR')}
          </span>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block' }}>({participants.length} amigos)</span>
        </div>
      </div>

      {/* Security / Trust Warning banner */}
      <div className="glass-card" style={{
        background: 'rgba(245, 158, 11, 0.08)',
        borderColor: 'rgba(245, 158, 11, 0.25)',
        padding: '12px 14px',
        borderRadius: '14px',
        textAlign: 'left',
        marginTop: '16px',
        marginBottom: '16px',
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

      {/* Friends list */}
      <div className="section-title">
        <h2>Participantes</h2>
        <span className="badge badge-secondary">
          <Users style={{ width: '12px', height: '12px', marginRight: '4px' }} /> {participants.length}
        </span>
      </div>
      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px', marginBottom: '16px' }}>
        {participants.map(p => {
          const isSelf = currentUser && p.id === currentUser.id;
          const userBalance = balances[p.id]?.netBalance || 0;
          return (
            <div 
              key={p.id} 
              className="glass-card" 
              style={{ 
                flex: '0 0 105px', 
                padding: '12px', 
                marginBottom: 0, 
                borderRadius: '16px',
                textAlign: 'center',
                border: isSelf ? '1px solid rgba(168, 85, 247, 0.4)' : '1px solid var(--card-border)',
                background: isSelf ? 'rgba(168, 85, 247, 0.05)' : 'var(--card-bg)'
              }}
            >
              <div className="avatar" style={{ margin: '0 auto 8px', width: '36px', height: '36px', fontSize: '13px' }}>
                {p.nombre.slice(0, 2)}
              </div>
              <div style={{ fontSize: '12px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {p.nombre}
              </div>
              <div style={{ 
                fontSize: '11px', 
                fontWeight: 700, 
                color: userBalance > 0 ? 'var(--success)' : userBalance < 0 ? '#f87171' : 'var(--text-muted)' 
              }}>
                {userBalance > 0 ? `+ $${userBalance.toLocaleString('es-AR')}` : userBalance < 0 ? `- $${Math.abs(userBalance).toLocaleString('es-AR')}` : '$0'}
              </div>
            </div>
          );
        })}
      </div>

      {/* Calculations & Settlements */}
      <div className="section-title">
        <h2>Cálculo de Deudas</h2>
        <span className="badge badge-primary">Optimizado</span>
      </div>

      <div className="glass-card" style={{ padding: '16px' }}>
        {transactions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '10px 0', color: 'var(--success)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
            <CheckCircle2 style={{ width: '32px', height: '32px' }} />
            <span style={{ fontWeight: 600 }}>¡Todos están al día! No hay deudas pendientes.</span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {transactions.map((tx, idx) => {
              const isDeudorSelf = currentUser && tx.deudor_id === currentUser.id;
              const isAcreedorSelf = currentUser && tx.acreedor_id === currentUser.id;
              const isSaldado = tx.estado === 'saldado';
              const isParcial = tx.estado === 'parcial';

              return (
                <div 
                  key={idx} 
                  style={{ 
                    display: 'flex', 
                    flexDirection: 'column',
                    padding: '14px', 
                    borderRadius: '16px',
                    background: isSaldado ? 'rgba(16, 185, 129, 0.03)' : 'rgba(245, 158, 11, 0.03)',
                    border: isSaldado ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid rgba(245, 158, 11, 0.25)',
                    transition: 'all 0.25s ease'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                    <div>
                      <div style={{ fontSize: '13px', lineHeight: '1.4' }}>
                        <span style={{ fontWeight: 700, color: isDeudorSelf ? '#fbbf24' : '#fff' }}>
                          {tx.deudor_nombre} {isDeudorSelf && '(Vos)'}
                        </span>
                        <span style={{ color: 'var(--text-secondary)', margin: '0 6px' }}>le debe a</span>
                        <span style={{ fontWeight: 700, color: isAcreedorSelf ? '#fbbf24' : '#fff' }}>
                          {tx.acreedor_nombre} {isAcreedorSelf && '(Vos)'}
                        </span>
                      </div>
                      
                      {/* Alias display with Copy button */}
                      {tx.acreedor_alias ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '6px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                          <span>Alias: <b style={{ color: '#fff' }}>{tx.acreedor_alias}</b></span>
                          <button
                            type="button"
                            onClick={() => handleCopyAlias(tx.acreedor_alias)}
                            style={{ background: 'none', border: 'none', color: '#c084fc', cursor: 'pointer', padding: '2px', display: 'flex', alignItems: 'center' }}
                            title="Copiar Alias"
                          >
                            {copiedAlias === tx.acreedor_alias ? (
                              <Check style={{ width: '12px', height: '12px', color: 'var(--success)' }} />
                            ) : (
                              <Copy style={{ width: '12px', height: '12px' }} />
                            )}
                          </button>
                          {copiedAlias === tx.acreedor_alias && (
                            <span style={{ color: 'var(--success)', fontSize: '9px', fontWeight: 600 }}>¡Copiado!</span>
                          )}
                        </div>
                      ) : (
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                          Sin alias de cobro cargado
                        </div>
                      )}
                    </div>

                    <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                      <span style={{ fontSize: '16px', fontWeight: 800, color: isSaldado ? 'var(--success)' : '#f87171' }}>
                        ${tx.monto.toLocaleString('es-AR')}
                      </span>
                      {isSaldado ? (
                        <span className="badge badge-success" style={{ marginTop: '4px', padding: '2px 8px', fontSize: '9px' }}>Saldado 🎉</span>
                      ) : isParcial ? (
                        <span className="badge badge-warning" style={{ marginTop: '4px', padding: '2px 8px', fontSize: '9px' }}>
                          Abonó ${tx.monto_saldado.toLocaleString('es-AR')}
                        </span>
                      ) : (
                        <span className="badge badge-warning" style={{ marginTop: '4px', padding: '2px 8px', fontSize: '9px', background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.3)' }}>Alerta</span>
                      )}
                    </div>
                  </div>

                  {/* Actions buttons */}
                  {!isSaldado && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                      <div className="grid-2">
                        {/* Pay button */}
                        {tx.acreedor_alias ? (
                          <a 
                            href={`https://mp.me/${tx.acreedor_alias}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`btn btn-accent ${isDeudorSelf ? 'pulse-border' : ''}`}
                            style={{ 
                              textDecoration: 'none', 
                              padding: '8px 10px', 
                              borderRadius: '10px',
                              fontSize: '12px',
                              fontWeight: 600,
                              background: 'rgba(20, 184, 166, 0.1)',
                              color: '#2dd4bf',
                              border: '1px solid rgba(20, 184, 166, 0.25)',
                              justifyContent: 'center'
                            }}
                          >
                            Pagar mp.me
                          </a>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ 
                              padding: '8px 10px', 
                              borderRadius: '10px',
                              fontSize: '12px',
                              opacity: 0.5,
                              cursor: 'not-allowed',
                              background: 'rgba(255, 255, 255, 0.02)'
                            }}
                            disabled
                          >
                            Sin Alias
                          </button>
                        )}

                        {/* Shared Cobrar button */}
                        <button
                          className="btn btn-secondary"
                          style={{ 
                            padding: '8px 10px', 
                            borderRadius: '10px',
                            fontSize: '12px'
                          }}
                          onClick={() => handleCopyCobro(tx, idx)}
                        >
                          {copiedId === idx ? (
                            <>
                              <Check style={{ width: '13px', height: '13px', color: 'var(--success)' }} /> Copiado
                            </>
                          ) : (
                            <>
                              <Send style={{ width: '13px', height: '13px' }} /> Cobrar
                            </>
                          )}
                        </button>
                      </div>

                      {/* WhatsApp receipt and Settle button */}
                      <div style={{ display: 'flex', gap: '6px' }}>
                        {/* WhatsApp check send */}
                        {tx.acreedor_telefono ? (
                          <a 
                            href={`https://wa.me/${tx.acreedor_telefono}?text=${encodeURIComponent(`Che ${tx.acreedor_nombre}, te mandé el comprobante de los $${(tx.monto - tx.monto_saldado).toLocaleString('es-AR')} del evento "${event.nombre}".`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary"
                            style={{ 
                              padding: '8px 10px', 
                              borderRadius: '10px',
                              fontSize: '12px',
                              borderColor: 'rgba(16, 185, 129, 0.35)',
                              color: '#34d399',
                              background: 'rgba(16, 185, 129, 0.05)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              textDecoration: 'none',
                              flex: 1
                            }}
                          >
                            <MessageCircle style={{ width: '13px', height: '13px', marginRight: '4px' }} /> Wsp (Enviar Comprobante)
                          </a>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ 
                              padding: '8px 10px', 
                              borderRadius: '10px',
                              fontSize: '12px',
                              opacity: 0.5,
                              cursor: 'not-allowed',
                              flex: 1
                            }}
                            disabled
                          >
                            Sin Teléfono
                          </button>
                        )}

                        {/* Settle button */}
                        <button
                          className="btn btn-primary"
                          style={{ 
                            padding: '8px', 
                            borderRadius: '10px',
                            fontSize: '12px',
                            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                            boxShadow: 'none',
                            flex: '0 0 44px'
                          }}
                          onClick={() => handleSettleDebt(tx.deudor_id, tx.acreedor_id, tx.monto - tx.monto_saldado)}
                          title="Marcar como saldado"
                          aria-label="Marcar como saldado"
                        >
                          <CheckCircle2 style={{ width: '16px', height: '16px', color: '#fff' }} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Expenses list */}
      <div className="section-title">
        <h2>Detalle de Gastos</h2>
        <button className="badge badge-primary" style={{ cursor: 'pointer', border: 'none' }} onClick={handleAddExpenseClick}>
          <Plus style={{ width: '12px', height: '12px', marginRight: '4px' }} /> Cargar
        </button>
      </div>

      {expenses.length === 0 ? (
        <div className="glass-card text-center" style={{ padding: '30px 20px', color: 'var(--text-secondary)' }}>
          <p style={{ marginBottom: '14px' }}>Todavía no se cargaron gastos en esta juntada.</p>
          <button className="btn btn-primary" style={{ width: 'auto' }} onClick={handleAddExpenseClick}>
            Cargar Primer Gasto
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {expenses.map(exp => {
            const pagadorName = participants.find(p => p.id === exp.pagador_id)?.nombre || 'Desconocido';
            
            // Determine consumer names
            const consumers = participants.filter(p => (exp.participantes_ids || []).includes(p.id));
            const allSelected = consumers.length === participants.length || (exp.participantes_ids || []).length === 0;
            const consumersLabel = allSelected 
              ? 'Todos' 
              : consumers.map(c => c.nombre).join(', ');

            return (
              <div 
                key={exp.id} 
                className="glass-card" 
                style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center', 
                  padding: '12px 16px', 
                  marginBottom: 0 
                }}
              >
                <div>
                  <h3 style={{ fontSize: '15px', color: '#fff', fontWeight: 600 }}>{exp.descripcion}</h3>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', lineHeight: '1.4' }}>
                    Pagó <b>{pagadorName}</b> • Consumen: <span style={{ color: allSelected ? 'var(--text-secondary)' : '#c084fc', fontWeight: allSelected ? 'normal' : '600' }}>{consumersLabel}</span>
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '16px', fontWeight: 700 }}>
                    ${exp.monto.toLocaleString('es-AR')}
                  </span>
                  <button 
                    style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: '4px' }}
                    onClick={() => handleDeleteExpense(exp.id)}
                    aria-label="Borrar gasto"
                  >
                    <Trash2 style={{ width: '15px', height: '15px' }} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Manual payments history (if any) */}
      {manualPayments.length > 0 && (
        <>
          <div className="section-title" style={{ marginTop: '24px' }}>
            <h2>Saldos Manuales Pagados</h2>
            <span className="badge badge-success">Saldado</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {manualPayments.map(pay => {
              const deudorName = participants.find(p => p.id === pay.deudor_id)?.nombre || 'Desconocido';
              const acreedorName = participants.find(p => p.id === pay.acreedor_id)?.nombre || 'Desconocido';
              return (
                <div 
                  key={pay.id} 
                  className="glass-card" 
                  style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center', 
                    padding: '10px 14px', 
                    marginBottom: 0,
                    borderColor: 'rgba(16, 185, 129, 0.2)',
                    background: 'rgba(16, 185, 129, 0.02)'
                  }}
                >
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <span style={{ fontWeight: 600, color: '#fff' }}>{deudorName}</span>
                    <span style={{ margin: '0 4px' }}>saldó deuda con</span>
                    <span style={{ fontWeight: 600, color: '#fff' }}>{acreedorName}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--success)' }}>
                      ${pay.monto.toLocaleString('es-AR')}
                    </span>
                    <button 
                      style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: '2px' }}
                      onClick={() => handleDeleteManualPayment(pay.id)}
                      aria-label="Deshacer saldo manual"
                    >
                      <Trash2 style={{ width: '13px', height: '13px' }} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Floating Action Button inside Event Detail */}
      <button 
        className="fab" 
        onClick={handleAddExpenseClick}
        aria-label="Agregar gasto"
        title="Agregar gasto"
      >
        <Plus style={{ width: '28px', height: '28px' }} />
      </button>

      {/* Add Expense Modal */}
      <AddExpenseModal
        isOpen={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        eventId={eventId}
        participants={participants}
        onExpenseAdded={handleExpenseAdded}
        currentUser={currentUser}
      />

      {/* Custom Glassmorphic Confirmation Modal */}
      {confirmDialog.isOpen && (
        <div className="modal-overlay" style={{ zIndex: 2000 }} onClick={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}>
          <div className="modal-content" style={{ maxWidth: '380px', borderRadius: '24px', margin: 'auto' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header" style={{ borderBottom: 'none', paddingBottom: '0' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 700 }}>{confirmDialog.title}</h3>
            </div>
            <div className="modal-body" style={{ paddingTop: '10px' }}>
              <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '24px' }}>
                {confirmDialog.message}
              </p>
              <div className="grid-2">
                <button 
                  type="button"
                  className="btn btn-secondary" 
                  onClick={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
                >
                  Cancelar
                </button>
                <button 
                  type="button"
                  className="btn btn-primary" 
                  style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', boxShadow: 'none' }}
                  onClick={() => {
                    if (confirmDialog.onConfirm) confirmDialog.onConfirm();
                    setConfirmDialog(prev => ({ ...prev, isOpen: false }));
                  }}
                >
                  Confirmar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
