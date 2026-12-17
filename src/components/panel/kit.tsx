'use client';

import type { CSSProperties, ReactNode } from 'react';

// Primitivas visuales del prototipo «CRM CNP | PERITUS» (App.tsx / AuditorView / GerenciaViews), sin cambios de estilo.

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <span style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9BAAB8' }}>
      {children}
    </span>
  );
}

export const labelStyle: CSSProperties = { fontSize: 10.5, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9BAAB8' };
export const primaryBtn: CSSProperties = { fontSize: 13, fontWeight: 600, padding: '9px 18px', borderRadius: 8, border: '1px solid #0F2D6E', background: '#0F2D6E', color: 'white', cursor: 'pointer' };
export const smallBtn: CSSProperties = { fontSize: 11.5, fontWeight: 600, padding: '5px 11px', borderRadius: 7, border: '1px solid #CBD5E1', background: 'white', color: '#0F1923', cursor: 'pointer' };

export function Card({ children, className = '', style = {}, onClick }: { children: ReactNode; className?: string; style?: CSSProperties; onClick?: () => void }) {
  return <div className={`bg-white rounded-xl card-shadow ${className}`} style={style} onClick={onClick}>{children}</div>;
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`bg-white rounded-xl card-shadow p-6 ${className}`}>{children}</div>;
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between mb-6">
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#0F1923', lineHeight: 1.2, margin: 0 }}>{title}</h1>
        {subtitle && <p style={{ fontSize: 13, color: '#9BAAB8', marginTop: 3 }}>{subtitle}</p>}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, tone, hint }: { label: string; value: number | string; tone: string; hint: string }) {
  return (
    <div className="bg-white rounded-xl card-shadow p-5">
      <SectionLabel>{label}</SectionLabel>
      <p style={{ fontSize: 30, fontWeight: 700, color: tone, lineHeight: 1, marginTop: 10, letterSpacing: '-0.02em' }}>{value}</p>
      <p style={{ fontSize: 12, color: '#9BAAB8', marginTop: 6 }}>{hint}</p>
    </div>
  );
}

export function Pill({ children, bg, fg }: { children: ReactNode; bg: string; fg: string }) {
  return (
    <span className="inline-flex items-center rounded-full" style={{ background: bg, color: fg, fontSize: 11, fontWeight: 600, padding: '2px 9px', whiteSpace: 'nowrap' }}>{children}</span>
  );
}

export function PdfBadge({ label = 'PDF' }: { label?: string }) {
  return (
    <span className="rounded flex items-center justify-center flex-shrink-0"
      style={{ width: 28, height: 32, background: '#FEE2E2', color: '#B91C1C', fontSize: 8.5, fontWeight: 700, letterSpacing: '0.04em' }}>{label}</span>
  );
}

export function Btn({ children, variant = 'primary', onClick, style = {}, disabled = false }: {
  children: ReactNode; variant?: 'primary' | 'secondary'; onClick?: () => void; style?: CSSProperties; disabled?: boolean;
}) {
  const base = variant === 'primary' ? { background: '#0F2D6E', color: 'white' } : { background: 'white', color: '#0F2D6E', border: '1px solid #0F2D6E' };
  return (
    <button onClick={onClick} disabled={disabled}
      style={{ ...base, fontSize: 13, fontWeight: 600, padding: '8px 18px', borderRadius: 8, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1, border: variant === 'secondary' ? '1.5px solid #0F2D6E' : 'none', ...style }}>
      {children}
    </button>
  );
}

export function EmptyState({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24">
      <p style={{ fontSize: 16, fontWeight: 600, color: '#1A2436', marginBottom: 6 }}>{title}</p>
      <p style={{ fontSize: 13.5, color: '#9BAAB8', textAlign: 'center', maxWidth: 340 }}>{subtitle}</p>
    </div>
  );
}

export function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 150ms' }}>
      <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const COLORS = ['#1B3252', '#1D4ED8', '#0F2D6E', '#0F766E', '#6D28D9', '#1B3A8F', '#0C4A6E'];
  const bg = COLORS[name.charCodeAt(0) % COLORS.length];
  return (
    <div className="rounded-full flex items-center justify-center flex-shrink-0" style={{ width: size, height: size, background: bg }}>
      <span style={{ fontSize: size * 0.38, fontWeight: 600, color: 'white' }}>{name.trim()[0]?.toUpperCase()}</span>
    </div>
  );
}

/** Etiqueta de etapa del caso (StatusBadge del prototipo). */
export function StageBadge({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11.5px] font-medium" style={{ color, backgroundColor: bg }}>{label}</span>
  );
}

export const STAGES = [
  'Solicitud recibida', 'Validación de información', 'Definición de especialidad', 'Búsqueda y selección de profesional', 'Asignación',
  'Desarrollo del encargo', 'Revisión técnica', 'Ajustes / Información adicional', 'Entrega', 'Sustentación', 'Cierre',
];
const STAGE_BADGE: Record<number, { label: string; color: string; bg: string }> = {
  4: { label: 'Selección perito', color: '#6D28D9', bg: '#EDE9FE' },
  6: { label: 'En desarrollo', color: '#0F2D6E', bg: '#DBEAFE' },
  7: { label: 'En revisión', color: '#6D28D9', bg: '#EDE9FE' },
  8: { label: 'Ajustes', color: '#D97706', bg: '#FEF3C7' },
  11: { label: 'Cerrado', color: '#16A34A', bg: '#DCFCE7' },
};

/** Etapa (1-11 del prototipo) de un caso según el avance real de su cronograma. */
export function stageOf(summary: { pending: number; returned: number; withManager: number }, finished: boolean, hasPerito: boolean): number {
  if (finished) return 11;
  if (summary.withManager > 0 || summary.pending > 0) return 7;
  if (summary.returned > 0) return 8;
  if (!hasPerito) return 4;
  return 6;
}

export function StatusBadge({ stage }: { stage: number }) {
  const { label, color, bg } = STAGE_BADGE[stage] ?? STAGE_BADGE[6];
  return <span className="inline-flex items-center px-2 py-0.5 rounded text-[11.5px] font-medium" style={{ color, backgroundColor: bg }}>{label}</span>;
}

const CLIENT_MILESTONES = [
  { stage: 1, label: 'Apertura' }, { stage: 5, label: 'Asignación' }, { stage: 6, label: 'Desarrollo' },
  { stage: 7, label: 'Revisión CNP' }, { stage: 9, label: 'Entrega' },
];

/** Hitos del caso (versión compacta del prototipo). */
export function CaseMilestonesCompact({ stage }: { stage: number }) {
  return (
    <div>
      <div className="flex items-start">
        {CLIENT_MILESTONES.map((milestone, index) => {
          const complete = stage > milestone.stage;
          const current = stage === milestone.stage || (index < CLIENT_MILESTONES.length - 1 && stage > milestone.stage && stage < CLIENT_MILESTONES[index + 1].stage);
          const color = complete ? '#16A34A' : current ? '#1D4ED8' : '#CBD5E1';
          return (
            <div key={milestone.label} className="flex-1 min-w-0">
              <div className="flex items-center">
                <div className="rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ width: 10, height: 10, background: complete ? '#16A34A' : current ? '#EEF3FD' : '#F4F6FA', border: `2px solid ${color}` }}>
                  {current && <div className="rounded-full" style={{ width: 4, height: 4, background: '#1D4ED8' }} />}
                </div>
                {index < CLIENT_MILESTONES.length - 1 && <div className="h-0.5 flex-1" style={{ background: complete ? '#86EFAC' : '#E4E8F0' }} />}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex justify-between mt-2">
        <span style={{ fontSize: 10.5, color: '#9BAAB8' }}>Apertura</span>
        <span style={{ fontSize: 10.5, fontWeight: 600, color: '#1D4ED8' }}>{STAGES[Math.min(stage - 1, STAGES.length - 1)]}</span>
        <span style={{ fontSize: 10.5, color: '#9BAAB8' }}>Entrega</span>
      </div>
    </div>
  );
}

/** Tamaño de archivo legible («2,4 MB»), como lo muestra el prototipo en listas de documentos. */
export function fileSize(bytes: number | string | null | undefined): string {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

/** Fecha corta del prototipo («22 sep 2026»). Las fechas sin hora se leen como locales. */
export function fileDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${String(date.getDate()).padStart(2, '0')} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

// ── Tablas y distintivos del prototipo (App.tsx / StatusBadge.tsx) ─────────────

export function ProgressBar({ value, color = '#1D4ED8' }: { value: number; color?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: '#E4E8F0' }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
      </div>
      <span className="font-mono-cnp w-7 text-right flex-shrink-0" style={{ fontSize: 11.5, color: '#9BAAB8' }}>{Math.round(value)}%</span>
    </div>
  );
}

export function THead({ cols }: { cols: string[] }) {
  return (
    <thead>
      <tr style={{ borderBottom: '1px solid #EEF1F6' }}>
        {cols.map(h => (
          <th key={h} className="text-left px-5 py-3"
            style={{ fontSize: 11, fontWeight: 600, color: '#9BAAB8', textTransform: 'uppercase', letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>{h}</th>
        ))}
      </tr>
    </thead>
  );
}

export function TRow({ children, onClick, last }: { children: ReactNode; onClick?: () => void; last?: boolean }) {
  return (
    <tr onClick={onClick} style={{ borderBottom: last ? 'none' : '1px solid #F4F6FA', cursor: onClick ? 'pointer' : 'default' }}
      onMouseEnter={e => onClick && ((e.currentTarget as HTMLElement).style.background = '#F8FAFC')}
      onMouseLeave={e => onClick && ((e.currentTarget as HTMLElement).style.background = 'transparent')}>
      {children}
    </tr>
  );
}

export function TD({ children, mono, muted }: { children: ReactNode; mono?: boolean; muted?: boolean }) {
  return (
    <td className={`px-5 py-3.5 ${mono ? 'font-mono-cnp' : ''}`}
      style={{ fontSize: mono ? 11.5 : 13.5, color: muted ? '#9BAAB8' : '#0F1923', whiteSpace: 'nowrap' }}>{children}</td>
  );
}

export type DocStatus = 'received' | 'review' | 'approved' | 'pending' | 'final';
const DOC_STATUS: Record<DocStatus, { label: string; color: string; bg: string }> = {
  received: { label: 'Recibido', color: '#1D4ED8', bg: '#EEF3FD' },
  review: { label: 'En revisión', color: '#6D28D9', bg: '#EDE9FE' },
  approved: { label: 'Aprobado', color: '#16A34A', bg: '#DCFCE7' },
  pending: { label: 'Pendiente', color: '#D97706', bg: '#FEF3C7' },
  final: { label: 'Final', color: '#0F766E', bg: '#CCFBF1' },
};
export function DocStatusBadge({ status }: { status: DocStatus }) {
  const { label, color, bg } = DOC_STATUS[status];
  return <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium" style={{ color, backgroundColor: bg }}>{label}</span>;
}

export type Availability = 'available' | 'busy' | 'unavailable';
export const AVAILABILITY: Record<Availability, { label: string; color: string }> = {
  available: { label: 'Disponible', color: '#16A34A' },
  busy: { label: 'Ocupado', color: '#D97706' },
  unavailable: { label: 'No disponible', color: '#DC2626' },
};
export function AvailabilityDot({ status }: { status: Availability }) {
  const { label, color } = AVAILABILITY[status];
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
      <span className="text-[12.5px] font-medium" style={{ color }}>{label}</span>
    </span>
  );
}
