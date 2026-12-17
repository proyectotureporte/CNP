'use client';

import { useEffect, useState } from 'react';
import { ClientAccessPanel, type PortalAccess } from './ClientAccess';
import { Avatar, Btn, Card, EmptyState, PageHeader, SectionLabel, TD, THead, TRow } from './kit';

// Usuarios de empresa (prototipo CompanyUsersView): quién accede a los casos de la organización y quién es el
// usuario responsable de cada caso. Solo el administrador de la cuenta crea usuarios y gestiona accesos.

interface TeamUser { id: string; name: string; email: string; role: string; cases: number; status: string; isMe: boolean }
interface TeamCase { id: string; code: string | null; title: string; responsibleId: string | null }
interface Team { clientName: string; isAdmin: boolean; users: TeamUser[]; cases: TeamCase[] }

const fieldStyle = { border: '1px solid #E4E8F0', borderRadius: 8, padding: '10px 12px', fontSize: 13, color: '#0F1923', outline: 'none', background: '#F8FAFC' } as const;

export default function EmpresaView() {
  const [team, setTeam] = useState<Team | null>(null);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [managing, setManaging] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void fetch('/api/panel/empresa').then(r => r.json()).then(j => { if (!alive) return; if (j.success) setTeam(j.data); else setError(j.error || 'No fue posible cargar los usuarios'); })
      .catch(() => { if (alive) setError('No fue posible cargar los usuarios'); });
    return () => { alive = false; };
  }, []);

  /** Llama a la API; devuelve el mensaje de error o null si salió bien. */
  async function request(method: 'POST' | 'PATCH', body: Record<string, unknown>, done?: string): Promise<string | null> {
    try {
      const res = await fetch('/api/panel/empresa', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.success) return j.error || 'No fue posible completar la acción';
      setTeam(j.data);
      const text = j.emailSent === false ? 'La cuenta quedó lista, pero el correo no pudo enviarse. Intente reenviar la invitación.' : done;
      if (text) { setNotice(text); setTimeout(() => setNotice(''), 6000); }
      return null;
    } catch { return 'Error de conexión. Intente nuevamente.'; }
  }
  async function call(method: 'POST' | 'PATCH', body: Record<string, unknown>, key: string, done?: string): Promise<boolean> {
    setBusy(key); setError('');
    const err = await request(method, body, done);
    setBusy('');
    if (err) setError(err);
    return !err;
  }
  async function callInModal(body: Record<string, unknown>, done: string): Promise<string | null> {
    const err = await request('PATCH', body, done);
    if (!err) setManaging(null);
    return err;
  }

  if (!team) return error ? <p role="alert" style={{ color: '#B91C1C', fontSize: 13 }}>{error}</p> : <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>;

  const active = team.users.filter(u => u.status === 'Activo').length;
  const pending = team.users.filter(u => u.status === 'Invitación pendiente').length;
  const stats = [
    { value: team.users.length, label: 'Usuarios registrados', color: '#0F2D6E' },
    { value: active, label: 'Con acceso activo', color: '#16A34A' },
    { value: pending, label: 'Invitaciones pendientes', color: '#D97706' },
  ];
  const assignable = team.users.filter(u => u.status !== 'Acceso suspendido');

  return (
    <>
      <PageHeader title="Usuarios de empresa" subtitle={`${team.clientName} · Administre quién accede a los casos de su organización`}
        action={team.isAdmin ? <Btn onClick={() => setShowForm(c => !c)}>+ Crear usuario</Btn> : undefined} />

      {notice && <p role="status" style={{ fontSize: 13, fontWeight: 600, color: '#15803D', marginBottom: 12 }}>{notice}</p>}
      {error && <p role="alert" style={{ fontSize: 13, color: '#B91C1C', marginBottom: 12 }}>{error}</p>}

      <div className="grid grid-cols-3 gap-4 mb-6">
        {stats.map(s => (
          <Card key={s.label} className="p-5">
            <p style={{ fontSize: 30, fontWeight: 850, color: s.color, lineHeight: 1 }}>{s.value}</p>
            <p style={{ fontSize: 12, color: '#5E6E85', marginTop: 7 }}>{s.label}</p>
          </Card>
        ))}
      </div>

      {showForm && team.isAdmin && (
        <Card className="p-5 mb-5" style={{ border: '1px solid #BFDBFE' }}>
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <SectionLabel>Nuevo usuario de empresa</SectionLabel>
              <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 5 }}>El usuario recibirá una invitación para ingresar al portal y podrá ser asignado a casos.</p>
            </div>
            <button onClick={() => setShowForm(false)} aria-label="Cerrar" style={{ background: 'none', border: 'none', color: '#9BAAB8', fontSize: 18, cursor: 'pointer' }}>×</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Nombre completo" style={fieldStyle} />
            <input value={email} onChange={e => setEmail(e.target.value)} type="email" placeholder="Correo corporativo" style={fieldStyle} />
          </div>
          <div className="flex justify-end mt-4">
            <Btn disabled={busy === 'new' || !name.trim() || !email.trim()} onClick={async () => { if (await call('POST', { name, email }, 'new', 'Usuario creado: se envió la invitación por correo.')) { setName(''); setEmail(''); setShowForm(false); } }}>
              {busy === 'new' ? 'Creando…' : 'Crear y enviar invitación'}
            </Btn>
          </div>
        </Card>
      )}

      <Card className="overflow-hidden">
        <table className="w-full">
          <THead cols={['Usuario', 'Rol', 'Casos asignados', 'Estado', 'Acción']} />
          <tbody>
            {team.users.map((u, i) => {
              const suspended = u.status === 'Acceso suspendido';
              const ok = u.status === 'Activo';
              return (
                <TRow key={u.id} last={i === team.users.length - 1}>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <Avatar name={u.name} size={36} />
                      <div>
                        <p style={{ fontSize: 13.5, fontWeight: 700, color: '#0F1923' }}>{u.name}{u.isMe && <span style={{ fontWeight: 500, color: '#9BAAB8' }}> (usted)</span>}</p>
                        <p style={{ fontSize: 11.5, color: '#9BAAB8', marginTop: 2 }}>{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <TD>{u.role}</TD>
                  <TD>{u.cases}</TD>
                  <td className="px-5 py-4">
                    <span className="rounded-md" style={{ fontSize: 11, fontWeight: 650, color: ok ? '#15803D' : suspended ? '#B91C1C' : '#B45309', background: ok ? '#DCFCE7' : suspended ? '#FEE2E2' : '#FEF3C7', padding: '4px 8px' }}>{u.status}</span>
                  </td>
                  <td className="px-5 py-4">
                    {team.isAdmin && !u.isMe && (
                      <button onClick={() => setManaging(u.id)}
                        style={{ background: 'none', border: 'none', color: '#1D4ED8', fontSize: 12, fontWeight: 650, cursor: 'pointer' }}>
                        {u.status === 'Invitación pendiente' ? 'Reenviar invitación' : 'Gestionar acceso'}
                      </button>
                    )}
                  </td>
                </TRow>
              );
            })}
          </tbody>
        </table>
      </Card>

      {(() => {
        const u = team.users.find(x => x.id === managing);
        if (!u) return null;
        const access: PortalAccess = u.status === 'Activo' ? 'active' : u.status === 'Invitación pendiente' ? 'pending' : 'none';
        const suspended = u.status === 'Acceso suspendido';
        return (
          <ClientAccessPanel title="Acceso al portal de la empresa" name={u.name} initialEmail={u.email} status={access} fixedEmail
            linkedNote="El usuario está vinculado a la empresa y a sus expedientes. Al enviar un nuevo acceso se genera una contraseña temporal y la anterior deja de servir."
            submitLabel={suspended ? 'Restablecer acceso' : undefined} onClose={() => setManaging(null)}
            onSubmit={() => callInModal({ action: suspended ? 'restore' : 'resend', userId: u.id }, suspended ? 'Acceso restablecido.' : 'Nuevo acceso enviado por correo.')}
            extra={suspended ? [] : [{ label: 'Suspender acceso', tone: 'danger', onRun: () => callInModal({ action: 'suspend', userId: u.id }, 'Acceso suspendido.') }]} />
        );
      })()}

      <div className="mt-6">
        <SectionLabel>Usuario responsable por caso</SectionLabel>
        {team.cases.length === 0 ? (
          <div className="mt-3"><EmptyState title="Sin casos" subtitle="Cuando la empresa tenga casos podrá asignar un usuario responsable a cada uno." /></div>
        ) : (
          <Card className="overflow-hidden mt-3">
            <table className="w-full">
              <THead cols={['Caso', 'Usuario responsable']} />
              <tbody>
                {team.cases.map((c, i) => (
                  <TRow key={c.id} last={i === team.cases.length - 1}>
                    <td className="px-5 py-3.5">
                      <p className="font-mono-cnp" style={{ fontSize: 11, color: '#9BAAB8' }}>{c.code ?? c.id}</p>
                      <p style={{ fontSize: 13.5, fontWeight: 600, color: '#0F1923' }}>{c.title}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      {team.isAdmin ? (
                        <select value={c.responsibleId ?? ''} disabled={busy === c.id} aria-label={`Responsable de ${c.code ?? c.title}`}
                          onChange={e => void call('PATCH', { action: 'responsible', caseId: c.id, userId: e.target.value }, c.id)} style={{ ...fieldStyle, padding: '7px 12px', color: '#5E6E85', cursor: 'pointer' }}>
                          <option value="">Sin asignar</option>
                          {assignable.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                        </select>
                      ) : <span style={{ fontSize: 13, color: '#0F1923' }}>{team.users.find(u => u.id === c.responsibleId)?.name ?? 'Sin asignar'}</span>}
                    </td>
                  </TRow>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </>
  );
}
