'use client';

import { useEffect, useState } from 'react';
import { leadDisplayName, type InboxLead } from './helpers';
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
