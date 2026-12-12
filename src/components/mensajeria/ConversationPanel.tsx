'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { WhatsappLeadEvent, WhatsappMessage } from '@/lib/types';
import {
  AttachIcon, BotIcon, ChevronDownIcon, ChevronUpIcon, AlertIcon, UserIcon, HidePanelIcon, LockIcon, PauseIcon, ReadIcon, SendIcon, MessageIcon, ArrowLeftIcon,
} from './icons';
import { Dropdown } from './Dropdown';
import {
  BRAND_THEME, discardLabel, eventText, clockTime, dayLabel, initials, leadDisplayName, leadService, sameDay, shortName, startedLabel, statusChipLabel,
  type Advisor, type InboxLead, type LineState,
} from './helpers';
import { LeadName } from './LeadName';
import s from './mensajeria.module.css';

interface Props {
  lead: InboxLead | null;
  messages: WhatsappMessage[];
  events: WhatsappLeadEvent[];
  lineState?: LineState;
  lineSince?: string;
  loadingMessages: boolean;
  advisors: Advisor[];
  fichaOpen: boolean;
  onToggleFicha: () => void;
  onAssign: (advisorId: string | null) => void;
  onToggleBot: () => void;
  onReactivate: () => void;
  onSend: (text: string, file: File | null) => Promise<boolean>;
  onNote: (text: string) => Promise<boolean>;
  sending: boolean;
  draft: string;
  onDraft: (v: string) => void;
  onBackToList: () => void;
  className?: string;
}

export function ConversationPanel(p: Props) {
  const { lead } = p;
  if (!lead) {
    return (
      <div
        className={p.className}
        style={{
          flexGrow: 1, minWidth: 0, background: 'var(--color-bg-surface-3)', border: '1px solid var(--color-border-default-3)', borderRadius: 16,
          alignSelf: 'stretch', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, textAlign: 'center', padding: 24,
        }}
      >
        <div style={{ width: 120, height: 120, borderRadius: 999, background: 'var(--color-brand-turquesa-claro)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
          <MessageIcon size={52} color="var(--color-text-tertiary-3)" />
        </div>
        <span style={{ color: 'var(--color-text-secondary-3)', fontSize: 22, fontWeight: 600, lineHeight: 1.3 }}>Mensajes WhatsApp</span>
        <span style={{ color: 'var(--color-text-secondary-3)', fontSize: 16, fontWeight: 400, lineHeight: '22px' }}>Selecciona una conversación para comenzar</span>
      </div>
    );
  }
  return <ConversationBody key={lead._id} {...p} lead={lead} />;
}

function ConversationBody({ lead, messages, events, lineState, lineSince, loadingMessages, advisors, fichaOpen, onToggleFicha, onAssign, onToggleBot, onReactivate, onSend, onNote, sending, draft, onDraft, onBackToList, className }: Props & { lead: InboxLead }) {
  const theme = BRAND_THEME[lead.brand];
  const [mode, setMode] = useState<'reply' | 'note'>('reply');
  const [file, setFile] = useState<File | null>(null);
  const [advisorQuery, setAdvisorQuery] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const discarded = lead.status === 'descartado';
  const service = leadService(lead);
  const name = leadDisplayName(lead);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages.length, events.length, lead._id, loadingMessages]);
  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [draft, mode]);

  const firstIncomingId = useMemo(() => messages.find((m) => m.direction === 'incoming')?._id, [messages]);

  const items = useMemo(() => {
    const out: Array<{ kind: 'day'; key: string; label: string } | { kind: 'start'; key: string; label: string } | { kind: 'msg'; key: string; msg: WhatsappMessage } | { kind: 'event'; key: string; text: string; time: string }> = [];
    const merged: Array<{ at: string; msg?: WhatsappMessage; ev?: WhatsappLeadEvent }> = [
      ...messages.map((m) => ({ at: m.timestamp || m._createdAt, msg: m })),
      ...events.map((ev) => ({ at: ev._createdAt, ev })),
    ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
    let prev: Date | null = null;
    merged.forEach((it, i) => {
      const d = new Date(it.at);
      if (!prev || !sameDay(prev, d)) {
        out.push({ kind: 'day', key: `d-${i}`, label: dayLabel(it.at) });
        if (i === 0) out.push({ kind: 'start', key: 'start', label: `Conversación iniciada en ${lead.brand} · ${startedLabel(it.at)}` });
      }
      if (it.msg) out.push({ kind: 'msg', key: it.msg._id, msg: it.msg });
      else if (it.ev) out.push({ kind: 'event', key: `e-${it.ev._id}`, text: eventText(it.ev), time: clockTime(it.at) });
      prev = d;
    });
    return out;
  }, [messages, events, lead.brand]);

  const filteredAdvisors = advisors.filter((a) => a.displayName.toLowerCase().includes(advisorQuery.trim().toLowerCase()));
  const advisor = lead.assignedAdvisor;

  async function submit() {
    const text = draft.trim();
    if (mode === 'note') {
      if (!text) return;
      await onNote(text);
      return;
    }
    if (!text && !file) return;
    const ok = await onSend(text, file);
    if (ok) setFile(null);
  }

  const bannerBg = discarded ? 'var(--color-bg-error)' : lead.botPaused ? 'var(--color-state-warning-bg)' : 'var(--color-brand-turquesa-claro)';
  const bannerStrong = discarded ? 'var(--color-text-error)' : lead.botPaused ? 'var(--color-state-warning-text)' : 'var(--color-brand-turquesa-oscuro)';

  return (
    <div
      className={className}
      style={{
        flexGrow: 1, minWidth: 0, background: 'var(--color-bg-surface-3)', border: '1px solid var(--color-border-default-3)', borderRadius: 16, overflow: 'hidden',
        alignSelf: 'stretch', display: 'flex', flexDirection: 'column',
      }}
    >
      {/* Encabezado */}
      <div style={{ borderBottom: '1px solid var(--color-border-default-3)', display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px 14px 20px', flexShrink: 0 }}>
        <button className={`${s.press} ${s.mobileOnly}`} onClick={onBackToList} aria-label="Volver al listado" style={{ width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <ArrowLeftIcon color="var(--color-text-primary-3)" />
        </button>
        <div style={{ width: 40, height: 40, background: theme.soft, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
          <span style={{ color: theme.ink, fontSize: 14, fontWeight: 700, lineHeight: '20px' }}>{initials(name)}</span>
        </div>
        <div style={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span className={s.clamp1} style={{ color: 'var(--color-text-primary-3)', fontSize: 15, fontWeight: 700, lineHeight: '21px' }}><LeadName lead={lead} /></span>
            <StatusChip status={lead.status} brand={lead.brand} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ color: 'var(--color-text-tertiary-3)', fontSize: 12, fontWeight: 400, lineHeight: '17px' }}>Marca:</span>
            <LineChip brand={lead.brand} label={`${lead.brand}${service ? ` · ${service}` : ''}`} />
          </div>
        </div>

        <Dropdown
          align="right"
          minWidth={240}
          onSearch={setAdvisorQuery}
          searchPlaceholder="Buscar asesor…"
          trigger={(open, toggle) => (
            <button
              onClick={toggle}
              className={`${s.press} ${s.hoverSurface}`}
              style={{ height: 36, background: 'var(--color-bg-surface-3)', border: '1px solid var(--color-border-strong-2)', borderRadius: 10, overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 8, paddingInline: 10 }}
            >
              <span style={{ color: 'var(--color-text-tertiary-3)', fontSize: 11, fontWeight: 500, lineHeight: '15px' }}>Asesor</span>
              {advisor ? (
                <>
                  <div style={{ width: 22, height: 22, background: 'var(--color-brand-verde-profundo)', borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                    <span style={{ color: 'var(--color-text-on-brand-3)', fontSize: 8, fontWeight: 700, lineHeight: '11px' }}>{initials(advisor.displayName)}</span>
                  </div>
                  <span style={{ color: 'var(--color-text-primary-3)', fontSize: 13, fontWeight: 600, lineHeight: '18px', whiteSpace: 'nowrap' }}>{advisor.displayName}</span>
                </>
              ) : (
                <span style={{ color: 'var(--color-text-secondary-3)', fontSize: 13, fontWeight: 600, lineHeight: '18px', whiteSpace: 'nowrap' }}>Sin asignar</span>
              )}
              <span className={`${s.chevron} ${open ? s.chevronOpen : ''}`} style={{ display: 'flex' }}><ChevronDownIcon size={16} color="var(--color-text-primary-3)" /></span>
            </button>
          )}
        >
          {(close) => (
            <>
              <AdvisorOptions advisors={filteredAdvisors} current={lead.assignedAdvisorId} onPick={(id) => { onAssign(id); close(); }} />
            </>
          )}
        </Dropdown>

        <button
          onClick={onToggleFicha}
          aria-label={fichaOpen ? 'Ocultar ficha' : 'Mostrar ficha'}
          className={`${s.press} ${s.hoverBrand}`}
          style={{ width: 36, height: 36, background: 'var(--color-brand-turquesa-claro)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
        >
          <HidePanelIcon color="var(--color-brand-turquesa-oscuro)" />
        </button>
      </div>

      {/* Control del bot / lead descartado */}
      <div style={{ background: bannerBg, borderBottom: '1px solid var(--color-border-default-3)', overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px 8px 20px', flexShrink: 0 }}>
        <BotIcon color={bannerStrong} />
        <span style={{ color: bannerStrong, fontSize: 13, fontWeight: 700, lineHeight: '18px', whiteSpace: 'nowrap' }}>
          {discarded ? 'Lead descartado' : lead.botPaused ? 'Bot en pausa' : 'Bot activo'}
        </span>
        <span className={s.clamp1} style={{ flexGrow: 1, minWidth: 0, color: 'var(--color-text-secondary-3)', fontSize: 12, fontWeight: 400, lineHeight: '17px' }}>
          {discarded
            ? `Motivo: ${discardLabel(lead.discardReason)}`
            : lead.botPaused ? 'Un asesor atiende esta conversación; el bot no responde.' : 'Responde automáticamente los mensajes nuevos.'}
        </span>
        <button
          onClick={discarded ? onReactivate : onToggleBot}
          className={`${s.press} ${s.hoverSurface}`}
          style={{ height: 36, background: 'var(--color-bg-surface-3)', border: '1px solid var(--color-border-strong-2)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, paddingInline: 14, flexShrink: 0 }}
        >
          {!discarded && (lead.botPaused ? <BotIcon color="var(--color-text-primary-3)" /> : <PauseIcon color="var(--color-text-primary-3)" />)}
          <span style={{ color: 'var(--color-text-primary-3)', fontSize: 13, fontWeight: 600, lineHeight: '18px', whiteSpace: 'nowrap' }}>
            {discarded ? 'Reactivar lead' : lead.botPaused ? 'Reanudar bot' : 'Pausar bot'}
          </span>
        </button>
      </div>

      {/* Historial */}
      <div className={s.scroll} style={{ background: 'var(--color-bg-subtle-3)', flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 12, padding: '20px 24px' }}>
          {loadingMessages && messages.length === 0 && (
            <div style={{ textAlign: 'center', color: 'var(--color-text-tertiary-3)', fontSize: 12 }}>Cargando mensajes…</div>
          )}
          {!loadingMessages && messages.length === 0 && (
            <div style={{ textAlign: 'center', color: 'var(--color-text-tertiary-3)', fontSize: 12 }}>Aún no hay mensajes en esta conversación.</div>
          )}
          {items.map((it) => {
            if (it.kind === 'day') {
              return (
                <div key={it.key} style={{ display: 'flex', justifyContent: 'center' }}>
                  <div style={{ display: 'flex', background: 'var(--color-bg-surface-3)', border: '1px solid var(--color-border-default-3)', borderRadius: 999, padding: '2px 8px' }}>
                    <span style={{ color: 'var(--color-text-tertiary-3)', fontSize: 11, fontWeight: 600, lineHeight: '15px' }}>{it.label}</span>
                  </div>
                </div>
              );
            }
            if (it.kind === 'start') {
              return (
                <div key={it.key} style={{ display: 'flex', justifyContent: 'center' }}>
                  <div style={{ background: 'var(--color-bg-muted-2)', borderRadius: 999, display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px' }}>
                    <MessageIcon color="var(--color-text-secondary-3)" />
                    <span style={{ color: 'var(--color-text-secondary-3)', fontSize: 12, fontWeight: 500, lineHeight: '17px' }}>{it.label}</span>
                  </div>
                </div>
              );
            }
            if (it.kind === 'event') {
              return (
                <div key={it.key} style={{ display: 'flex', justifyContent: 'center' }}>
                  <div style={{ background: 'var(--color-bg-muted-2)', borderRadius: 999, display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px' }}>
                    <UserIcon size={13} color="var(--color-text-secondary-3)" />
                    <span style={{ color: 'var(--color-text-secondary-3)', fontSize: 12, fontWeight: 500, lineHeight: '17px' }}>{it.text} · {it.time}</span>
                  </div>
                </div>
              );
            }
            return <Bubble key={it.key} msg={it.msg} hugFirst={it.msg._id === firstIncomingId} expanded={!!expanded[it.msg._id]} onToggle={() => setExpanded((e) => ({ ...e, [it.msg._id]: !e[it.msg._id] }))} />;
          })}
          {(lineState === 'close' || lineState === 'connecting') && (
            <div style={{ alignSelf: 'center', maxWidth: 478, background: 'var(--color-bg-error)', border: '1px solid #F3C7CB', borderRadius: 10, display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 14px' }}>
              <AlertIcon color="var(--color-text-error)" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ color: 'var(--color-text-error)', fontSize: 13, fontWeight: 700, lineHeight: '18px' }}>
                  {lineState === 'connecting' ? `La línea ${lead.brand} se está reconectando` : `La línea ${lead.brand} se desconectó`}{lineSince ? ` · ${clockTime(lineSince)}` : ''}
                </span>
                <span style={{ color: 'var(--color-text-secondary-3)', fontSize: 12, fontWeight: 400, lineHeight: '17px' }}>
                  Mientras esté desconectada no entran mensajes ni queda registro de quién escribió.
                </span>
              </div>
            </div>
          )}
          <div ref={endRef} style={{ marginTop: -12 }} />
        </div>
      </div>

      {/* Editor */}
      <div style={{ borderTop: '1px solid var(--color-border-default-3)', display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 20px 16px 20px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ background: 'var(--color-bg-muted-2)', borderRadius: 8, display: 'flex', gap: 2, padding: 2 }}>
            <ModeButton active={mode === 'reply'} onClick={() => setMode('reply')} icon={<SendIcon size={14} color={mode === 'reply' ? 'var(--color-text-primary-3)' : 'var(--color-text-secondary-3)'} />} label="Responder" />
            <ModeButton active={mode === 'note'} onClick={() => setMode('note')} icon={<LockIcon color={mode === 'note' ? 'var(--color-text-primary-3)' : 'var(--color-text-secondary-3)'} />} label="Nota interna" />
          </div>
          <div style={{ flexGrow: 1 }} />
          {mode === 'reply' ? (
            <>
              <span style={{ color: 'var(--color-text-tertiary-3)', fontSize: 11, fontWeight: 500, lineHeight: '15px' }}>Enviando desde</span>
              <LineChip brand={lead.brand} label={lead.brand} />
            </>
          ) : (
            <span style={{ color: 'var(--color-state-warning-text)', fontSize: 11, fontWeight: 600, lineHeight: '15px' }}>Solo visible para tu equipo · no se envía al cliente</span>
          )}
        </div>

        {file && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, alignSelf: 'flex-start', background: 'var(--color-bg-muted-2)', borderRadius: 8, padding: '4px 6px 4px 10px' }}>
            <AttachIcon size={14} color="var(--color-text-secondary-3)" />
            <span className={s.clamp1} style={{ maxWidth: 280, fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary-3)' }}>{file.name}</span>
            <button onClick={() => setFile(null)} aria-label="Quitar archivo" style={{ fontSize: 14, lineHeight: 1, padding: '0 4px', color: 'var(--color-text-tertiary-3)' }}>×</button>
          </div>
        )}

        <div
          className={s.focusRing}
          style={{
            background: mode === 'note' ? 'var(--color-state-warning-bg)' : 'var(--color-bg-surface-3)', border: '1px solid var(--color-border-strong-2)', borderRadius: 12, overflow: 'hidden',
            display: 'flex', alignItems: 'flex-end', gap: 8, padding: 8, transition: 'border-color .15s, box-shadow .15s, background-color .15s',
          }}
        >
          <input
            ref={fileRef}
            type="file"
            hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) setFile(f); e.target.value = ''; }}
          />
          {mode === 'reply' && (
            <button
              onClick={() => fileRef.current?.click()}
              aria-label="Adjuntar archivo"
              className={`${s.press} ${s.hoverMuted}`}
              style={{ width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
            >
              <AttachIcon color="var(--color-text-primary-3)" />
            </button>
          )}
          <div style={{ flexGrow: 1, minWidth: 0, minHeight: 36, display: 'flex', flexDirection: 'column', padding: '9px 0', justifyContent: 'center' }}>
            <textarea
              ref={areaRef}
              rows={1}
              value={draft}
              onChange={(e) => onDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
              placeholder={mode === 'note' ? 'Escribe una nota interna…' : 'Escribe un mensaje…'}
              style={{ border: 0, outline: 0, resize: 'none', background: 'transparent', width: '100%', fontSize: 13, fontWeight: 400, lineHeight: '18px', overflow: 'auto', display: 'block' }}
            />
          </div>
          <button
            onClick={submit}
            disabled={sending}
            className={`${s.press} ${s.hoverBrand}`}
            style={{ height: 36, background: 'var(--color-brand-turquesa)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, paddingInline: 14, flexShrink: 0 }}
          >
            {sending ? <div className={s.spinner} /> : mode === 'reply' ? <SendIcon color="var(--color-text-on-brand-3)" /> : <LockIcon size={16} color="var(--color-text-on-brand-3)" />}
            <span style={{ color: 'var(--color-text-on-brand-3)', fontSize: 13, fontWeight: 600, lineHeight: '18px' }}>{mode === 'reply' ? 'Enviar' : 'Guardar nota'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdvisorOptions({ advisors, current, onPick, small }: { advisors: Advisor[]; current?: string | null; onPick: (id: string | null) => void; small?: boolean }) {
  return (
    <>
      <button className={`${s.menuItem} ${!current ? s.menuItemActive : ''}`} onClick={() => onPick(null)}>
        <span style={{ width: 22, height: 22, borderRadius: 999, border: '1px dashed var(--color-text-tertiary-3)', flexShrink: 0 }} />
        Sin asignar
      </button>
      {advisors.map((a) => (
        <button key={a._id} className={`${s.menuItem} ${current === a._id ? s.menuItemActive : ''}`} onClick={() => onPick(a._id)} style={small ? { fontSize: 12 } : undefined}>
          <span style={{ width: 22, height: 22, background: 'var(--color-brand-verde-profundo)', borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <span style={{ color: '#fff', fontSize: 8, fontWeight: 700 }}>{initials(a.displayName)}</span>
          </span>
          {a.displayName}
        </button>
      ))}
      {advisors.length === 0 && <div style={{ padding: '8px 10px', fontSize: 12, color: 'var(--color-text-tertiary-3)' }}>Sin resultados</div>}
    </>
  );
}

export function LineChip({ brand, label }: { brand: 'CNP' | 'Peritus'; label: string }) {
  const t = BRAND_THEME[brand];
  return (
    <div style={{ background: t.soft, borderRadius: 999, display: 'flex', alignItems: 'center', gap: 5, padding: '3px 8px' }}>
      <div style={{ width: 6, height: 6, background: t.accent, borderRadius: '50%' }} />
      <span style={{ color: t.ink, fontSize: 11, fontWeight: 600, lineHeight: '15px', whiteSpace: 'nowrap' }}>{label}</span>
    </div>
  );
}

function StatusChip({ status, brand }: { status: InboxLead['status']; brand: 'CNP' | 'Peritus' }) {
  const t = BRAND_THEME[brand];
  const look = status === 'descartado'
    ? { bg: 'var(--color-bg-error)', dot: 'var(--error-500)', fg: 'var(--color-text-error)' }
    : status === 'en_cotizacion'
      ? { bg: 'var(--color-bg-accent-subtle)', dot: 'var(--amarillo-600)', fg: 'var(--amarillo-800)' }
      : { bg: t.soft, dot: t.accent, fg: t.ink };
  return (
    <div style={{ background: look.bg, borderRadius: 999, overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 5, padding: '2px 8px', flexShrink: 0 }}>
      <div style={{ width: 6, height: 6, background: look.dot, borderRadius: '50%' }} />
      <span style={{ color: look.fg, fontSize: 11, fontWeight: 600, lineHeight: '15px', whiteSpace: 'nowrap' }}>{statusChipLabel(status)}</span>
    </div>
  );
}

function ModeButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={s.press}
      style={{
        borderRadius: 6, overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 6, padding: '5px 10px',
        ...(active ? { background: 'var(--color-bg-surface-3)', boxShadow: '0px 1px 1.72px 0px rgba(23, 61, 61, 0.1)' } : {}),
      }}
    >
      {icon}
      <span style={{ color: active ? 'var(--color-text-primary-3)' : 'var(--color-text-secondary-3)', fontSize: 12, fontWeight: 600, lineHeight: '17px' }}>{label}</span>
    </button>
  );
}

function Bubble({ msg, hugFirst, expanded, onToggle }: { msg: WhatsappMessage; hugFirst: boolean; expanded: boolean; onToggle: () => void }) {
  const time = clockTime(msg.timestamp || msg._createdAt);
  const isOut = msg.direction === 'outgoing';
  const isAuto = isOut && msg.sender === 'ai';
  const textStyle = { color: 'var(--color-text-primary-3)', fontSize: 14, fontWeight: 400, lineHeight: '20px', whiteSpace: 'pre-wrap' as const, overflowWrap: 'anywhere' as const };
  const media = msg.fileName || msg.mediaUrl
    ? (
      <a
        href={msg.mediaUrl || '#'}
        target="_blank"
        rel="noopener noreferrer"
        style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(13,31,78,.06)', borderRadius: 8, padding: '6px 8px', fontSize: 12, fontWeight: 600, color: 'var(--color-brand-turquesa-oscuro)' }}
      >
        <AttachIcon size={14} color="var(--color-brand-turquesa-oscuro)" />
        <span className={s.clamp1} style={{ maxWidth: 260 }}>{msg.fileName || 'Archivo adjunto'}</span>
      </a>
    )
    : null;
  const hideText = media && /^(Documento enviado|Archivo enviado):/i.test(msg.content || '');

  if (isAuto) {
    const long = (msg.content || '').length > 40 || (msg.content || '').includes('\n');
    return (
      <div className={s.bubbleIn} style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <div style={{ background: 'var(--color-bg-surface-3)', border: '1px dashed var(--color-border-strong-2)', borderRadius: '14px 4px 14px 14px', display: 'flex', flexDirection: 'column', gap: 4, padding: '10px 14px 8px 14px', maxWidth: 'min(100%, 372px)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <BotIcon size={14} color="var(--color-brand-turquesa-oscuro)" />
            <span style={{ color: 'var(--color-brand-turquesa-oscuro)', fontSize: 11, fontWeight: 700, lineHeight: '15px' }}>Respuesta automática</span>
          </div>
          <span className={expanded ? undefined : s.clamp2} style={{ ...textStyle, color: 'var(--color-text-secondary-3)', width: 340, maxWidth: '100%' }}>{msg.content}</span>
          {media}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, alignSelf: 'stretch' }}>
            {long && (
              <button onClick={onToggle} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ color: 'var(--color-brand-turquesa-oscuro)', fontSize: 12, fontWeight: 600, lineHeight: '17px' }}>{expanded ? 'Contraer' : 'Ver mensaje completo'}</span>
                <span style={{ display: 'flex' }}>{expanded ? <ChevronUpIcon color="var(--color-brand-turquesa-oscuro)" /> : <ChevronDownIcon color="var(--color-brand-turquesa-oscuro)" />}</span>
              </button>
            )}
            <div style={{ flexGrow: 1 }} />
            <span style={{ color: 'var(--color-text-tertiary-3)', fontSize: 11, fontWeight: 400, lineHeight: '15px' }}>{time}</span>
          </div>
        </div>
      </div>
    );
  }

  if (isOut) {
    return (
      <div className={s.bubbleIn} style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <div style={{ background: 'var(--color-bubble-saliente)', borderRadius: '14px 4px 14px 14px', display: 'flex', flexDirection: 'column', gap: 4, padding: '10px 14px 8px 14px', maxWidth: 'min(100%, 372px)' }}>
          {!hideText && <span style={{ ...textStyle, width: 340, maxWidth: '100%' }}>{msg.content}</span>}
          {media}
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
            <span style={{ color: 'var(--color-text-secondary-3)', fontSize: 11, fontWeight: 500, lineHeight: '15px' }}>{shortName(msg.agentName)} ·</span>
            <span style={{ color: 'var(--color-text-tertiary-3)', fontSize: 11, fontWeight: 400, lineHeight: '15px' }}>{time}</span>
            <ReadIcon color="var(--color-brand-turquesa)" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={s.bubbleIn} style={{ display: 'flex' }}>
      <div style={{ background: 'var(--color-bg-surface-3)', border: '1px solid var(--color-border-default-3)', borderRadius: '4px 14px 14px 14px', display: 'flex', flexDirection: 'column', gap: 4, padding: '10px 14px 8px 14px', maxWidth: hugFirst ? '100%' : 'min(100%, 372px)' }}>
        {!hideText && <span style={{ ...textStyle, ...(hugFirst ? {} : { width: 340, maxWidth: '100%' }) }}>{msg.content}</span>}
        {media}
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
          <span style={{ color: 'var(--color-text-tertiary-3)', fontSize: 11, fontWeight: 400, lineHeight: '15px' }}>{time}</span>
        </div>
      </div>
    </div>
  );
}
