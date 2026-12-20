'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeftIcon, BellIcon, ChevronDownIcon, MessageIcon } from './icons';
import { Dropdown } from './Dropdown';
import { initials } from './helpers';
import s from './mensajeria.module.css';

export interface MeInfo { displayName: string; role: string; allRoles?: boolean }

const ROLE_LABEL: Record<string, string> = {
  admin: 'Maestro',
  administrativo: 'Administrativo',
  comercial_juridico: 'Asesor',
  junta: 'Gerencia',
  auditor: 'Auditor',
  perito: 'Perito',
};

const PRESENCE = [
  { key: 'online', label: 'En línea', color: 'var(--color-state-success)' },
  { key: 'away', label: 'Ausente', color: '#E5B040' },
] as const;

export function TopBar({ me }: { me: MeInfo | null }) {
  const router = useRouter();
  const [presence, setPresence] = useState<(typeof PRESENCE)[number]['key']>('online');

  useEffect(() => {
    const saved = window.localStorage.getItem('mensajeria-presence');
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lectura única de localStorage tras hidratar
    if (saved === 'online' || saved === 'away') setPresence(saved);
  }, []);
  const current = PRESENCE.find((p) => p.key === presence)!;

  async function logout() {
    const res = await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    router.push(data.redirect || '/login');
  }

  const name = me?.displayName || 'Usuario';
  const role = me?.allRoles && me.role !== 'admin' ? 'Administrador' : (ROLE_LABEL[me?.role || ''] || 'Asesor');

  return (
    <div
      style={{
        width: '100%', height: 64, background: 'var(--color-bg-surface-3)', borderBottom: '1px solid var(--color-border-default-3)',
        display: 'flex', alignItems: 'center', gap: 16, paddingInline: 24, flexShrink: 0,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-cnp-firma.png" alt="CNP" style={{ width: 72, height: 37, objectFit: 'cover', flexShrink: 0 }} />
      <div style={{ width: 1, height: 28, background: 'var(--color-border-default-3)', flexShrink: 0 }} />

      <Link
        href="/crm"
        className={`${s.press} ${s.hoverSurface}`}
        style={{
          border: '1px solid var(--color-border-default-3)', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 6,
          padding: '8px 12px 8px 10px', flexShrink: 0, overflow: 'hidden',
        }}
      >
        <ArrowLeftIcon color="var(--color-text-primary-3)" />
        <span style={{ color: 'var(--color-text-primary-3)', fontSize: 14, fontWeight: 700, lineHeight: '20px' }}>Volver al CRM</span>
      </Link>

      <div className={s.subtitleHide} style={{ display: 'flex', alignItems: 'center', gap: 10, overflow: 'hidden', minWidth: 0 }}>
        <div style={{ width: 32, height: 32, background: 'var(--color-brand-turquesa-claro)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
          <MessageIcon size={18} color="var(--color-text-primary-3)" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
          <span style={{ color: 'var(--color-text-primary-3)', fontSize: 16, fontWeight: 700, lineHeight: 1.25 }}>Chat CNP y Peritus</span>
          <span className={s.clamp1} style={{ color: 'var(--color-text-secondary-3)', fontSize: 12, fontWeight: 400, lineHeight: '17px' }}>
            Leads de WhatsApp organizados por marca y etapa.
          </span>
        </div>
      </div>

      <div style={{ flexGrow: 1, minWidth: 0 }} />

      <Dropdown
        align="right"
        minWidth={170}
        trigger={(open, toggle) => (
          <button
            onClick={toggle}
            className={`${s.press} ${s.hoverSurface}`}
            style={{
              background: 'var(--color-bg-surface-3)', border: '1px solid var(--color-border-strong-2)', borderRadius: 999,
              display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px 7px 12px', overflow: 'hidden',
            }}
          >
            <div style={{ width: 8, height: 8, background: current.color, borderRadius: '50%', flexShrink: 0 }} />
            <span style={{ color: 'var(--color-text-primary-3)', fontSize: 13, fontWeight: 600, lineHeight: '18px' }}>{current.label}</span>
            <span className={`${s.chevron} ${open ? s.chevronOpen : ''}`} style={{ display: 'flex' }}><ChevronDownIcon color="var(--color-text-primary-3)" /></span>
          </button>
        )}
      >
        {(close) => PRESENCE.map((p) => (
          <button
            key={p.key}
            className={`${s.menuItem} ${p.key === presence ? s.menuItemActive : ''}`}
            onClick={() => { setPresence(p.key); window.localStorage.setItem('mensajeria-presence', p.key); close(); }}
          >
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: p.color }} />
            {p.label}
          </button>
        ))}
      </Dropdown>

      <Link
        href="/crm/notifications"
        aria-label="Notificaciones"
        className={`${s.press} ${s.hoverMuted}`}
        style={{ width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
      >
        <BellIcon color="var(--color-text-primary-3)" />
      </Link>

      <Dropdown
        align="right"
        minWidth={190}
        trigger={(open, toggle) => (
          <button onClick={toggle} className={`${s.press}`} style={{ display: 'flex', alignItems: 'center', gap: 10, overflow: 'hidden' }}>
            <div style={{ width: 32, height: 32, background: 'var(--color-brand-verde-profundo)', borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
              <span style={{ color: 'var(--color-text-on-brand-3)', fontSize: 11, fontWeight: 700, lineHeight: '15px' }}>{initials(name)}</span>
            </div>
            <div className={s.subtitleHide} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
              <span style={{ color: 'var(--color-text-primary-3)', fontSize: 13, fontWeight: 600, lineHeight: '18px' }}>{name}</span>
              <span style={{ color: 'var(--color-text-tertiary-3)', fontSize: 11, fontWeight: 400, lineHeight: '15px' }}>{role}</span>
            </div>
            <span className={`${s.chevron} ${open ? s.chevronOpen : ''}`} style={{ display: 'flex' }}><ChevronDownIcon color="var(--color-text-primary-3)" /></span>
          </button>
        )}
      >
        {(close) => (
          <>
            <Link href="/crm/profile" className={s.menuItem} onClick={close}>Mi perfil</Link>
            <button className={s.menuItem} onClick={() => { close(); logout(); }} style={{ color: 'var(--color-text-error)' }}>Cerrar sesión</button>
          </>
        )}
      </Dropdown>
    </div>
  );
}
