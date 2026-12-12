'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DM_Sans } from 'next/font/google';
import { usePusher } from '@/hooks/usePusher';
import type { WhatsappLeadEvent, WhatsappLeadNote, WhatsappMessage } from '@/lib/types';
import s from '@/components/mensajeria/mensajeria.module.css';
import { TopBar, type MeInfo } from '@/components/mensajeria/TopBar';
import { InboxPanel } from '@/components/mensajeria/InboxPanel';
import { ConversationPanel } from '@/components/mensajeria/ConversationPanel';
import { ContactPanel } from '@/components/mensajeria/ContactPanel';
import { CreateCrmDialog, DiscardDialog } from '@/components/mensajeria/Dialogs';
import {
  leadService,
  type Advisor, type Brand, type Counts, type InboxLead, type LineStates, type Stage,
} from '@/components/mensajeria/helpers';

const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], display: 'swap', variable: '--font-dm-sans' });

const EMPTY_COUNTS: Counts = {
  CNP: { chats: 0, unread: 0, calificados: 0, en_cotizacion: 0, descartados: 0 },
  Peritus: { chats: 0, unread: 0, calificados: 0, en_cotizacion: 0, descartados: 0 },
};

const STAGE_TO_STATUS: Record<Stage, string> = { calificados: 'completado', en_cotizacion: 'en_cotizacion', descartados: 'descartado' };

export default function MensajesPage() {
  const [brand, setBrand] = useState<Brand>('CNP');
  const [stage, setStage] = useState<Stage>('calificados');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [leads, setLeads] = useState<InboxLead[]>([]);
  const [counts, setCounts] = useState<Counts>(EMPTY_COUNTS);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<InboxLead | null>(null);
  const [messages, setMessages] = useState<WhatsappMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [notes, setNotes] = useState<WhatsappLeadNote[]>([]);
  const [events, setEvents] = useState<WhatsappLeadEvent[]>([]);
  const [lines, setLines] = useState<LineStates | null>(null);
  const [lineSince, setLineSince] = useState<Record<string, string>>({});
  const [advisors, setAdvisors] = useState<Advisor[]>([]);
  const [me, setMe] = useState<MeInfo | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [fichaOpen, setFichaOpen] = useState(true);
  const [mobileChat, setMobileChat] = useState(false);
  const [crmFor, setCrmFor] = useState<InboxLead | null>(null);
  const [discardFor, setDiscardFor] = useState<InboxLead | null>(null);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const initialPicked = useRef(false);
  const selectedRef = useRef<InboxLead | null>(null);
  selectedRef.current = selected;

  const notify = useCallback((text: string, error = false) => {
    setToast({ text, error });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  // ── Datos base ────────────────────────────────────────────────
  useEffect(() => {
    if (window.innerWidth <= 1180) setFichaOpen(false);
    fetch('/api/auth/me').then((r) => r.json()).then((d) => { if (d.success) setMe(d.data); }).catch(() => {});
    fetch('/api/whatsapp/advisors').then((r) => r.json()).then((d) => { if (d.success) setAdvisors(d.data); }).catch(() => {});
  }, []);

  // Estado de conexión de los dos números (Evolution API); se revisa cada minuto.
  useEffect(() => {
    let alive = true;
    const check = () => fetch('/api/whatsapp/status').then((r) => r.json()).then((d) => {
      if (!alive || !d.success) return;
      const next = d.data as LineStates;
      setLines(next);
      setLineSince((prev) => {
        const out = { ...prev };
        (['CNP', 'Peritus'] as const).forEach((b) => {
          if (next[b] === 'close' || next[b] === 'connecting') { if (!out[b]) out[b] = new Date().toISOString(); } else delete out[b];
        });
        return out;
      });
    }).catch(() => {});
    check();
    const t = window.setInterval(check, 60000);
    return () => { alive = false; window.clearInterval(t); };
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(search.trim()), 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const fetchLeads = useCallback(async () => {
    try {
      const sp = new URLSearchParams({ brand, stage });
      if (debounced) sp.set('search', debounced);
      const res = await fetch(`/api/whatsapp/leads?${sp}`);
      const data = await res.json();
      if (data.success) {
        setLeads(data.data);
        setCounts(data.counts);
        const cur = selectedRef.current;
        if (cur) {
          const fresh = (data.data as InboxLead[]).find((l) => l._id === cur._id);
          if (fresh) setSelected(fresh);
        }
      }
    } catch {
      console.error('Error fetching leads');
    } finally {
      setLoading(false);
    }
  }, [brand, stage, debounced]);

  useEffect(() => { setLoading(true); fetchLeads(); }, [fetchLeads]);

  // La primera vez abre la marca que tenga mensajes sin leer (o la que tenga chats).
  useEffect(() => {
    if (initialPicked.current) return;
    const c = counts;
    if (c.CNP.chats + c.Peritus.chats === 0) return;
    initialPicked.current = true;
    if (c.CNP.unread === 0 && (c.Peritus.unread > 0 || c.CNP.chats === 0)) setBrand('Peritus');
  }, [counts]);

  const fetchMessages = useCallback(async (leadId: string, quiet = false) => {
    if (!quiet) setLoadingMessages(true);
    try {
      const [m, n, e] = await Promise.all([
        fetch(`/api/whatsapp/leads/${leadId}/messages`).then((r) => r.json()),
        fetch(`/api/whatsapp/leads/${leadId}/notes`).then((r) => r.json()),
        fetch(`/api/whatsapp/leads/${leadId}/events`).then((r) => r.json()),
      ]);
      if (selectedRef.current?._id !== leadId) return;
      if (m.success) setMessages(m.data);
      if (n.success) setNotes(n.data);
      if (e.success) setEvents(e.data);
    } catch {
      console.error('Error fetching messages');
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  usePusher(['whatsapp:message', 'whatsapp:lead'], () => {
    fetchLeads();
    if (selectedRef.current) fetchMessages(selectedRef.current._id, true);
  });

  useEffect(() => {
    if (!selected) return;
    const t = window.setInterval(() => fetchMessages(selected._id, true), 30000);
    return () => window.clearInterval(t);
  }, [selected?._id, fetchMessages]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Acciones ─────────────────────────────────────────────────
  const patchLead = useCallback(async (id: string, body: Record<string, unknown>, okText?: string): Promise<InboxLead | null> => {
    try {
      const res = await fetch(`/api/whatsapp/leads/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!data.success) { notify(data.error || 'No se pudo actualizar el lead', true); return null; }
      if (okText) notify(okText);
      const updated = data.data as InboxLead;
      setSelected((cur) => (cur && cur._id === id ? { ...cur, ...updated, lastMessage: cur.lastMessage } : cur));
      fetchLeads();
      return updated;
    } catch {
      notify('Error de conexión', true);
      return null;
    }
  }, [fetchLeads, notify]);

  const selectLead = useCallback((lead: InboxLead) => {
    setSelected(lead);
    setMobileChat(true);
    setMessages([]);
    setNotes([]);
    setEvents([]);
    setDraft('');
    fetchMessages(lead._id);
    if (lead.unreadCount > 0) {
      fetch(`/api/whatsapp/leads/${lead._id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ unreadCount: 0 }) })
        .then(() => fetchLeads());
      setLeads((prev) => prev.map((l) => (l._id === lead._id ? { ...l, unreadCount: 0 } : l)));
      setSelected({ ...lead, unreadCount: 0 });
    }
  }, [fetchLeads, fetchMessages]);

  const changeBrand = (b: Brand) => { setBrand(b); setSelected(null); setMobileChat(false); };
  const changeStage = (st: Stage) => { setStage(st); setSelected(null); setMobileChat(false); };

  async function send(text: string, file: File | null): Promise<boolean> {
    if (!selected || sending) return false;
    setSending(true);
    try {
      let res: Response;
      if (file) {
        const fd = new FormData();
        fd.set('content', text);
        fd.set('file', file);
        res = await fetch(`/api/whatsapp/leads/${selected._id}/messages`, { method: 'POST', body: fd });
      } else {
        res = await fetch(`/api/whatsapp/leads/${selected._id}/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: text }) });
      }
      const data = await res.json();
      if (!data.success) { notify(data.error || 'Error enviando mensaje', true); return false; }
      setDraft('');
      await fetchMessages(selected._id, true);
      fetchLeads();
      return true;
    } catch {
      notify('Error de conexión', true);
      return false;
    } finally {
      setSending(false);
    }
  }

  async function addNote(text: string): Promise<boolean> {
    if (!selected) return false;
    try {
      const res = await fetch(`/api/whatsapp/leads/${selected._id}/notes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: text }) });
      const data = await res.json();
      if (!data.success) { notify(data.error || 'No se pudo guardar la nota', true); return false; }
      setDraft('');
      await fetchMessages(selected._id, true);
      fetchLeads();
      return true;
    } catch {
      notify('Error de conexión', true);
      return false;
    }
  }

  async function moveStage(st: Stage) {
    if (!selected) return;
    if (st === 'descartados') { setDiscardFor(selected); return; }
    const u = await patchLead(selected._id, { status: STAGE_TO_STATUS[st] }, st === 'en_cotizacion' ? 'Lead movido a En cotización' : 'Lead reactivado como calificado');
    if (u) setStage(st);
  }

  async function discard(reason: string) {
    if (!discardFor) return;
    await patchLead(discardFor._id, { status: 'descartado', discardReason: reason || undefined }, 'Lead descartado');
    setDiscardFor(null);
    setStage('descartados');
  }

  /** "Crear en CRM": crea el cliente con los datos del chat y la marca elegida (o vincula el que ya exista con ese teléfono). */
  async function createInCrm(chosen: Brand) {
    if (!crmFor) return null;
    try {
      const res = await fetch(`/api/whatsapp/leads/${crmFor._id}/crm`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ brand: chosen }) });
      const data = await res.json();
      if (!data.success) { notify(data.error || 'No se pudo crear el cliente', true); return null; }
      await fetchLeads();
      return data.data as { clientId: string; existing: boolean };
    } catch {
      notify('Error de conexión', true);
      return null;
    }
  }

  function firstName(l: InboxLead) { return (l.name || '').trim().split(/\s+/)[0] || ''; }

  function quoteTemplate() {
    if (!selected) return;
    const svc = leadService(selected);
    setDraft(`Hola${firstName(selected) ? ` ${firstName(selected)}` : ''}, te comparto la cotización${svc ? ` del servicio de ${svc.toLowerCase()}` : ''} con el valor y los tiempos. Quedo atento a tus comentarios.`);
  }

  function genericTemplate() {
    if (!selected) return;
    setDraft(`Hola${firstName(selected) ? ` ${firstName(selected)}` : ''}, gracias por escribirnos a ${selected.brand}. Estamos disponibles para ayudarte; cuéntanos si aún necesitas apoyo con tu caso.`);
  }

  async function transfer() {
    if (!selected) return;
    const other: Brand = selected.brand === 'CNP' ? 'Peritus' : 'CNP';
    const u = await patchLead(selected._id, { brand: other, status: 'completado' }, `Lead transferido a ${other}`);
    if (u) { setBrand(other); setStage('calificados'); setSelected(null); }
  }

  const selectedId = selected?._id ?? null;
  const showFicha = fichaOpen && !!selected;

  return (
    <div data-chat-scope className={`${s.root} ${dmSans.className} ${dmSans.variable}`} style={{ display: 'flex', flexDirection: 'column' }}>
      <TopBar me={me} />

      <div style={{ flexGrow: 1, minHeight: 0, display: 'flex', alignItems: 'flex-start', gap: 16, padding: 16 }}>
        <InboxPanel
          className={`${mobileChat ? s.hideOnMobileChat : ''} ${s.fullOnMobile}`}
          brand={brand}
          onBrand={changeBrand}
          stage={stage}
          onStage={changeStage}
          counts={counts}
          search={search}
          onSearch={setSearch}
          leads={leads}
          loading={loading}
          selectedId={selectedId}
          onSelect={selectLead}
        />

        <ConversationPanel
          className={mobileChat ? '' : s.hideOnMobileChat}
          lead={selected}
          messages={messages}
          events={events}
          lineState={selected ? lines?.[selected.brand] : undefined}
          lineSince={selected ? lineSince[selected.brand] : undefined}
          loadingMessages={loadingMessages}
          advisors={advisors}
          fichaOpen={fichaOpen}
          onToggleFicha={() => setFichaOpen((o) => !o)}
          onAssign={(id) => selected && patchLead(selected._id, { assignedAdvisorId: id }, id ? 'Asesor asignado' : 'Asesor quitado')}
          onToggleBot={() => selected && patchLead(selected._id, { botPaused: !selected.botPaused }, selected.botPaused ? 'Bot reanudado' : 'Bot en pausa')}
          onReactivate={() => selected && patchLead(selected._id, { status: 'completado' }, 'Lead reactivado').then((u) => { if (u) setStage('calificados'); })}
          onSend={send}
          onNote={addNote}
          sending={sending}
          draft={draft}
          onDraft={setDraft}
          onBackToList={() => setMobileChat(false)}
        />

        {showFicha && selected && (
          <div className={s.fichaWrap} style={{ alignSelf: 'stretch' }}>
            <ContactPanel
              lead={selected}
              notes={notes}
              advisors={advisors}
              onAssign={(id) => patchLead(selected._id, { assignedAdvisorId: id }, id ? 'Asesor asignado' : 'Asesor quitado')}
              onStage={moveStage}
              onTags={(tags) => patchLead(selected._id, { tags })}
              onName={(name) => patchLead(selected._id, { name }, 'Nombre guardado')}
              onAddNote={addNote}
              onQuote={quoteTemplate}
              onTemplate={genericTemplate}
              onTransfer={transfer}
              onDiscard={() => setDiscardFor(selected)}
              onCreateCrm={() => setCrmFor(selected)}
            />
          </div>
        )}
      </div>

      {crmFor && <CreateCrmDialog lead={crmFor} onClose={() => setCrmFor(null)} onConfirm={createInCrm} />}
      {discardFor && <DiscardDialog lead={discardFor} onClose={() => setDiscardFor(null)} onConfirm={discard} />}
      {toast && <div className={`${s.toast} ${toast.error ? s.toastError : ''}`}>{toast.text}</div>}
    </div>
  );
}
