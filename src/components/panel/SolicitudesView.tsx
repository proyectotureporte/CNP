'use client';

import { useCallback, useEffect, useState } from 'react';
import { Btn, Card, EmptyState, PageHeader, Pill, fileDate } from './kit';
import { STATUS_PILL, type Req } from './ServiciosView';

// Solicitudes de servicio (equipo CNP): mensajes de contacto y consultas con un experto enviados desde «Servicios CNP».

interface Row extends Req { userName: string; userRole: string }

const FILTERS = [{ id: '', label: 'Todas' }, { id: 'nueva', label: 'Nuevas' }, { id: 'en_gestion', label: 'En gestión' }, { id: 'respondida', label: 'Respondidas' }];

export default function SolicitudesView() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const json = await fetch(`/api/panel/solicitudes?status=${filter}`).then(r => r.json()).catch(() => null);
    setRows(json?.success ? json.data : []);
  }, [filter]);
  useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load]);

  async function patch(id: string, body: { status?: string; response?: string }) {
    setBusy(true); setError('');
    const res = await fetch(`/api/panel/solicitudes/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo guardar'); return; }
    setReply(''); await load();
  }

  return (
    <>
      <PageHeader title="Solicitudes de servicio" subtitle="Mensajes y consultas con un experto que envían los abogados desde «Servicios CNP»" />
      <div className="flex gap-1.5 mb-5 flex-wrap">
        {FILTERS.map(f => (
          <button key={f.id} onClick={() => setFilter(f.id)}
            style={{ fontSize: 12, fontWeight: 500, padding: '6px 12px', borderRadius: 8, cursor: 'pointer', background: filter === f.id ? '#0F2D6E' : 'white', color: filter === f.id ? 'white' : '#5E6E85', border: `1px solid ${filter === f.id ? '#0F2D6E' : '#E4E8F0'}` }}>{f.label}</button>
        ))}
      </div>
      {error && <p role="alert" style={{ color: '#B91C1C', fontSize: 13, marginBottom: 12 }}>{error}</p>}
      {!rows && <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>}
      {rows && rows.length === 0 && <EmptyState title="Sin solicitudes" subtitle="Cuando un abogado escriba a CNP o pida una consulta aparecerá aquí." />}
      <div className="flex flex-col gap-3">
        {(rows ?? []).map(r => {
          const pill = STATUS_PILL[r.status];
          const expanded = open === r.id;
          return (
            <Card key={r.id} className="p-5">
              <div className="flex items-start justify-between gap-4 cursor-pointer" onClick={() => { setOpen(expanded ? null : r.id); setReply(''); }}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className="font-mono-cnp" style={{ fontSize: 11, color: '#9BAAB8' }}>{r.code}</span>
                    <Pill bg={r.kind === 'consulta' ? '#EDE9FE' : '#EEF3FD'} fg={r.kind === 'consulta' ? '#6D28D9' : '#1D4ED8'}>{r.kind === 'consulta' ? 'Consulta con experto' : 'Contacto'}</Pill>
                    <Pill bg={pill.bg} fg={pill.fg}>{r.status === 'nueva' ? 'Nueva' : pill.text}</Pill>
                    {r.urgency === 'Prioritaria' && <Pill bg="#FEE2E2" fg="#B91C1C">Prioritaria</Pill>}
                  </div>
                  <p style={{ fontSize: 14.5, fontWeight: 700, color: '#0F1923' }}>{r.subject ?? r.topic}</p>
                  <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 2 }}>{r.userName} · {r.kind === 'consulta' ? `${r.topic} · ${r.tier === 'especializada' ? 'Especializada' : 'Express'}${r.price ? ` · $${r.price.toLocaleString('es-CO')}` : ''}` : r.topic}</p>
                </div>
                <span className="font-mono-cnp flex-shrink-0" style={{ fontSize: 11.5, color: '#9BAAB8' }}>{fileDate(r.createdAt)}</span>
              </div>
              {expanded && (
                <div className="mt-4 pt-4" style={{ borderTop: '1px solid #EEF1F6' }}>
                  <p style={{ fontSize: 13.5, color: '#0F1923', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{r.body}</p>
                  {r.response && (
                    <div className="rounded-lg mt-3" style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '10px 14px' }}>
                      <p style={{ fontSize: 11.5, fontWeight: 600, color: '#15803D' }}>Respondida por {r.respondedByName}{r.respondedAt ? ` · ${fileDate(r.respondedAt)}` : ''}</p>
                      <p style={{ fontSize: 13, color: '#0F1923', marginTop: 3, whiteSpace: 'pre-wrap' }}>{r.response}</p>
                    </div>
                  )}
                  <textarea value={reply} onChange={e => setReply(e.target.value)} rows={4} placeholder={r.response ? 'Enviar una nueva respuesta…' : 'Escriba la respuesta para el abogado…'}
                    style={{ width: '100%', border: '1.5px solid #E4E8F0', borderRadius: 9, padding: '10px 12px', background: '#F8FAFC', color: '#0F1923', fontFamily: 'inherit', marginTop: 12, resize: 'vertical', outline: 'none' }} />
                  <div className="flex items-center justify-between gap-3 mt-3 flex-wrap">
                    <span style={{ fontSize: 12, color: '#9BAAB8' }}>El abogado recibe la respuesta en la plataforma y por correo.</span>
                    <div className="flex gap-2">
                      {r.status === 'nueva' && <Btn variant="secondary" disabled={busy} onClick={() => void patch(r.id, { status: 'en_gestion' })}>Marcar en gestión</Btn>}
                      <Btn disabled={busy || reply.trim().length < 2} onClick={() => void patch(r.id, { response: reply })}>Enviar respuesta</Btn>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}
