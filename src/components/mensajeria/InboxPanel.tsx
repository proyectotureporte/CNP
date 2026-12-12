'use client';

import { ClockIcon, SearchIcon, UserIcon } from './icons';
import {
  BRAND_THEME, IDLE_TILE, STAGE_LABEL, STAGE_SUMMARY, initials, leadDisplayName, leadService, listTime,
  type Brand, type Counts, type InboxLead, type Stage,
} from './helpers';
import s from './mensajeria.module.css';

interface Props {
  brand: Brand;
  onBrand: (b: Brand) => void;
  stage: Stage;
  onStage: (st: Stage) => void;
  counts: Counts;
  search: string;
  onSearch: (v: string) => void;
  leads: InboxLead[];
  loading: boolean;
  selectedId: string | null;
  onSelect: (l: InboxLead) => void;
  className?: string;
}

const STAGES: Stage[] = ['calificados', 'en_cotizacion', 'descartados'];

export function InboxPanel({ brand, onBrand, stage, onStage, counts, search, onSearch, leads, loading, selectedId, onSelect, className }: Props) {
  const brands: Brand[] = ['CNP', 'Peritus'];
  const total = counts[brand][stage];
  const [one, many] = STAGE_SUMMARY[stage];

  return (
    <div
      className={className}
      style={{
        width: 372, flexShrink: 0, background: 'var(--color-bg-surface-3)', border: '1px solid var(--color-border-default-3)',
        borderRadius: 16, overflow: 'hidden', alignSelf: 'stretch', display: 'flex', flexDirection: 'column', alignItems: 'flex-start',
      }}
    >
      {/* Controles */}
      <div style={{ overflow: 'hidden', alignSelf: 'stretch', display: 'flex', flexDirection: 'column', gap: 12, padding: '16px 16px 12px 16px', flexShrink: 0 }}>
        <div style={{ background: 'var(--color-bg-subtle-3)', borderRadius: 'var(--radius-lg)', alignSelf: 'stretch', display: 'flex', gap: 'var(--space-xs)', padding: 'var(--space-xs)' }}>
          {brands.map((b) => {
            const active = b === brand;
            const theme = BRAND_THEME[b];
            const c = counts[b];
            return (
              <button
                key={b}
                onClick={() => onBrand(b)}
                className={`${s.press} ${active ? '' : s.hoverMuted}`}
                style={{
                  flex: '1 1 0', minWidth: 0, borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', gap: 10,
                  padding: 'var(--space-sm) var(--space-md) var(--space-sm) 10px',
                  ...(active
                    ? { background: 'var(--color-bg-surface-3)', border: `1.5px solid ${theme.accent}`, boxShadow: '0px 4px 13.76px 0px rgba(18, 41, 43, 0.06)' }
                    : { border: '1.5px solid transparent' }),
                }}
              >
                <div style={{ width: 30, height: 30, background: active ? theme.tile : IDLE_TILE, borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <span style={{ color: 'var(--color-text-on-brand-3)', fontSize: 14, fontWeight: 700, lineHeight: '20px' }}>{b[0]}</span>
                </div>
                <div style={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <span style={{ color: active ? 'var(--color-text-primary-3)' : 'var(--color-text-secondary-3)', fontSize: 14, fontWeight: 700, lineHeight: '20px' }}>{b}</span>
                  <span style={{ color: 'var(--color-text-secondary-3)', fontSize: 12, fontWeight: 400, lineHeight: '16px', whiteSpace: 'nowrap' }}>{c.chats} {c.chats === 1 ? 'chat' : 'chats'}</span>
                </div>
                {c.unread > 0 && (
                  <div style={{ display: 'flex', background: active ? theme.accent : theme.badgeIdle, borderRadius: 999, padding: '1px 6px', flexShrink: 0 }}>
                    <span style={{ color: 'var(--color-text-on-brand-3)', fontSize: 12, fontWeight: 700, lineHeight: '16px' }}>{c.unread}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div style={{ alignSelf: 'stretch', display: 'flex', alignItems: 'center', gap: 8 }}>
          <label
            className={s.focusRing}
            style={{
              height: 40, background: 'var(--color-bg-surface-3)', border: '1px solid var(--color-border-strong-2)', borderRadius: 10, flexGrow: 1,
              display: 'flex', alignItems: 'center', gap: 8, paddingRight: 10, paddingLeft: 12, cursor: 'text', transition: 'border-color .15s, box-shadow .15s',
            }}
          >
            <SearchIcon color="var(--color-text-primary-3)" />
            <input
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Buscar por nombre, teléfono o servicio"
              style={{ border: 0, outline: 0, background: 'transparent', flexGrow: 1, minWidth: 0, fontSize: 13, fontWeight: 400, lineHeight: '18px' }}
            />
          </label>
        </div>

        <div style={{ background: 'var(--color-bg-muted-2)', borderRadius: 10, overflow: 'hidden', alignSelf: 'stretch', display: 'flex', gap: 2, padding: 3 }}>
          {STAGES.map((st) => {
            const active = st === stage;
            return (
              <button
                key={st}
                onClick={() => onStage(st)}
                className={s.press}
                style={{
                  flex: '1 1 0', minWidth: 0, height: 32, borderRadius: 8, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 5, paddingInline: 6,
                  ...(active ? { background: 'var(--color-bg-surface-3)', boxShadow: '0px 1px 2.58px 0px rgba(23, 61, 61, 0.1)' } : {}),
                }}
              >
                <span style={{ color: active ? 'var(--color-text-primary-3)' : 'var(--color-text-secondary-3)', fontSize: 12, fontWeight: 600, lineHeight: '17px', whiteSpace: 'nowrap' }}>{STAGE_LABEL[st]}</span>
                <div style={{ display: 'flex', background: active ? 'var(--color-brand-turquesa-claro)' : 'var(--color-bg-muted-2)', borderRadius: 999, padding: '1px 6px' }}>
                  <span style={{ color: active ? 'var(--color-brand-turquesa-oscuro)' : 'var(--color-text-tertiary-3)', fontSize: 11, fontWeight: 700, lineHeight: '15px' }}>{counts[brand][st]}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Resumen */}
      <div style={{ background: 'var(--color-bg-subtle-3)', borderTop: '1px solid var(--color-border-default-3)', borderBottom: '1px solid var(--color-border-default-3)', alignSelf: 'stretch', padding: '8px 16px', flexShrink: 0, display: 'flex' }}>
        <span style={{ color: 'var(--color-text-tertiary-3)', fontSize: 11, fontWeight: 600, lineHeight: '15px' }}>
          {total} {total === 1 ? one : many} · más recientes primero
        </span>
      </div>

      {/* Listado */}
      <div className={s.scroll} style={{ alignSelf: 'stretch', flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {loading && leads.length === 0 && [0, 1, 2, 3].map((i) => (
          <div key={i} style={{ display: 'flex', gap: 12, padding: '12px 16px', borderBottom: '1px solid var(--color-border-default-3)' }}>
            <div style={{ width: 40, height: 40, borderRadius: 999, background: 'var(--color-bg-muted-2)' }} />
            <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}>
              <div style={{ height: 12, width: '55%', borderRadius: 6, background: 'var(--color-bg-muted-2)' }} />
              <div style={{ height: 10, width: '80%', borderRadius: 6, background: 'var(--color-bg-muted-2)' }} />
            </div>
          </div>
        ))}
        {!loading && leads.length === 0 && (
          <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--color-text-tertiary-3)', fontSize: 13 }}>
            {search ? 'Ningún chat coincide con la búsqueda.' : 'Aún no hay chats en esta etapa.'}
          </div>
        )}
        {leads.map((lead) => {
          const selected = lead._id === selectedId;
          const theme = BRAND_THEME[lead.brand];
          const unread = lead.unreadCount > 0;
          const lm = lead.lastMessage;
          const awaiting = lm?.direction === 'incoming' && lead.status !== 'descartado';
          const preview = lm
            ? `${lm.direction === 'outgoing' ? (lm.sender === 'ai' ? 'Bot: ' : 'Tú: ') : ''}${lm.content}`
            : (lead.aiSummary || leadService(lead) || 'Sin mensajes');
          const service = leadService(lead);
          const advisorName = lead.assignedAdvisor?.displayName;
          const dotColor = lead.status === 'descartado' ? 'var(--error-500)' : theme.accent;
          return (
            <button
              key={lead._id}
              onClick={() => onSelect(lead)}
              className={`${s.row} ${selected ? s.rowActive : ''}`}
              style={{
                alignSelf: 'stretch', display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 16px', flexShrink: 0, borderRadius: 0,
                ...(selected
                  ? { background: 'var(--color-brand-turquesa-claro)', borderLeft: '3px solid var(--color-brand-turquesa)' }
                  : { borderBottom: '1px solid var(--color-border-default-3)' }),
              }}
            >
              <div style={{ width: 40, height: 40, background: theme.soft, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
                <span style={{ color: theme.ink, fontSize: 13, fontWeight: 700, lineHeight: '18px' }}>{initials(leadDisplayName(lead))}</span>
              </div>
              <div style={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className={s.clamp1} style={{ flexGrow: 1, minWidth: 0, color: 'var(--color-text-primary-3)', fontSize: 14, fontWeight: unread ? 700 : 600, lineHeight: '20px' }}>{leadDisplayName(lead)}</span>
                  <span style={{ flexShrink: 0, color: unread ? 'var(--color-brand-turquesa-oscuro)' : 'var(--color-text-tertiary-3)', fontSize: 11, fontWeight: unread ? 700 : 500, lineHeight: '15px' }}>{listTime(lead.lastMessageAt || lead._createdAt)}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className={s.clamp1} style={{ flexGrow: 1, minWidth: 0, color: unread ? 'var(--color-text-primary-3)' : 'var(--color-text-secondary-3)', fontSize: 13, fontWeight: unread ? 500 : 400, lineHeight: '18px' }}>{preview}</span>
                  {unread && (
                    <div style={{ height: 20, minWidth: 20, background: 'var(--color-brand-turquesa)', borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingInline: 6, flexShrink: 0 }}>
                      <span style={{ color: 'var(--color-text-on-brand-3)', fontSize: 11, fontWeight: 700, lineHeight: '15px' }}>{lead.unreadCount}</span>
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                    <div style={{ width: 6, height: 6, background: dotColor, borderRadius: '50%', flexShrink: 0 }} />
                    <span className={s.clamp1} style={{ color: lead.status === 'descartado' ? 'var(--color-text-error)' : 'var(--color-text-tertiary-3)', fontSize: 11, fontWeight: 500, lineHeight: '15px' }}>
                      {lead.status === 'descartado' ? (lead.discardReason ? shortReason(lead.discardReason) : 'Descartado') : (service || 'Sin servicio')}
                    </span>
                  </div>
                  {awaiting && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                      <ClockIcon color="var(--color-state-warning-text)" />
                      <span style={{ color: 'var(--color-state-warning-text)', fontSize: 11, fontWeight: 600, lineHeight: '15px', whiteSpace: 'nowrap' }}>Sin responder</span>
                    </div>
                  )}
                  <div style={{ flexGrow: 1 }} />
                  {advisorName ? (
                    <div title={advisorName} style={{ width: 20, height: 20, background: 'var(--color-brand-verde-profundo)', borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
                      <span style={{ color: 'var(--color-text-on-brand-3)', fontSize: 8, fontWeight: 700, lineHeight: '11px' }}>{initials(advisorName)}</span>
                    </div>
                  ) : (
                    <div title="Sin asignar" style={{ width: 20, height: 20, border: '1px dashed var(--color-text-tertiary-3)', borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
                      <UserIcon color="var(--color-text-tertiary-3)" />
                    </div>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** El motivo de descarte puede ser largo: en el listado solo cabe una etiqueta corta. */
function shortReason(reason: string): string {
  const clean = reason.replace(/^motivo:\s*/i, '').trim();
  return clean.length > 28 ? `${clean.slice(0, 27)}…` : clean;
}
