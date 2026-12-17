'use client';

import { useEffect, useState } from 'react';
import { Btn, Card, SectionLabel } from './kit';

// Acceso del cliente al portal (prototipo «CRM CNP | PERITUS»: ClientAccessBadge, ClientAccessPanel y el botón
// «Gestionar acceso» / «Dar acceso al cliente»), conectado al sistema real.

export type PortalAccess = 'active' | 'pending' | 'none';

export function ClientAccessBadge({ status }: { status: PortalAccess }) {
  const config = {
    active: { label: 'Cliente con acceso', color: '#15803D', background: '#DCFCE7' },
    pending: { label: 'Invitación pendiente', color: '#B45309', background: '#FEF3C7' },
    none: { label: 'Cliente sin acceso', color: '#64748B', background: '#F1F5F9' },
  }[status];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md"
      style={{ fontSize: 11, fontWeight: 600, color: config.color, background: config.background, padding: '3px 8px' }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: config.color }} />
      {config.label}
    </span>
  );
}

export interface PanelAction { label: string; onRun: () => Promise<string | null>; tone?: 'danger' }

/** Modal del prototipo. `fixedEmail` = usuario ya existente (no se edita el correo); `extra` = acciones adicionales. */
export function ClientAccessPanel({ title = 'Acceso al portal del cliente', name, initialEmail, status, fixedEmail = false, linkedNote, submitLabel, onClose, onSubmit, extra = [] }: {
  title?: string; name: string; initialEmail: string; status: PortalAccess; fixedEmail?: boolean; linkedNote?: string; submitLabel?: string;
  onClose: () => void; onSubmit: (email: string) => Promise<string | null>; extra?: PanelAction[];
}) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const missingEmail = !email.trim();
  const label = submitLabel ?? (status === 'pending' ? 'Reenviar invitación' : status === 'active' ? 'Enviar nuevo acceso' : 'Crear acceso y enviar');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function run(fn: () => Promise<string | null>) {
    setBusy(true); setError('');
    const err = await fn().catch(() => 'Error de conexión. Intente nuevamente.');
    setBusy(false);
    if (err) setError(err);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6" style={{ background: 'rgba(13,27,46,0.48)' }} role="dialog" aria-modal="true" aria-label={title}>
      <Card className="w-full overflow-hidden" style={{ maxWidth: 520 }}>
        <div className="px-6 py-5 flex items-start justify-between gap-4" style={{ borderBottom: '1px solid #EEF1F6' }}>
          <div>
            <SectionLabel>{title}</SectionLabel>
            <p style={{ fontSize: 18, fontWeight: 700, color: '#0F1923', marginTop: 5 }}>{name}</p>
            <div className="mt-2"><ClientAccessBadge status={status} /></div>
          </div>
          <button onClick={onClose} aria-label="Cerrar" style={{ background: 'none', border: 'none', color: '#9BAAB8', cursor: 'pointer', fontSize: 18 }}>×</button>
        </div>
        <div className="p-6">
          <div className="rounded-lg p-4 mb-5 flex items-start gap-3" style={{ background: '#F8FAFC', border: '1px solid #E4E8F0' }}>
            <div className="rounded-full flex items-center justify-center flex-shrink-0" style={{ width: 24, height: 24, background: '#EEF3FD', color: '#1D4ED8', fontSize: 12, fontWeight: 700 }}>i</div>
            <p style={{ fontSize: 12.5, color: '#5E6E85', lineHeight: 1.55 }}>
              {linkedNote ?? 'El usuario se creará vinculado a esta ficha y a sus expedientes. El sistema no permite crear accesos de cliente sin una ficha asociada.'}
            </p>
          </div>
          <label htmlFor="access-email" style={{ display: 'block', fontSize: 11.5, fontWeight: 600, color: '#5E6E85', marginBottom: 6 }}>
            Correo electrónico del cliente *
          </label>
          <input id="access-email" value={email} onChange={e => setEmail(e.target.value)} type="email" readOnly={fixedEmail}
            placeholder="nombre@empresa.com"
            style={{ width: '100%', border: `1px solid ${missingEmail ? '#F59E0B' : '#E4E8F0'}`, borderRadius: 8, padding: '10px 12px', fontSize: 13.5, color: '#0F1923', outline: 'none', background: '#F8FAFC' }} />
          {missingEmail && <p style={{ fontSize: 11.5, color: '#B45309', marginTop: 6 }}>El correo es obligatorio antes de otorgar acceso.</p>}
          <div className="mt-5 rounded-lg p-4" style={{ background: '#F0FDF4', border: '1px solid #BBF7D0' }}>
            <div className="flex items-center gap-2">
              <svg width="14" height="11" viewBox="0 0 14 11" fill="none"><path d="M1 5.5L5 9.5L13 1.5" stroke="#16A34A" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: '#15803D' }}>Ficha vinculada correctamente</span>
            </div>
            <p style={{ fontSize: 11.5, color: '#5E6E85', marginTop: 5 }}>La invitación quedará asociada al cliente y no generará usuarios huérfanos.</p>
          </div>
          {error && <p role="alert" style={{ fontSize: 12.5, color: '#B91C1C', marginTop: 14 }}>{error}</p>}
          <div className="flex gap-3 mt-6">
            <Btn variant="secondary" onClick={onClose} style={{ flex: 1 }}>Cancelar</Btn>
            <Btn disabled={busy || missingEmail} onClick={() => void run(() => onSubmit(email))} style={{ flex: 1, opacity: missingEmail ? 0.45 : 1 }}>
              {busy ? 'Enviando…' : label}
            </Btn>
          </div>
          {extra.length > 0 && (
            <div className="mt-4 pt-4 flex flex-col gap-2" style={{ borderTop: '1px solid #EEF1F6' }}>
              {extra.map(a => (
                <button key={a.label} disabled={busy} onClick={() => void run(a.onRun)}
                  style={{ fontSize: 13, fontWeight: 600, color: a.tone === 'danger' ? '#B91C1C' : '#1D4ED8', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0 }}>
                  {a.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

/** Insignia + botón de la ficha del cliente (encabezado del caso y lista de clientes). */
export function ClientAccessControl({ clientId, clientName, initial, compact = false, onChange }: {
  clientId: string; clientName: string; initial?: PortalAccess; compact?: boolean; onChange?: (s: PortalAccess) => void;
}) {
  const [status, setStatus] = useState<PortalAccess | null>(initial ?? null);
  const [email, setEmail] = useState('');
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let alive = true;
    void fetch(`/api/clients/${clientId}/access`).then(r => r.json()).then(j => { if (alive && j.success) { setStatus(j.data.status); setEmail(j.data.email); } }).catch(() => {});
    return () => { alive = false; };
  }, [clientId]);

  if (!status) return null;

  async function submit(mail: string): Promise<string | null> {
    const res = await fetch(`/api/clients/${clientId}/access`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: mail }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.success) return j.error || 'No fue posible otorgar el acceso';
    setStatus('pending'); setEmail(mail); onChange?.('pending'); setOpen(false);
    setNotice(j.data.emailSent ? 'Invitación enviada por correo.' : 'Acceso creado, pero el correo no pudo enviarse. Intente reenviar la invitación.');
    setTimeout(() => setNotice(''), 6000);
    return null;
  }

  return (
    <>
      <div className="flex items-center gap-2 flex-wrap">
        <ClientAccessBadge status={status} />
        <Btn onClick={() => setOpen(true)} style={compact ? { padding: '4px 12px', fontSize: 12 } : undefined}>
          {status === 'active' ? 'Gestionar acceso' : 'Dar acceso al cliente'}
        </Btn>
      </div>
      {notice && <p role="status" style={{ fontSize: 12, color: notice.startsWith('Invitación') ? '#15803D' : '#B45309', marginTop: 6 }}>{notice}</p>}
      {open && <ClientAccessPanel name={clientName} initialEmail={email} status={status} onClose={() => setOpen(false)} onSubmit={submit} />}
    </>
  );
}
