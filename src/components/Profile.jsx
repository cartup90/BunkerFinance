import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { 
  User, Tag, LogOut, Wallet, ShoppingCart, 
  ArrowUpRight, ArrowDownRight, RefreshCw, ExternalLink 
} from 'lucide-react';

export default function Profile({ currentUser, onLogout }) {
  const [stats, setStats] = useState({
    totalPaidExpenses: 0,
    totalSentPayments: 0,
    totalReceivedPayments: 0
  });
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProfileStats();
  }, [currentUser]);

  const fetchProfileStats = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      // 1. Fetch all expenses paid by current user
      const { data: expenses, error: expErr } = await supabase
        .from('bunker_gastos')
        .select('*, bunker_eventos(nombre)')
        .eq('pagador_id', currentUser.id);
      if (expErr) throw expErr;

      // 2. Fetch manual payments sent by current user
      const { data: sentPayments, error: sentErr } = await supabase
        .from('bunker_saldos_manuales')
        .select('*, bunker_eventos(nombre), bunker_usuarios!bunker_saldos_manuales_acreedor_id_fkey(nombre)')
        .eq('deudor_id', currentUser.id);
      if (sentErr) throw sentErr;

      // 3. Fetch manual payments received by current user
      const { data: receivedPayments, error: recErr } = await supabase
        .from('bunker_saldos_manuales')
        .select('*, bunker_eventos(nombre), bunker_usuarios!bunker_saldos_manuales_deudor_id_fkey(nombre)')
        .eq('acreedor_id', currentUser.id);
      if (recErr) throw recErr;

      // Aggregate totals
      const totalPaidExpenses = (expenses || []).reduce((sum, e) => sum + e.monto, 0);
      const totalSentPayments = (sentPayments || []).reduce((sum, e) => sum + e.monto, 0);
      const totalReceivedPayments = (receivedPayments || []).reduce((sum, e) => sum + e.monto, 0);

      setStats({
        totalPaidExpenses,
        totalSentPayments,
        totalReceivedPayments
      });

      // Construct a unified history timeline
      const unifiedHistory = [
        ...(expenses || []).map(e => ({
          id: `exp-${e.id}`,
          type: 'gasto',
          monto: e.monto,
          fecha: e.created_at,
          evento: e.bunker_eventos?.nombre || 'Juntada',
          descripcion: `Cargaste gasto: "${e.descripcion}"`
        })),
        ...(sentPayments || []).map(p => ({
          id: `sent-${p.id}`,
          type: 'pago_enviado',
          monto: p.monto,
          fecha: p.created_at,
          evento: p.bunker_eventos?.nombre || 'Juntada',
          descripcion: `Le transferiste a ${p.bunker_usuarios?.nombre || 'amigo'}`
        })),
        ...(receivedPayments || []).map(p => ({
          id: `rec-${p.id}`,
          type: 'pago_recibido',
          monto: p.monto,
          fecha: p.created_at,
          evento: p.bunker_eventos?.nombre || 'Juntada',
          descripcion: `Recibiste pago de ${p.bunker_usuarios?.nombre || 'amigo'}`
        }))
      ];

      // Sort timeline by date descending
      unifiedHistory.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
      setHistory(unifiedHistory.slice(0, 15)); // limit to 15 items for layout

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    if (window.confirm('¿Seguro que querés salir de tu cuenta?')) {
      onLogout();
    }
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
      {/* Profile Header card */}
      <div className="glass-card text-center" style={{ padding: '24px 20px', marginBottom: '20px', position: 'relative' }}>
        <button 
          onClick={handleLogout}
          style={{ 
            position: 'absolute', 
            top: '20px', 
            right: '20px', 
            background: 'rgba(239, 68, 68, 0.08)', 
            border: 'none', 
            borderRadius: '50%', 
            width: '36px', 
            height: '36px', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            color: '#ef4444',
            cursor: 'pointer'
          }}
          title="Salir"
          aria-label="Cerrar sesión"
        >
          <LogOut style={{ width: '18px', height: '18px' }} />
        </button>

        <div className="avatar" style={{ width: '64px', height: '64px', fontSize: '22px', margin: '0 auto 12px' }}>
          {currentUser.nombre.slice(0, 2)}
        </div>

        <h2 style={{ fontSize: '20px', margin: '0 0 4px', color: '#fff' }}>{currentUser.nombre}</h2>
        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Alias de Mercado Pago:</span>
        
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '6px' }}>
          <a 
            href={`https://mp.me/${currentUser.alias}`} 
            target="_blank" 
            rel="noopener noreferrer"
            className="badge badge-primary"
            style={{ 
              textDecoration: 'none', 
              fontSize: '13px', 
              padding: '6px 14px', 
              display: 'flex', 
              alignItems: 'center', 
              gap: '6px' 
            }}
          >
            mp.me/{currentUser.alias} <ExternalLink style={{ width: '12px', height: '12px' }} />
          </a>
        </div>
      </div>

      {/* Aggregate stats summary */}
      <div className="grid-2 mb-md">
        <div className="glass-card" style={{ padding: '14px', marginBottom: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ background: 'rgba(168, 85, 247, 0.1)', color: 'var(--primary)', borderRadius: '10px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justify: 'center' }}>
            <ShoppingCart style={{ width: '16px', height: '16px', margin: '0 auto' }} />
          </div>
          <div style={{ textAlign: 'left' }}>
            <span style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block' }}>GASTOS PAGADOS</span>
            <span style={{ fontSize: '15px', fontWeight: 700 }}>${stats.totalPaidExpenses.toLocaleString('es-AR')}</span>
          </div>
        </div>

        <div className="glass-card" style={{ padding: '14px', marginBottom: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ background: 'rgba(20, 184, 166, 0.1)', color: 'var(--secondary)', borderRadius: '10px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justify: 'center' }}>
            <Wallet style={{ width: '16px', height: '16px', margin: '0 auto' }} />
          </div>
          <div style={{ textAlign: 'left' }}>
            <span style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block' }}>TOTAL TRANSFERIDO</span>
            <span style={{ fontSize: '15px', fontWeight: 700 }}>${stats.totalSentPayments.toLocaleString('es-AR')}</span>
          </div>
        </div>
      </div>

      {/* Payments History timeline */}
      <div className="section-title">
        <h2>Historial de Actividad</h2>
      </div>

      {history.length === 0 ? (
        <div className="glass-card text-center" style={{ padding: '24px 16px', color: 'var(--text-secondary)' }}>
          <p>No tenés movimientos registrados en el historial todavía.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {history.map(item => (
            <div 
              key={item.id} 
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
                <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block' }}>
                  {item.evento}
                </span>
                <span style={{ fontSize: '13px', color: '#fff', fontWeight: 500 }}>
                  {item.descripcion}
                </span>
              </div>
              <span style={{ 
                fontSize: '14px', 
                fontWeight: 700, 
                color: item.type === 'pago_recibido' || item.type === 'gasto' ? 'var(--success)' : '#f87171' 
              }}>
                {item.type === 'pago_recibido' || item.type === 'gasto' ? '+' : '-'} ${item.monto.toLocaleString('es-AR')}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
