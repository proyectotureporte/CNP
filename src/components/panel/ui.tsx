'use client';

import type { CSSProperties, ReactNode } from 'react';

/** Tokens del rediseño V2 (prototipo «CRM CNP | PERITUS»). */
export const C = {
  bg: '#F4F6FA', surface: '#FFFFFF', border: '#E4E8F0', borderLight: '#EEF1F6',
  ink: '#0F1923', text: '#1A2436', muted: '#5E6E85', subtle: '#9BAAB8',
  navy: '#0F2D6E', blue: '#1D4ED8', blueLight: '#EEF3FD',
  green: '#16A34A', amber: '#D97706', red: '#DC2626',
} as const;

export type Tone = 'neutral' | 'blue' | 'green' | 'amber' | 'orange' | 'red';
export const TONES: Record<Tone, { bg: string; fg: string; border: string }> = {
  neutral: { bg: '#F1F5F9', fg: '#5E6E85', border: '#E4E8F0' },
  blue: { bg: '#EEF3FD', fg: '#1D4ED8', border: '#BFDBFE' },
  green: { bg: '#DCFCE7', fg: '#15803D', border: '#BBF7D0' },
  amber: { bg: '#FEF3C7', fg: '#B45309', border: '#FDE68A' },
  orange: { bg: '#FFEDD5', fg: '#C2410C', border: '#FED7AA' },
  red: { bg: '#FEE2E2', fg: '#B91C1C', border: '#FECACA' },
};

export function Pill({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  const t = TONES[tone];
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', fontSize: 11, fontWeight: 650, padding: '3px 9px', borderRadius: 999,
      background: t.bg, color: t.fg, border: `1px solid ${t.border}`, whiteSpace: 'nowrap' }}>{children}</span>
  );
}

export function Card({ children, style, pad = 20 }: { children: ReactNode; style?: CSSProperties; pad?: number }) {
  return <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: pad, ...style }}>{children}</div>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p style={{ fontSize: 10.5, fontWeight: 650, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.subtle }}>{children}</p>;
}

export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 flex-wrap" style={{ marginBottom: 22 }}>
      <div>
        <h1 style={{ fontSize: 24, fontWeight: 780, color: C.ink, letterSpacing: '-0.02em' }}>{title}</h1>
        {subtitle && <p style={{ fontSize: 13.5, color: C.muted, marginTop: 4 }}>{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export const btn = (variant: 'primary' | 'success' | 'warn' | 'ghost' | 'danger' = 'primary', disabled = false): CSSProperties => {
  const map = {
    primary: { background: C.navy, color: 'white', border: `1px solid ${C.navy}` },
    success: { background: C.green, color: 'white', border: `1px solid ${C.green}` },
    warn: { background: 'white', color: '#C2410C', border: '1px solid #FDBA74' },
    danger: { background: '#C2410C', color: 'white', border: '1px solid #C2410C' },
    ghost: { background: 'white', color: C.ink, border: '1px solid #CBD5E1' },
  }[variant];
  return { ...map, fontSize: 12.5, fontWeight: 650, padding: '8px 14px', borderRadius: 8, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1, fontFamily: 'inherit' };
};

export function Empty({ children }: { children: ReactNode }) {
  return <div style={{ padding: '36px 16px', textAlign: 'center', color: C.subtle, fontSize: 13.5 }}>{children}</div>;
}

export function Spinner() {
  return <div style={{ padding: 32, textAlign: 'center', color: C.subtle, fontSize: 13 }}>Cargando…</div>;
}

export const fmtDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';
export const fmtMoney = (n: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);
