'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { WhatsappLeadNote } from '@/lib/types';
import {
  ChevronDownIcon, CircleCheckIcon, LockIcon, MoreIcon, PlusIcon, PlusNoteIcon, SendIcon, TransferIcon, UserIcon, XIcon, AttachIcon,
} from './icons';
import { Dropdown } from './Dropdown';
import { AdvisorOptions, LineChip } from './ConversationPanel';
import {
  BRAND_THEME, formatPhone, initials, leadDisplayName, leadService, noteStamp, shortName, stageOf, statusChipLabel,
  type Advisor, type InboxLead, type Stage,
} from './helpers';
import { LeadName } from './LeadName';
import s from './mensajeria.module.css';

interface Props {
  lead: InboxLead;
  notes: WhatsappLeadNote[];
  advisors: Advisor[];
  onAssign: (advisorId: string | null) => void;
  onStage: (stage: Stage) => void;
  onTags: (tags: string[]) => void;
  onName: (name: string) => void;
  onAddNote: (text: string) => Promise<boolean>;
  onQuote: () => void;
  onTemplate: () => void;
  onTransfer: () => void;
  onDiscard: () => void;
  onCreateCrm: () => void;
  className?: string;
}

const LABEL = { width: 118, flexShrink: 0, color: 'var(--color-text-tertiary-3)', fontSize: 12, fontWeight: 500, lineHeight: '17px' } as const;
const ROW = { minHeight: 28, alignSelf: 'stretch', display: 'flex', alignItems: 'center', gap: 8 } as const;
const TITLE = { color: 'var(--color-text-primary-3)', fontSize: 13, fontWeight: 700, lineHeight: '18px' } as const;

export function ContactPanel(p: Props) {
  const { lead, notes } = p;
  const theme = BRAND_THEME[lead.brand];
  const name = leadDisplayName(lead);
  const service = leadService(lead);
  const stage = stageOf(lead.status);
  const router = useRouter();
  const [advisorQuery, setAdvisorQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [tagInput, setTagInput] = useState(false);
  const [tagText, setTagText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [nameText, setNameText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const tags = lead.tags ?? [];
  const other = lead.brand === 'CNP' ? 'Peritus' : 'CNP';
  const advisorList = p.advisors.filter((a) => a.displayName.toLowerCase().includes(advisorQuery.trim().toLowerCase()));
  const converted = lead.convertedClient?._id;

  const stageLook = stage === 'descartados'
    ? { bg: 'var(--color-bg-error)', fg: 'var(--color-text-error)' }
    : stage === 'en_cotizacion'
      ? { bg: 'var(--color-bg-accent-subtle)', fg: 'var(--amarillo-800)' }
      : { bg: theme.soft, fg: theme.ink };

  async function saveNote() {
    if (!noteText.trim() || savingNote) return;
    setSavingNote(true);
    const ok = await p.onAddNote(noteText.trim());
    setSavingNote(false);
    if (ok) { setNoteText(''); setAdding(false); }
  }

  function addTag() {
    const t = tagText.trim();
    setTagText(''); setTagInput(false);
    if (t && !tags.some((x) => x.toLowerCase() === t.toLowerCase())) p.onTags([...tags, t]);
  }

  return (
    <div
      className={p.className}
      style={{
        width: 344, flexShrink: 0, background: 'var(--color-bg-surface-3)', border: '1px solid var(--color-border-default-3)', borderRadius: 16,
        alignSelf: 'stretch', display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}
    >
      <div className={s.scroll} style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: 20, flexGrow: 1, minHeight: 0 }}>
        {/* Encabezado */}
        <div style={{ alignSelf: 'stretch', display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
          <div style={{ width: 48, height: 48, background: theme.soft, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
            <span style={{ color: theme.ink, fontSize: 16, fontWeight: 700, lineHeight: '20px' }}>{initials(name)}</span>
          </div>
          <div style={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span className={s.clamp1} style={{ color: 'var(--color-text-primary-3)', fontSize: 15, fontWeight: 700, lineHeight: '21px' }}><LeadName lead={lead} /></span>
            <span style={{ color: 'var(--color-text-secondary-3)', fontSize: 12, fontWeight: 400, lineHeight: '17px' }}>{formatPhone(lead.phone)}</span>
          </div>
          <Dropdown
            align="right"
            minWidth={210}
            trigger={(_o, toggle) => (
              <button onClick={toggle} aria-label="Más opciones" className={`${s.press} ${s.hoverMuted}`} style={{ width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <MoreIcon color="var(--color-text-primary-3)" />
              </button>
            )}
          >
            {(close) => (
              <>
                <button className={s.menuItem} onClick={() => { navigator.clipboard?.writeText(formatPhone(lead.phone)); close(); }}>Copiar teléfono</button>
                {converted && <Link className={s.menuItem} href={`/crm/clients/${converted}`}>Abrir cliente en el CRM</Link>}
              </>
            )}
          </Dropdown>
        </div>

        {/* Información del lead */}
        <div style={{ borderTop: '1px solid var(--color-border-default-3)', alignSelf: 'stretch', display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 16, flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={TITLE}>Información del lead</span></div>
          <div style={ROW}>
            <span style={LABEL}>Nombre</span>
            {editingName ? (
              <input
                autoFocus
                value={nameText}
                maxLength={120}
                placeholder="Nombre completo"
                onChange={(e) => setNameText(e.target.value)}
                onBlur={() => { setEditingName(false); const v = nameText.trim(); if (v && v !== (lead.name || '').trim()) p.onName(v); }}
                onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { setNameText(lead.name || ''); setEditingName(false); } }}
                style={{ flexGrow: 1, minWidth: 0, height: 28, border: '1px solid var(--color-brand-turquesa)', borderRadius: 8, outline: 0, padding: '0 8px', fontSize: 14, fontWeight: 600, background: 'var(--color-bg-surface-3)' }}
              />
            ) : lead.name?.trim() ? (
              <button
                onClick={() => { setNameText(lead.name || ''); setEditingName(true); }}
                title="Editar nombre"
                className={s.press}
                style={{ color: 'var(--color-text-primary-3)', fontSize: 14, fontWeight: 600, lineHeight: '20px', textAlign: 'left' }}
              >{lead.name.trim()}</button>
            ) : (
              <button
                onClick={() => { setNameText(''); setEditingName(true); }}
                className={`${s.press} ${s.hoverTint}`}
                style={{ display: 'flex', alignItems: 'center', gap: 4, borderRadius: 8, padding: '2px 6px 2px 2px' }}
              >
                <PlusIcon size={14} color="var(--color-brand-turquesa-oscuro)" />
                <span style={{ color: 'var(--color-brand-turquesa-oscuro)', fontSize: 13, fontWeight: 600, lineHeight: '18px' }}>Agregar nombre</span>
              </button>
            )}
          </div>
          <div style={ROW}>
            <span style={LABEL}>Teléfono</span>
            <span style={{ color: 'var(--color-text-primary-3)', fontSize: 13, fontWeight: 600, lineHeight: '18px' }}>{formatPhone(lead.phone)}</span>
          </div>
          <div style={ROW}>
            <span style={LABEL}>Marca</span>
            <span style={{ color: 'var(--color-text-primary-3)', fontSize: 13, fontWeight: 600, lineHeight: '18px' }}>{lead.brand}</span>
          </div>
          <div style={ROW}>
            <span style={LABEL}>Servicio</span>
            {service ? <LineChip brand={lead.brand} label={service} /> : <span style={{ fontSize: 13, color: 'var(--color-text-tertiary-3)' }}>Sin definir</span>}
          </div>
          <div style={ROW}>
            <span style={LABEL}>Etapa</span>
            <Dropdown
              minWidth={190}
              trigger={(open, toggle) => (
                <button onClick={toggle} className={`${s.press} ${s.hoverBrand}`} style={{ background: stageLook.bg, borderRadius: 8, overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 4, padding: '4px 8px 4px 10px' }}>
                  <span style={{ color: stageLook.fg, fontSize: 12, fontWeight: 600, lineHeight: '17px', whiteSpace: 'nowrap' }}>{statusChipLabel(lead.status === 'convertido' ? 'completado' : lead.status)}</span>
                  <span className={`${s.chevron} ${open ? s.chevronOpen : ''}`} style={{ display: 'flex' }}><ChevronDownIcon color={stageLook.fg} /></span>
                </button>
              )}
            >
              {(close) => (['calificados', 'en_cotizacion', 'descartados'] as Stage[]).map((st) => (
                <button key={st} className={`${s.menuItem} ${st === stage ? s.menuItemActive : ''}`} onClick={() => { close(); if (st !== stage) p.onStage(st); }}>
                  {st === 'calificados' ? 'Lead calificado' : st === 'en_cotizacion' ? 'En cotización' : 'Descartado'}
                </button>
              ))}
            </Dropdown>
          </div>
          <div style={ROW}>
            <span style={LABEL}>Asesor asignado</span>
            <Dropdown
              minWidth={240}
              onSearch={setAdvisorQuery}
              searchPlaceholder="Buscar asesor…"
              trigger={(open, toggle) => (
                <button onClick={toggle} className={`${s.press} ${s.hoverSurface}`} style={{ background: 'var(--color-bg-surface-3)', border: '1px solid var(--color-border-strong-2)', borderRadius: 8, overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px 4px 6px' }}>
                  {lead.assignedAdvisor ? (
                    <>
                      <div style={{ width: 20, height: 20, background: 'var(--color-brand-verde-profundo)', borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                        <span style={{ color: 'var(--color-text-on-brand-3)', fontSize: 8, fontWeight: 700, lineHeight: '11px' }}>{initials(lead.assignedAdvisor.displayName)}</span>
                      </div>
                      <span style={{ color: 'var(--color-text-primary-3)', fontSize: 12, fontWeight: 600, lineHeight: '17px', whiteSpace: 'nowrap' }}>{lead.assignedAdvisor.displayName}</span>
                    </>
                  ) : (
                    <>
                      <div style={{ width: 20, height: 20, border: '1px dashed var(--color-text-tertiary-3)', borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><UserIcon color="var(--color-text-tertiary-3)" /></div>
                      <span style={{ color: 'var(--color-text-secondary-3)', fontSize: 12, fontWeight: 600, lineHeight: '17px' }}>Sin asignar</span>
                    </>
                  )}
                  <span className={`${s.chevron} ${open ? s.chevronOpen : ''}`} style={{ display: 'flex' }}><ChevronDownIcon color="var(--color-text-primary-3)" /></span>
                </button>
              )}
            >
              {(close) => <AdvisorOptions advisors={advisorList} current={lead.assignedAdvisorId} onPick={(id) => { p.onAssign(id); close(); }} small />}
            </Dropdown>
          </div>
        </div>

        {/* Etiquetas */}
        <div style={{ alignSelf: 'stretch', display: 'flex', flexDirection: 'column', gap: 10, flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={TITLE}>Etiquetas</span></div>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            {tags.map((t) => (
              <div key={t} style={{ background: 'var(--color-bg-muted-2)', borderRadius: 999, overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 4, padding: '3px 6px 3px 10px' }}>
                <span style={{ color: 'var(--color-text-secondary-3)', fontSize: 12, fontWeight: 600, lineHeight: '17px' }}>{t}</span>
                <button onClick={() => p.onTags(tags.filter((x) => x !== t))} aria-label={`Quitar ${t}`} className={s.press} style={{ display: 'flex' }}>
                  <XIcon color="var(--color-text-secondary-3)" />
                </button>
              </div>
            ))}
            {tagInput ? (
              <input
                autoFocus
                value={tagText}
                maxLength={30}
                onChange={(e) => setTagText(e.target.value)}
                onBlur={addTag}
                onKeyDown={(e) => { if (e.key === 'Enter') addTag(); if (e.key === 'Escape') { setTagText(''); setTagInput(false); } }}
                placeholder="Nueva etiqueta"
                style={{ width: 120, border: '1px dashed var(--color-border-strong-2)', borderRadius: 999, outline: 0, padding: '3px 10px', fontSize: 12, fontWeight: 600 }}
              />
            ) : (
              <button onClick={() => setTagInput(true)} className={`${s.press} ${s.hoverSurface}`} style={{ border: '1px dashed var(--color-border-strong-2)', borderRadius: 999, overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 4, padding: '3px 10px 3px 8px' }}>
                <PlusIcon color="var(--color-text-secondary-3)" />
                <span style={{ color: 'var(--color-text-secondary-3)', fontSize: 12, fontWeight: 600, lineHeight: '17px' }}>Agregar</span>
              </button>
            )}
          </div>
        </div>

        {/* Notas internas */}
        <div style={{ alignSelf: 'stretch', display: 'flex', flexDirection: 'column', gap: 10, flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={TITLE}>Notas internas</span>
            <div style={{ display: 'flex', background: 'var(--color-bg-muted-2)', borderRadius: 999, padding: '2px 8px' }}>
              <span style={{ color: 'var(--color-text-secondary-3)', fontSize: 11, fontWeight: 600, lineHeight: '15px' }}>{notes.length}</span>
            </div>
          </div>
          {notes.map((n) => (
            <div key={n._id} style={{ background: 'var(--color-state-warning-bg)', borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 4, padding: '10px 12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <LockIcon size={12} color="var(--color-state-warning-text)" />
                <span style={{ color: 'var(--color-state-warning-text)', fontSize: 11, fontWeight: 600, lineHeight: '15px' }}>{shortName(n.authorName)} · {noteStamp(n._createdAt)}</span>
              </div>
              <span style={{ color: 'var(--color-text-primary-3)', fontSize: 12, fontWeight: 400, lineHeight: '17px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{n.content}</span>
            </div>
          ))}
          {adding && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <textarea
                autoFocus
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                rows={3}
                placeholder="Escribe una nota interna…"
                style={{ width: '100%', resize: 'vertical', border: '1px solid var(--color-border-strong-2)', borderRadius: 10, padding: '8px 10px', fontSize: 12, lineHeight: 1.4, outline: 0, background: 'var(--color-state-warning-bg)' }}
              />
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button onClick={() => { setAdding(false); setNoteText(''); }} className={`${s.press} ${s.hoverSurface}`} style={{ height: 32, border: '1px solid var(--color-border-default-3)', borderRadius: 10, padding: '0 12px', fontSize: 12, fontWeight: 600 }}>Cancelar</button>
                <button onClick={saveNote} disabled={!noteText.trim() || savingNote} className={`${s.press} ${s.hoverBrand}`} style={{ height: 32, background: 'var(--color-brand-turquesa)', color: '#fff', borderRadius: 10, padding: '0 12px', fontSize: 12, fontWeight: 600 }}>Guardar nota</button>
              </div>
            </div>
          )}
          {!adding && (
            <button onClick={() => setAdding(true)} className={`${s.press} ${s.hoverTint}`} style={{ height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, paddingInline: 14, alignSelf: 'flex-start' }}>
              <PlusNoteIcon color="var(--color-brand-turquesa-oscuro)" />
              <span style={{ color: 'var(--color-brand-turquesa-oscuro)', fontSize: 13, fontWeight: 600, lineHeight: '18px' }}>Agregar nota interna</span>
            </button>
          )}
        </div>

        {/* Documentos del lead (los envía el cliente por WhatsApp) */}
        {lead.documents && lead.documents.length > 0 && (
          <div style={{ alignSelf: 'stretch', display: 'flex', flexDirection: 'column', gap: 10, flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={TITLE}>Documentos</span>
              <div style={{ display: 'flex', background: 'var(--color-bg-muted-2)', borderRadius: 999, padding: '2px 8px' }}>
                <span style={{ color: 'var(--color-text-secondary-3)', fontSize: 11, fontWeight: 600, lineHeight: '15px' }}>{lead.documents.length}</span>
              </div>
            </div>
            {lead.documents.map((d, i) => (
              <a key={i} href={d.fileUrl || '#'} target="_blank" rel="noopener noreferrer" className={`${s.press} ${s.hoverSurface}`} style={{ height: 40, border: '1px solid var(--color-border-default-3)', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 10, paddingInline: 12 }}>
                <AttachIcon size={16} color="var(--color-text-primary-3)" />
                <span className={s.clamp1} style={{ fontSize: 13, fontWeight: 600 }}>{d.fileName}</span>
              </a>
            ))}
          </div>
        )}

        {/* Acciones rápidas */}
        <div style={{ alignSelf: 'stretch', display: 'flex', flexDirection: 'column', gap: 10, flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={TITLE}>Acciones rápidas</span></div>
          {stage === 'calificados' && (
            <>
              <Action icon={<SendIcon color="var(--color-text-primary-3)" />} label="Enviar cotización" onClick={p.onQuote} />
              <Action icon={<TransferIcon color="var(--color-text-primary-3)" />} label="Mover a En cotización" onClick={() => p.onStage('en_cotizacion')} />
            </>
          )}
          {stage === 'en_cotizacion' && (
            <>
              <Action icon={<SendIcon color="var(--color-text-primary-3)" />} label="Reenviar cotización" onClick={p.onQuote} />
              <Action icon={<TransferIcon color="var(--color-text-primary-3)" />} label="Marcar como cliente" onClick={() => (converted ? router.push(`/crm/clients/${converted}`) : p.onCreateCrm())} />
            </>
          )}
          {stage === 'descartados' && (
            <>
              <Action icon={<SendIcon color="var(--color-text-primary-3)" />} label="Enviar plantilla" onClick={p.onTemplate} />
              <Action icon={<TransferIcon color="var(--color-text-primary-3)" />} label={`Transferir a ${other}`} onClick={p.onTransfer} />
            </>
          )}
          {stage !== 'en_cotizacion' && (converted ? (
            <Link href={`/crm/clients/${converted}`} className={`${s.press} ${s.hoverTint}`} style={crmStyle}>
              <UserIcon size={16} color="var(--color-brand-turquesa-oscuro)" />
              <span style={{ color: 'var(--color-brand-turquesa-oscuro)', fontSize: 13, fontWeight: 600, lineHeight: '18px' }}>Ver cliente en el CRM</span>
            </Link>
          ) : (
            <button onClick={p.onCreateCrm} className={`${s.press} ${s.hoverTint}`} style={crmStyle}>
              <UserIcon size={16} color="var(--color-brand-turquesa-oscuro)" />
              <span style={{ color: 'var(--color-brand-turquesa-oscuro)', fontSize: 13, fontWeight: 600, lineHeight: '18px' }}>Crear en CRM</span>
            </button>
          ))}
          {stage !== 'descartados' && (
            <Action icon={<CircleCheckIcon color="var(--color-text-error)" />} label="Descartar lead" danger onClick={p.onDiscard} />
          )}
        </div>
      </div>
    </div>
  );
}

const crmStyle = {
  height: 40, background: 'var(--color-brand-turquesa-claro)', border: '1px solid var(--color-brand-turquesa)', borderRadius: 10, overflow: 'hidden',
  alignSelf: 'stretch', display: 'flex', alignItems: 'center', gap: 10, paddingInline: 12, flexShrink: 0,
} as const;

function Action({ icon, label, onClick, danger }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`${s.press} ${s.hoverSurface}`}
      style={{
        height: 40, background: 'var(--color-bg-surface-3)', border: '1px solid var(--color-border-default-3)', borderRadius: 10, overflow: 'hidden',
        alignSelf: 'stretch', display: 'flex', alignItems: 'center', gap: 10, paddingInline: 12, flexShrink: 0,
      }}
    >
      {icon}
      <span style={{ color: danger ? 'var(--color-text-error)' : 'var(--color-text-primary-3)', fontSize: 13, fontWeight: 600, lineHeight: '18px' }}>{label}</span>
    </button>
  );
}
