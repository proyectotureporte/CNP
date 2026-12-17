'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { CASE_DOCUMENT_MAX_SIZE_BYTES, CASE_DOCUMENT_MAX_SIZE_MB } from '@/lib/files/uploadLimits';
import { usePusher } from '@/hooks/usePusher';
import { Avatar, Btn, EmptyState } from './kit';

// Mensajes (prototipo «CRM CNP | PERITUS», MensajesView): lista de conversaciones a la izquierda y chat a la derecha.
// Cada conversación es el hilo de un caso (Comercial–Perito o Comercial–Cliente); cliente y perito nunca hablan entre sí.

interface Conversation {
  caseId: string; caseCode: string | null; title: string; audience: 'juridico_perito' | 'juridico_cliente'; from: string;
  lastBody: string | null; lastAt: string | null; unread: number; canSend: boolean;
}
interface Message { _id: string; _createdAt: string; senderId: string | null; senderName: string; body: string; attachmentName?: string | null; attachmentDownloadUrl?: string }

const key = (c: Conversation) => `${c.caseId}|${c.audience}`;

/** «Hoy 10:14», «Ayer 14:30» o «22 sep», como en el prototipo. */
function stamp(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso); const now = new Date();
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const hm = d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false });
  const diff = Math.round((day(now) - day(d)) / 86400000);
  if (diff === 0) return `Hoy ${hm}`;
  if (diff === 1) return `Ayer ${hm}`;
  return `${String(d.getDate()).padStart(2, '0')} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][d.getMonth()]}`;
}

export default function MensajesView() {
  const { user } = useAuth();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const staff = Boolean(user && (user.allRoles || user.role === 'comercial_juridico'));

  const loadList = useCallback(async () => {
    const res = await fetch('/api/panel/mensajes');
    const json = await res.json();
    if (json.success) { setConvs(json.data); setActive(cur => cur ?? (json.data[0] ? key(json.data[0]) : null)); }
    setLoaded(true);
  }, []);
  useEffect(() => { const t = setTimeout(() => void loadList(), 0); return () => clearTimeout(t); }, [loadList]);

  const conv = useMemo(() => convs.find(c => key(c) === active) ?? null, [convs, active]);

  const loadThread = useCallback(async (c: Conversation) => {
    const res = await fetch(`/api/cases/${c.caseId}/messages?audience=${c.audience}`);
    const json = await res.json();
    if (json.success) {
      setMessages(json.data);
      void fetch('/api/panel/mensajes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ caseId: c.caseId, audience: c.audience }) })
        .then(() => { setConvs(list => list.map(x => (key(x) === key(c) ? { ...x, unread: 0 } : x))); window.dispatchEvent(new Event('panel-counts')); });
    } else setMessages([]);
  }, []);
  useEffect(() => { if (conv) { const t = setTimeout(() => void loadThread(conv), 0); return () => clearTimeout(t); } }, [conv?.caseId, conv?.audience]); // eslint-disable-line react-hooks/exhaustive-deps
  usePusher(['message:created'], (_e, data) => {
    void loadList();
    if (conv && data.caseId === conv.caseId && data.audience === conv.audience) void loadThread(conv);
  });
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [messages.length, active]);

  async function send() {
    if (!conv || (!draft.trim() && !file) || sending) return;
    setSending(true); setError('');
    const form = new FormData(); form.append('audience', conv.audience); form.append('body', draft.trim() || `Adjunto: ${file?.name ?? ''}`);
    if (file) form.append('attachment', file);
    let res: Response;
    try { res = await fetch(`/api/cases/${conv.caseId}/messages`, { method: 'POST', body: form }); }
    catch { setSending(false); setError('Error de conexión. Intente nuevamente.'); return; }
    const json = await res.json().catch(() => ({}));
    setSending(false);
    if (!res.ok || !json.success) { setError(json.error || (res.status === 413 ? `El adjunto supera ${CASE_DOCUMENT_MAX_SIZE_MB} MB` : 'No se pudo enviar el mensaje')); return; }
    setDraft(''); setFile(null); await loadThread(conv); void loadList();
  }

  const q = search.trim().toLowerCase();
  const visible = convs.filter(c => !q || c.from.toLowerCase().includes(q) || (c.caseCode ?? '').toLowerCase().includes(q) || c.title.toLowerCase().includes(q));
  const mine = (m: Message) => Boolean(user && m.senderId === user.sub);

  return (
    <div className="flex overflow-hidden h-[calc(100vh-49px)] lg:h-screen" style={{ margin: '-28px -32px', background: '#F4F6FA' }}>
      <div style={{ width: 300, flexShrink: 0, borderRight: '1px solid #E4E8F0', background: 'white', display: 'flex', flexDirection: 'column' }}>
        <div className="px-5 pt-5 pb-3" style={{ borderBottom: '1px solid #EEF1F6' }}>
          <p style={{ fontSize: 16, fontWeight: 700, color: '#0F1923' }}>Mensajes</p>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar conversación…"
            style={{ width: '100%', border: '1px solid #E4E8F0', borderRadius: 8, padding: '6px 10px', fontSize: 12.5, marginTop: 10, outline: 'none', background: '#F8FAFC', color: '#0F1923' }} />
        </div>
        <div className="overflow-y-auto flex-1">
          {loaded && visible.length === 0 && <p style={{ fontSize: 12.5, color: '#9BAAB8', padding: '20px' }}>{convs.length ? 'Sin resultados.' : 'Aún no tiene conversaciones.'}</p>}
          {visible.map(m => (
            <button key={key(m)} onClick={() => setActive(key(m))} className="w-full text-left px-4 py-3.5"
              style={{ borderBottom: '1px solid #F4F6FA', background: active === key(m) ? '#EEF3FD' : 'transparent', cursor: 'pointer', border: 'none', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: '#F4F6FA' }}>
              <div className="flex items-start gap-3">
                <Avatar name={m.from} size={36} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span style={{ fontSize: 13, fontWeight: m.unread ? 700 : 500, color: '#0F1923' }}>{m.from}</span>
                    <span className="font-mono-cnp flex-shrink-0" style={{ fontSize: 10.5, color: '#9BAAB8' }}>{stamp(m.lastAt)}</span>
                  </div>
                  <p style={{ fontSize: 12, color: '#9BAAB8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 2 }}>{m.lastBody ?? 'Sin mensajes todavía'}</p>
                  <p style={{ fontSize: 11, color: '#CBD5E1', marginTop: 1 }}>{m.caseCode ?? m.title}{staff ? ` · ${m.audience === 'juridico_perito' ? 'Perito' : 'Cliente'}` : ''}</p>
                </div>
                {m.unread > 0 && (
                  <div style={{ width: 18, height: 18, borderRadius: '50%', background: '#1D4ED8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: 'white', flexShrink: 0 }}>{m.unread}</div>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden bg-white">
        {!conv ? (
          <EmptyState title="Sin conversaciones" subtitle="Cuando haya un mensaje en alguno de sus casos aparecerá aquí." />
        ) : (
          <>
            <div className="px-6 py-4 flex items-center gap-3" style={{ borderBottom: '1px solid #EEF1F6' }}>
              <Avatar name={conv.from} size={38} />
              <div>
                <p style={{ fontSize: 14, fontWeight: 700, color: '#0F1923' }}>{conv.from}</p>
                <p style={{ fontSize: 12, color: '#9BAAB8' }}>{conv.caseCode ?? conv.title}</p>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-3">
              {messages.length === 0 && <p style={{ fontSize: 13, color: '#9BAAB8' }}>Aún no hay mensajes en esta conversación.</p>}
              {messages.map(msg => (
                <div key={msg._id} className={`flex ${mine(msg) ? 'justify-end' : 'justify-start'}`}>
                  {!mine(msg) && <Avatar name={msg.senderName || conv.from} size={28} />}
                  <div style={{
                    background: mine(msg) ? '#0F2D6E' : '#F4F6FA', color: mine(msg) ? 'white' : '#0F1923',
                    borderRadius: mine(msg) ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
                    padding: '10px 14px', maxWidth: '68%', fontSize: 13.5, lineHeight: 1.55, marginLeft: mine(msg) ? 0 : 8, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                  }}>
                    {msg.body}
                    {msg.attachmentName && msg.attachmentDownloadUrl && (
                      <a href={msg.attachmentDownloadUrl} style={{ display: 'block', marginTop: 6, fontSize: 12, fontWeight: 600, color: mine(msg) ? '#BFDBFE' : '#1D4ED8' }}>Adjunto: {msg.attachmentName}</a>
                    )}
                  </div>
                </div>
              ))}
              <div ref={bottom} />
            </div>
            <div className="px-6 py-4" style={{ borderTop: '1px solid #EEF1F6' }}>
              {error && <p style={{ fontSize: 12, color: '#B91C1C', marginBottom: 8 }}>{error}</p>}
              {file && (
                <div className="flex items-center gap-2 mb-2" style={{ fontSize: 12.5, color: '#5E6E85' }}>
                  <span className="truncate" style={{ maxWidth: 360 }}>Adjunto: {file.name}</span>
                  <button type="button" onClick={() => setFile(null)} aria-label="Quitar adjunto" style={{ border: 'none', background: 'none', color: '#9BAAB8', cursor: 'pointer', fontSize: 16, lineHeight: 1 }}>×</button>
                </div>
              )}
              <div className="flex gap-3">
                <input ref={fileRef} type="file" className="sr-only" onChange={e => { const f = e.target.files?.[0] ?? null; e.target.value = ''; if (f && f.size > CASE_DOCUMENT_MAX_SIZE_BYTES) { setError(`El adjunto supera ${CASE_DOCUMENT_MAX_SIZE_MB} MB`); return; } setError(''); setFile(f); }} />
                <button type="button" disabled={!conv.canSend} onClick={() => fileRef.current?.click()} aria-label="Adjuntar archivo" title="Adjuntar archivo (hasta 50 MB)"
                  style={{ border: '1px solid #E4E8F0', borderRadius: 8, background: '#F8FAFC', color: '#5E6E85', width: 44, cursor: conv.canSend ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M13 7.5l-5 5a3 3 0 01-4.2-4.2l5.3-5.3a2 2 0 112.8 2.8L6.7 11.2a1 1 0 01-1.4-1.4L10 5.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
                <input value={draft} onChange={e => setDraft(e.target.value)} disabled={!conv.canSend}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
                  placeholder={conv.canSend ? 'Escriba un mensaje…' : 'El caso aún no tiene un Comercial Jurídico asignado'}
                  style={{ flex: 1, border: '1px solid #E4E8F0', borderRadius: 8, padding: '10px 14px', fontSize: 13.5, outline: 'none', background: '#F8FAFC', color: '#0F1923' }}
                  onFocus={e => (e.currentTarget.style.borderColor = '#0F2D6E')} onBlur={e => (e.currentTarget.style.borderColor = '#E4E8F0')} />
                <Btn onClick={() => void send()} disabled={!conv.canSend || sending || (!draft.trim() && !file)}>Enviar</Btn>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
