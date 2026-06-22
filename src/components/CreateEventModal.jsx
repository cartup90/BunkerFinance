import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabaseClient';
import { X, Calendar, Edit3, UserPlus, Plus, Check, Camera, ImagePlus, Trash2 } from 'lucide-react';

// Fotos reales del grupo disponibles en /public
const PRESET_COVERS = [
  { url: '/MAIN.jpg',                   label: 'El Búnker' },
  { url: '/IMG_20260516_044627.jpg',    label: 'Última juntada' },
  { url: '/20191011_023211.jpg',        label: 'Asado clásico' },
  { url: '/20191126_014955.jpg',        label: 'Noche de truco' },
  { url: '/IMG-20190422-WA0015.jpg',    label: 'El grupo' },
  { url: '/IMG-20200122-WA0011.jpg',    label: 'Fernet & asado' },
  { url: '/IMG-20200823-WA0004.jpg',    label: 'Viernes' },
  { url: '/IMG-20210207-WA0017.jpg',    label: 'Clásico' },
];

export default function CreateEventModal({ isOpen, onClose, onCreateSuccess, currentUser }) {
  const [nombre, setNombre] = useState('');
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [allUsers, setAllUsers] = useState([]);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Photo states
  const [selectedPreset, setSelectedPreset] = useState(null); // URL string from presets
  const [photoFile, setPhotoFile] = useState(null);           // Custom uploaded file
  const [photoPreview, setPhotoPreview] = useState(null);     // Preview data URL
  const fileInputRef = useRef(null);

  // Inline user registration form states
  const [showAddUser, setShowAddUser] = useState(false);
  const [newNombre, setNewNombre] = useState('');
  const [newAlias, setNewAlias] = useState('');
  const [userLoading, setUserLoading] = useState(false);
  const [userError, setUserError] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetchUsers();
      setNombre('');
      setFecha(new Date().toISOString().split('T')[0]);
      setSelectedUserIds(currentUser ? [currentUser.id] : []);
      setError('');
      setShowAddUser(false);
      setNewNombre('');
      setNewAlias('');
      setSelectedPreset(null);
      setPhotoFile(null);
      setPhotoPreview(null);
    }
  }, [isOpen]);

  const fetchUsers = async () => {
    try {
      const { data, error: fetchErr } = await supabase
        .from('bunker_usuarios')
        .select('*')
        .order('nombre', { ascending: true });
      if (fetchErr) throw fetchErr;
      setAllUsers(data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const toggleUserSelection = (userId) => {
    if (selectedUserIds.includes(userId)) {
      setSelectedUserIds(selectedUserIds.filter(id => id !== userId));
    } else {
      setSelectedUserIds([...selectedUserIds, userId]);
    }
  };

  const handlePresetSelect = (url) => {
    setSelectedPreset(url);
    setPhotoFile(null);
    setPhotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Solo se permiten archivos de imagen.'); return; }
    if (file.size > 8 * 1024 * 1024) { setError('La imagen no puede superar los 8MB.'); return; }
    setPhotoFile(file);
    setSelectedPreset(null);
    const reader = new FileReader();
    reader.onload = (ev) => setPhotoPreview(ev.target.result);
    reader.readAsDataURL(file);
    setError('');
  };

  const handleRemoveCover = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
    setSelectedPreset(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const uploadPhoto = async (eventId) => {
    if (!photoFile) return null;
    const ext = photoFile.name.split('.').pop();
    const fileName = `event_${eventId}_${Date.now()}.${ext}`;
    const { error: uploadErr } = await supabase.storage
      .from('event-photos')
      .upload(fileName, photoFile, { cacheControl: '3600', upsert: false });
    if (uploadErr) { console.error('Error uploading photo:', uploadErr); return null; }
    const { data: urlData } = supabase.storage.from('event-photos').getPublicUrl(fileName);
    return urlData?.publicUrl || null;
  };

  const handleQuickAddUser = async (e) => {
    e.preventDefault();
    if (!newNombre.trim() || !newAlias.trim()) return;
    setUserLoading(true);
    setUserError('');
    const cleanAlias = newAlias.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    try {
      const { data, error: insertErr } = await supabase
        .from('bunker_usuarios')
        .insert([{ nombre: newNombre.trim(), alias: cleanAlias }])
        .select().single();
      if (insertErr) {
        if (insertErr.code === '23505') throw new Error('Este alias ya está registrado.');
        throw insertErr;
      }
      if (data) {
        setAllUsers(prev => [...prev, data].sort((a,b) => a.nombre.localeCompare(b.nombre)));
        setSelectedUserIds(prev => [...prev, data.id]);
        setNewNombre(''); setNewAlias(''); setShowAddUser(false);
      }
    } catch (err) {
      setUserError(err.message || 'Error al agregar amigo.');
    } finally { setUserLoading(false); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nombre.trim() || selectedUserIds.length === 0) {
      setError('Por favor completa el nombre del evento y selecciona al menos 1 participante.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      // Determine final photo URL
      let fotoUrl = selectedPreset || null;

      // 1. Create event
      const { data: eventData, error: eventErr } = await supabase
        .from('bunker_eventos')
        .insert([{ nombre: nombre.trim(), fecha }])
        .select().single();
      if (eventErr) throw eventErr;

      // 2. If custom upload, upload file and get URL
      if (photoFile) {
        const uploadedUrl = await uploadPhoto(eventData.id);
        if (uploadedUrl) fotoUrl = uploadedUrl;
      }

      // 3. Update event with photo URL
      if (fotoUrl) {
        await supabase.from('bunker_eventos').update({ foto: fotoUrl }).eq('id', eventData.id);
      }

      // 4. Add participants
      const participantsData = selectedUserIds.map(userId => ({
        evento_id: eventData.id,
        usuario_id: userId
      }));
      const { error: partErr } = await supabase.from('bunker_participantes').insert(participantsData);
      if (partErr) throw partErr;

      onCreateSuccess(eventData.id);
      onClose();
    } catch (err) {
      console.error(err);
      setError('Ocurrió un error al crear el evento. Intentá de nuevo.');
    } finally { setLoading(false); }
  };

  // Current cover to show (either custom preview or selected preset)
  const currentCoverSrc = photoPreview || selectedPreset;

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🔥 Crear Nuevo Evento</h3>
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
            <div className="form-group">
              <label className="form-label">Nombre del Evento</label>
              <div style={{ position: 'relative' }}>
                <Edit3 style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', width: '18px', height: '18px', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  placeholder="ej: Viernes de Asado 🥩"
                  className="input-field"
                  style={{ paddingLeft: '44px' }}
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  disabled={loading}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Fecha</label>
              <div style={{ position: 'relative' }}>
                <Calendar style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', width: '18px', height: '18px', color: 'var(--text-muted)' }} />
                <input
                  type="date"
                  className="input-field"
                  style={{ paddingLeft: '44px' }}
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  disabled={loading}
                  required
                />
              </div>
            </div>

            {/* ─── Photo / Cover Section ───────────────────────────────── */}
            <div className="form-group">
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Camera style={{ width: '13px', height: '13px' }} />
                Foto de portada
                <span style={{ color: 'var(--text-muted)', fontSize: '10px', fontWeight: 400 }}>opcional</span>
              </label>

              {/* Preview del cover seleccionado */}
              {currentCoverSrc && (
                <div style={{ position: 'relative', borderRadius: '14px', overflow: 'hidden', marginBottom: '10px' }}>
                  <img
                    src={currentCoverSrc}
                    alt="Portada"
                    style={{ width: '100%', height: '130px', objectFit: 'cover', display: 'block' }}
                  />
                  <div style={{
                    position: 'absolute', inset: 0,
                    background: 'linear-gradient(to top, rgba(0,0,0,0.6) 0%, transparent 60%)'
                  }} />
                  <button
                    type="button"
                    onClick={handleRemoveCover}
                    style={{
                      position: 'absolute', top: '8px', right: '8px',
                      background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)',
                      border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px',
                      color: '#f87171', fontSize: '10px', fontWeight: 700,
                      padding: '4px 8px', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', gap: '4px'
                    }}
                  >
                    <Trash2 style={{ width: '11px', height: '11px' }} /> Quitar
                  </button>
                  <span style={{
                    position: 'absolute', bottom: '8px', left: '10px',
                    fontSize: '10px', fontWeight: 700, color: '#fff',
                    textShadow: '0 1px 4px rgba(0,0,0,0.8)'
                  }}>
                    {selectedPreset
                      ? PRESET_COVERS.find(p => p.url === selectedPreset)?.label
                      : photoFile?.name}
                  </span>
                </div>
              )}

              {/* Galería de fotos predefinidas del grupo */}
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 600 }}>
                📸 Fotos del grupo
              </div>
              <div className="cover-selection-grid">
                {PRESET_COVERS.map((cover) => (
                  <div
                    key={cover.url}
                    className={`cover-thumbnail ${selectedPreset === cover.url ? 'selected' : ''}`}
                    style={{ backgroundImage: `url('${cover.url}')` }}
                    onClick={() => handlePresetSelect(cover.url)}
                    title={cover.label}
                  >
                    {selectedPreset === cover.url && (
                      <div style={{
                        position: 'absolute', inset: 0, display: 'flex',
                        alignItems: 'center', justifyContent: 'center',
                        background: 'rgba(249, 115, 22, 0.25)'
                      }}>
                        <Check style={{ width: '18px', height: '18px', color: '#fff' }} />
                      </div>
                    )}
                    <div className="cover-thumbnail-label">{cover.label}</div>
                  </div>
                ))}
              </div>

              {/* Subir foto propia */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                style={{
                  marginTop: '10px',
                  width: '100%',
                  padding: '9px',
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px dashed rgba(255,255,255,0.1)',
                  borderRadius: '10px',
                  color: 'var(--text-secondary)',
                  fontSize: '12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <ImagePlus style={{ width: '14px', height: '14px' }} />
                {photoFile ? photoFile.name : 'O subí tu propia foto...'}
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoChange} />
            </div>

            {/* ─── Participants ─────────────────────────────────────────── */}
            <div className="form-group" style={{ marginBottom: '10px' }}>
              <div className="flex-row" style={{ width: '100%' }}>
                <label className="form-label" style={{ margin: 0 }}>Amigos Invitados</label>
                <button
                  type="button"
                  className="badge badge-primary"
                  style={{ cursor: 'pointer', border: 'none' }}
                  onClick={() => setShowAddUser(!showAddUser)}
                >
                  <UserPlus style={{ width: '12px', height: '12px', marginRight: '4px' }} /> Agregar Nuevo
                </button>
              </div>

              {showAddUser && (
                <div className="glass-card" style={{ marginTop: '10px', padding: '14px', background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(168,85,247,0.2)' }}>
                  <h4 style={{ fontSize: '13px', marginBottom: '8px', color: '#c084fc' }}>Agregar amigo al búnker</h4>
                  {userError && <div style={{ color: '#f87171', fontSize: '12px', marginBottom: '8px' }}>{userError}</div>}
                  <div className="form-group" style={{ marginBottom: '10px' }}>
                    <input type="text" placeholder="Nombre (ej: Miguel)" className="input-field" style={{ padding: '8px 12px', fontSize: '13px' }} value={newNombre} onChange={(e) => setNewNombre(e.target.value)} />
                  </div>
                  <div className="form-group" style={{ marginBottom: '12px' }}>
                    <input type="text" placeholder="Alias MP (ej: miguel.mp)" className="input-field" style={{ padding: '8px 12px', fontSize: '13px' }} value={newAlias} onChange={(e) => setNewAlias(e.target.value)} />
                  </div>
                  <div className="grid-2">
                    <button type="button" className="btn btn-secondary" style={{ padding: '8px', borderRadius: '8px', fontSize: '12px' }} onClick={() => setShowAddUser(false)} disabled={userLoading}>Cancelar</button>
                    <button type="button" className="btn btn-primary" style={{ padding: '8px', borderRadius: '8px', fontSize: '12px' }} onClick={handleQuickAddUser} disabled={userLoading || !newNombre.trim() || !newAlias.trim()}>Guardar</button>
                  </div>
                </div>
              )}

              <div className="participants-select-grid">
                {allUsers.map((user) => {
                  const isSelected = selectedUserIds.includes(user.id);
                  const isSelf = currentUser && user.id === currentUser.id;
                  return (
                    <button key={user.id} type="button" className={`chip-select ${isSelected ? 'selected' : ''}`} onClick={() => toggleUserSelection(user.id)}>
                      {isSelected && <Check style={{ width: '14px', height: '14px', color: 'var(--secondary)' }} />}
                      {user.nombre} {isSelf && <span style={{ opacity: 0.6, fontSize: '10px' }}>(Vos)</span>}
                    </button>
                  );
                })}
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '8px' }}>
                Seleccionados: {selectedUserIds.length} amigo(s)
              </span>
            </div>

            <div style={{ marginTop: '24px' }}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={loading || selectedUserIds.length === 0 || !nombre.trim()}
              >
                {loading ? 'Creando evento...' : '🔥 Crear Evento'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
