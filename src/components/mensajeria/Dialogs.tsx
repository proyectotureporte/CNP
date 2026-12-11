'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BRAND_THEME, IDLE_TILE, formatPhone, initials, leadDisplayName, leadService, type Brand, type InboxLead } from './helpers';
import s from './mensajeria.module.css';

function Shell({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className={s.overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={s.dialog} role="dialog" aria-modal="true" aria-label={title}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, lineHeight: 1.3 }}>{title}</h2>
        {subtitle && <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--color-text-secondary-3)', lineHeight: 1.4 }}>{subtitle}</p>}
        <div style={{ marginTop: 18 }}>{children}</div>
      </div>
    </div>
  );
}

const btnOutline = { height: 40, border: '1px solid var(--color-border-strong-2)', borderRadius: 10, padding: '0 16px', fontSize: 13, fontWeight: 600, background: 'var(--color-bg-surface-3)' } as const;
const btnPrimary = { height: 40, background: 'var(--color-brand-turquesa)', color: '#fff', borderRadius: 10, padding: '0 18px', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 } as const;

/** "Crear en CRM": un solo paso; solo se elige la marca (CNP o Peritus) porque ambas comparten el CRM. */
export function CreateCrmDialog({ lead, onClose, onConfirm }: { lead: InboxLead; onClose: () => void; onConfirm: (brand: Brand) => Promise<{ clientId: string; existing: boolean } | null> }) {
  const [brand, setBrand] = useState<Brand>(lead.brand);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ clientId: string; existing: boolean } | null>(null);
  const name = leadDisplayName(lead);
  const service = leadService(lead);

  async function confirm() {
    setBusy(true);
    const r = await onConfirm(brand);
    setBusy(false);
    if (r) setDone(r);
  }

  if (done) {
    return (
      <Shell title={done.existing ? 'Cliente vinculado' : 'Cliente creado en el CRM'} subtitle={done.existing ? 'Ya existía un cliente con este teléfono; el chat quedó vinculado a él.' : `${name} quedó registrado como prospecto de ${brand}.`} onClose={onClose}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button className={`${s.press} ${s.hoverSurface}`} style={btnOutline} onClick={onClose}>Cerrar</button>
          <Link href={`/crm/clients/${done.clientId}`} className={`${s.press} ${s.hoverBrand}`} style={{ ...btnPrimary, textDecoration: 'none' }}>Ver cliente</Link>
        </div>
      </Shell>
    );
  }

  return (
    <Shell title="Crear en CRM" subtitle="Se creará el cliente con los datos de este chat. Elige a qué marca pertenece." onClose={onClose}>
      <div style={{ background: 'var(--color-bg-subtle-3)', border: '1px solid var(--color-border-default-3)', borderRadius: 12, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 40, height: 40, borderRadius: 999, background: BRAND_THEME[lead.brand].soft, color: BRAND_THEME[lead.brand].ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, flexShrink: 0 }}>{initials(name)}</div>
        <div style={{ minWidth: 0 }}>
          <div className={s.clamp1} style={{ fontSize: 14, fontWeight: 700 }}>{name}</div>
          <div style={{ fontSize: 12, color: 'var(--color-text-secondary-3)' }}>{formatPhone(lead.phone)}{service ? ` · ${service}` : ''}</div>
        </div>
      </div>

      <div style={{ fontSize: 13, fontWeight: 700, margin: '18px 0 8px' }}>Marca del cliente</div>
      <div style={{ background: 'var(--color-bg-subtle-3)', borderRadius: 16, display: 'flex', gap: 4, padding: 4 }}>
        {(['CNP', 'Peritus'] as Brand[]).map((b) => {
          const active = b === brand;
          const t = BRAND_THEME[b];
          return (
            <button
              key={b}
              onClick={() => setBrand(b)}
              className={`${s.press} ${active ? '' : s.hoverMuted}`}
              style={{
                flex: '1 1 0', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px 8px 10px',
                ...(active ? { background: '#fff', border: `1.5px solid ${t.accent}`, boxShadow: '0px 4px 13.76px 0px rgba(18, 41, 43, 0.06)' } : { border: '1.5px solid transparent' }),
              }}
            >
              <div style={{ width: 30, height: 30, background: active ? t.tile : IDLE_TILE, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 14, fontWeight: 700 }}>{b[0]}</div>
              <span style={{ fontSize: 14, fontWeight: 700, color: active ? 'var(--color-text-primary-3)' : 'var(--color-text-secondary-3)' }}>{b}</span>
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 22 }}>
        <button className={`${s.press} ${s.hoverSurface}`} style={btnOutline} onClick={onClose} disabled={busy}>Cancelar</button>
        <button className={`${s.press} ${s.hoverBrand}`} style={btnPrimary} onClick={confirm} disabled={busy}>
          {busy && <div className={s.spinner} />}
          Crear en CRM
        </button>
      </div>
    </Shell>
  );
}

export function DiscardDialog({ lead, onClose, onConfirm }: { lead: InboxLead; onClose: () => void; onConfirm: (reason: string) => Promise<void> }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const quick = ['Fuera de cobertura', 'No responde', 'Servicio no ofrecido', 'Solo consulta'];
  return (
    <Shell title="Descartar lead" subtitle={`${leadDisplayName(lead)} pasará a Descartados. Podrás reactivarlo cuando quieras.`} onClose={onClose}>
      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Motivo del descarte</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
        {quick.map((q) => (
          <button key={q} onClick={() => setReason(q)} className={`${s.press} ${s.hoverMuted}`} style={{ background: reason === q ? 'var(--color-brand-turquesa-claro)' : 'var(--color-bg-muted-2)', borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary-3)' }}>{q}</button>
        ))}
      </div>
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        rows={3}
        placeholder="Ej.: el servicio está fuera de nuestra cobertura"
        className={s.focusRing}
        style={{ width: '100%', border: '1px solid var(--color-border-strong-2)', borderRadius: 12, padding: '10px 12px', fontSize: 13, lineHeight: 1.4, outline: 0, resize: 'vertical' }}
      />
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
        <button className={`${s.press} ${s.hoverSurface}`} style={btnOutline} onClick={onClose} disabled={busy}>Cancelar</button>
        <button
          className={s.press}
          style={{ ...btnPrimary, background: 'var(--error-700)' }}
          disabled={busy}
          onClick={async () => { setBusy(true); await onConfirm(reason.trim()); setBusy(false); }}
        >
          {busy && <div className={s.spinner} />}
          Descartar lead
        </button>
      </div>
    </Shell>
  );
}
