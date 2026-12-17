'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Avatar, Btn, Card, PageHeader, SectionLabel } from './kit';

// Mi Perfil: la firma/cliente (prototipo AbogadoProfileView: tarjeta de avatar + formulario editable) y el resto de
// perfiles (prototipo ProfileView: tarjeta de avatar + «Información de cuenta» + Seguridad).

interface Profile {
  kind: 'firma' | 'perito' | 'cuenta';
  name: string; email: string; phone: string; roleLabel: string; org: string; since: string | null;
  firm?: { contactName: string; city: string; address: string; barCard: string; specialty: string; company: string } | null;
  city?: string; brand?: string;
}
type Draft = Record<string, string>;

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function sinceLabel(v: string | null): string {
  if (!v) return '—';
  const d = new Date(v);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

const inputStyle = { width: '100%', border: '1.5px solid #E4E8F0', borderRadius: 8, padding: '9px 12px', fontSize: 13.5, color: '#0F1923', outline: 'none', background: '#F8FAFC', fontFamily: 'inherit', boxSizing: 'border-box' } as const;

function Field({ label, value, editing, onChange, type = 'text' }: { label: string; value: string; editing: boolean; onChange: (v: string) => void; type?: string }) {
  return (
    <div>
      <label style={{ fontSize: 11.5, fontWeight: 600, color: '#9BAAB8', display: 'block', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.07em' }}>{label}</label>
      {editing ? (
        <input value={value} type={type} onChange={e => onChange(e.target.value)} style={inputStyle}
          onFocus={e => (e.currentTarget.style.borderColor = '#0F2D6E')} onBlur={e => (e.currentTarget.style.borderColor = '#E4E8F0')} />
      ) : (
        <p style={{ fontSize: 13.5, fontWeight: 500, color: '#0F1923', padding: '9px 0', overflowWrap: 'anywhere' }}>{value || '—'}</p>
      )}
    </div>
  );
}

function Dot() { return <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: '#16A34A' }} />; }

function PasswordCard({ endpoint, onClose, onDone }: { endpoint: string; onClose: () => void; onDone: () => void }) {
  const [cur, setCur] = useState(''); const [next, setNext] = useState(''); const [again, setAgain] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function submit() {
    setError('');
    if (next.length < 6) return setError('La contraseña debe tener al menos 6 caracteres');
    if (next !== again) return setError('Las contraseñas no coinciden');
    setBusy(true);
    try {
      const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword: cur, newPassword: next }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.success) return setError(j.error || 'No fue posible cambiar la contraseña');
      onDone();
    } catch { setError('Error de conexión. Intente nuevamente.'); } finally { setBusy(false); }
  }
  return (
    <Card className="p-6 mt-5" style={{ border: '1px solid #BFDBFE', maxWidth: 960 }}>
      <div className="flex items-start justify-between mb-4">
        <SectionLabel>Cambiar contraseña</SectionLabel>
        <button onClick={onClose} aria-label="Cerrar" style={{ background: 'none', border: 'none', color: '#9BAAB8', fontSize: 18, cursor: 'pointer' }}>×</button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {([['Contraseña actual', cur, setCur, 'current-password'], ['Nueva contraseña', next, setNext, 'new-password'], ['Confirmar nueva contraseña', again, setAgain, 'new-password']] as const).map(([l, v, set, ac]) => (
          <div key={l}>
            <label style={{ fontSize: 11.5, fontWeight: 600, color: '#9BAAB8', display: 'block', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.07em' }}>{l}</label>
            <input type="password" value={v} autoComplete={ac} onChange={e => set(e.target.value)} style={inputStyle} />
          </div>
        ))}
      </div>
      {error && <p role="alert" style={{ fontSize: 12.5, color: '#B91C1C', marginTop: 12 }}>{error}</p>}
      <div className="flex justify-end gap-2 mt-4">
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn onClick={submit} disabled={busy || !cur || !next}>{busy ? 'Guardando…' : 'Actualizar contraseña'}</Btn>
      </div>
    </Card>
  );
}

export default function PerfilView({ role }: { role: string }) {
  const [p, setP] = useState<Profile | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>({});
  const [notice, setNotice] = useState('');
  const [pwd, setPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const pwdEndpoint = role === 'cliente' || role === 'abogado' ? '/api/portal/change-password' : '/api/crm/change-password';

  const toDraft = useCallback((d: Profile): Draft => ({
    name: d.name, email: d.email, phone: d.phone, city: d.city ?? d.firm?.city ?? '',
    contactName: d.firm?.contactName ?? '', address: d.firm?.address ?? '', barCard: d.firm?.barCard ?? '', specialty: d.firm?.specialty ?? '', company: d.firm?.company ?? '',
  }), []);

  useEffect(() => {
    let alive = true;
    void fetch('/api/panel/perfil').then(r => r.json()).then(j => { if (!alive) return; if (j.success) { setP(j.data); setDraft(toDraft(j.data)); } else setError(j.error || 'No fue posible cargar el perfil'); })
      .catch(() => { if (alive) setError('No fue posible cargar el perfil'); });
    return () => { alive = false; };
  }, [toDraft]);

  function flash(text: string) { setNotice(text); setTimeout(() => setNotice(''), 2500); }
  async function save() {
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/panel/perfil', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.success) { setError(j.error || 'No fue posible guardar'); return; }
      setP(j.data); setDraft(toDraft(j.data)); setEditing(false); flash('Perfil actualizado correctamente');
    } catch { setError('Error de conexión. Intente nuevamente.'); } finally { setBusy(false); }
  }
  const set = (k: string) => (v: string) => setDraft(prev => ({ ...prev, [k]: v }));

  if (!p) return error ? <p role="alert" style={{ color: '#B91C1C', fontSize: 13 }}>{error}</p> : <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>;

  const canEmail = p.kind === 'firma' || p.kind === 'perito';
  const header = (
    <PageHeader title="Mi Perfil" action={editing ? (
      <div className="flex gap-2">
        <Btn variant="secondary" onClick={() => { setDraft(toDraft(p)); setEditing(false); setError(''); }}>Cancelar</Btn>
        <Btn onClick={save} disabled={busy}>{busy ? 'Guardando…' : 'Guardar cambios'}</Btn>
      </div>
    ) : <Btn onClick={() => setEditing(true)}>Editar perfil</Btn>} />
  );
  const banner = (
    <>
      {notice && (
        <div className="flex items-center gap-2.5 rounded-xl px-4 py-3 mb-5" role="status" style={{ background: '#DCFCE7', border: '1px solid #86EFAC', maxWidth: 420 }}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8l4 4 6-8" stroke="#16A34A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span style={{ fontSize: 13.5, fontWeight: 600, color: '#15803D' }}>{notice}</span>
        </div>
      )}
      {error && <p role="alert" style={{ color: '#B91C1C', fontSize: 13, marginBottom: 12 }}>{error}</p>}
    </>
  );

  if (p.kind === 'firma') {
    return (
      <>
        {header}{banner}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5" style={{ maxWidth: 960 }}>
          <Card className="p-7 flex flex-col items-center text-center">
            <div style={{ width: 80, height: 80, borderRadius: '50%', background: '#1D4ED8', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
              <span style={{ fontSize: 30, fontWeight: 700, color: 'white' }}>{p.name.trim()[0]?.toUpperCase()}</span>
            </div>
            <p style={{ fontSize: 17, fontWeight: 700, color: '#0F1923' }}>{p.name}</p>
            <p style={{ fontSize: 13, color: '#9BAAB8', marginTop: 4 }}>{p.firm?.specialty ? 'Firma de Abogados' : p.roleLabel}</p>
            <p style={{ fontSize: 12.5, color: '#9BAAB8' }}>{p.firm?.barCard || p.org}</p>
            <div className="mt-5 w-full pt-5" style={{ borderTop: '1px solid #EEF1F6' }}>
              <div className="flex items-center gap-2 justify-center mb-2"><div className="w-2 h-2 rounded-full" style={{ background: '#16A34A' }} /><span style={{ fontSize: 12.5, color: '#5E6E85' }}>Cuenta activa</span></div>
              <p style={{ fontSize: 12, color: '#9BAAB8' }}>Usuario desde {sinceLabel(p.since)}</p>
            </div>
            {!editing && (
              <button onClick={() => setEditing(true)} className="mt-4 w-full" style={{ fontSize: 13, fontWeight: 600, color: '#0F2D6E', background: '#EEF3FD', border: '1.5px solid #DBEAFE', borderRadius: 8, padding: '8px', cursor: 'pointer' }}>Editar</button>
            )}
          </Card>
          <Card className="lg:col-span-2 p-7">
            <div className="flex items-center justify-between mb-6">
              <SectionLabel>Información de la firma</SectionLabel>
              {editing && <span style={{ fontSize: 12, color: '#1D4ED8', background: '#EEF3FD', padding: '3px 10px', borderRadius: 6, fontWeight: 600 }}>Modo edición</span>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
              <Field label="Nombre / Razón social" value={draft.name} editing={editing} onChange={set('name')} />
              <Field label="Contacto principal" value={draft.contactName} editing={editing} onChange={set('contactName')} />
              <Field label="Correo electrónico" value={draft.email} editing={editing} onChange={set('email')} type="email" />
              <Field label="Teléfono" value={draft.phone} editing={editing} onChange={set('phone')} />
              <Field label="Ciudad" value={draft.city} editing={editing} onChange={set('city')} />
              <Field label="Dirección" value={draft.address} editing={editing} onChange={set('address')} />
              <Field label="Tarjeta profesional" value={draft.barCard} editing={editing} onChange={set('barCard')} />
              <Field label="Especialidad" value={draft.specialty} editing={editing} onChange={set('specialty')} />
            </div>
            <div className="mt-6 pt-5" style={{ borderTop: '1px solid #EEF1F6' }}>
              <SectionLabel>Seguridad</SectionLabel>
              <div className="grid grid-cols-2 gap-4 mt-4">
                <div className="flex items-center gap-2.5"><Dot /><span style={{ fontSize: 13, color: '#5E6E85' }}>Autenticación activa</span></div>
                <div className="flex items-center gap-2.5"><Dot /><span style={{ fontSize: 13, color: '#5E6E85' }}>Sesión segura</span></div>
              </div>
              <button className="mt-4" onClick={() => setPwd(true)} style={{ fontSize: 13, color: '#1D4ED8', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500, padding: 0 }}>Cambiar contraseña →</button>
            </div>
          </Card>
        </div>
        {pwd && <PasswordCard endpoint={pwdEndpoint} onClose={() => setPwd(false)} onDone={() => { setPwd(false); flash('Contraseña actualizada correctamente'); }} />}
      </>
    );
  }

  const fields: [string, string][] = [
    ['Nombre / Razón social', p.name], ['Rol en el sistema', p.roleLabel],
    ['Organización', p.org], ['Correo electrónico', p.email || '—'],
    ['Teléfono', p.phone || '—'], ['Ciudad', p.city || '—'], ['Usuario desde', sinceLabel(p.since)],
  ];
  return (
    <>
      <PageHeader title="Mi Perfil" action={editing ? (
        <div className="flex gap-2">
          <Btn variant="secondary" onClick={() => { setDraft(toDraft(p)); setEditing(false); setError(''); }}>Cancelar</Btn>
          <Btn onClick={save} disabled={busy}>{busy ? 'Guardando…' : 'Guardar cambios'}</Btn>
        </div>
      ) : undefined} />
      {banner}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5" style={{ maxWidth: 900 }}>
        <Card className="p-7 flex flex-col items-center text-center">
          <Avatar name={p.name} size={72} />
          <p style={{ fontSize: 17, fontWeight: 700, color: '#0F1923', marginTop: 16 }}>{p.name}</p>
          <p style={{ fontSize: 13, color: '#9BAAB8', marginTop: 4 }}>{p.roleLabel}</p>
          <p style={{ fontSize: 12.5, color: '#9BAAB8' }}>{p.org}</p>
          <div className="mt-6 w-full"><Btn style={{ width: '100%' }} onClick={() => setEditing(true)} disabled={editing}>Editar perfil</Btn></div>
          <div className="mt-2 w-full"><Btn variant="secondary" style={{ width: '100%' }} onClick={() => setPwd(true)}>Cambiar contraseña</Btn></div>
        </Card>
        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between">
            <SectionLabel>Información de cuenta</SectionLabel>
            {editing && <span style={{ fontSize: 12, color: '#1D4ED8', background: '#EEF3FD', padding: '3px 10px', borderRadius: 6, fontWeight: 600 }}>Modo edición</span>}
          </div>
          {editing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 mt-5">
              <Field label="Nombre / Razón social" value={draft.name} editing onChange={set('name')} />
              <Field label="Correo electrónico" value={draft.email} editing={canEmail} onChange={set('email')} type="email" />
              <Field label="Teléfono" value={draft.phone} editing onChange={set('phone')} />
              {p.kind === 'perito' && <Field label="Ciudad" value={draft.city} editing onChange={set('city')} />}
            </div>
          ) : (
            <dl className="grid grid-cols-2 gap-x-8 gap-y-5 mt-5">
              {fields.map(([k, v]) => (
                <div key={k}>
                  <dt style={{ fontSize: 11, color: '#9BAAB8', marginBottom: 3 }}>{k}</dt>
                  <dd style={{ fontSize: 13.5, fontWeight: 500, color: '#0F1923', overflowWrap: 'anywhere' }}>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="mt-6 pt-5" style={{ borderTop: '1px solid #EEF1F6' }}>
            <SectionLabel>Seguridad</SectionLabel>
            <div className="flex items-center gap-3 mt-3"><Dot /><span style={{ fontSize: 13, color: '#5E6E85' }}>Autenticación activa</span></div>
            <div className="flex items-center gap-3 mt-2"><Dot /><span style={{ fontSize: 13, color: '#5E6E85' }}>Sesión activa</span></div>
            {p.kind === 'perito' && <Link href="/crm/profile" className="inline-block mt-4" style={{ fontSize: 13, color: '#1D4ED8', fontWeight: 500 }}>Datos bancarios y hoja de vida →</Link>}
          </div>
        </Card>
      </div>
      {pwd && <PasswordCard endpoint={pwdEndpoint} onClose={() => setPwd(false)} onDone={() => { setPwd(false); flash('Contraseña actualizada correctamente'); }} />}
    </>
  );
}
