'use client';

import { useEffect, useState } from 'react';
import { Btn, Card, EmptyState, PageHeader, StatusBadge, fileDate } from './kit';

// Oportunidades del perito (prototipo «CRM CNP | PERITUS», MatchingView con role «perito»): casos sin perito
// que coinciden con su especialidad. Nunca se muestra el cliente ni la contraparte.

interface Opp {
  id: string; code: string | null; title: string; disciplineLabel: string | null; priority: string;
  city: string | null; court: string | null; businessDays: number; deadline: string | null; interested: boolean;
}

function PriorityBadge({ priority }: { priority: string }) {
  const map: Record<string, { label: string; color: string; bg: string }> = {
    alta: { label: 'URGENTE', color: '#D97706', bg: '#FEF3C7' },
    urgente: { label: 'CRÍTICO', color: '#DC2626', bg: '#FEE2E2' },
  };
  const style = map[priority];
  if (!style) return null;
  return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold tracking-widest" style={{ color: style.color, backgroundColor: style.bg }}>{style.label}</span>;
}

export default function OportunidadesView() {
  const [items, setItems] = useState<Opp[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    void fetch('/api/panel/oportunidades').then(r => r.json()).then(j => { if (alive) setItems(j.success ? j.data : []); }).catch(() => { if (alive) setItems([]); });
    return () => { alive = false; };
  }, []);

  async function toggle(o: Opp) {
    setBusy(o.id); setError('');
    const res = await fetch('/api/panel/oportunidades', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ caseId: o.id, interested: !o.interested }) });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo registrar su interés'); return; }
    setItems(list => (list ?? []).map(x => (x.id === o.id ? { ...x, interested: !o.interested } : x)));
  }

  return (
    <>
      <PageHeader title="Oportunidades" subtitle="Casos disponibles según tu perfil y especialidad" />
      {error && <p role="alert" style={{ color: '#B91C1C', fontSize: 13, marginBottom: 12 }}>{error}</p>}
      {!items && <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>}
      {items && items.length === 0 && (
        <EmptyState title="Sin oportunidades disponibles" subtitle="No hay casos que coincidan con tu especialidad en este momento. CNP te notificará cuando surjan nuevas oportunidades." />
      )}
      <div className="flex flex-col gap-4">
        {(items ?? []).map(c => (
          <Card key={c.id} className="p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="font-mono-cnp" style={{ fontSize: 11, color: '#9BAAB8' }}>{c.code}</span>
                  <StatusBadge stage={4} />
                  <PriorityBadge priority={c.priority} />
                </div>
                <p style={{ fontSize: 16, fontWeight: 700, color: '#0F1923' }}>{c.title}</p>
                <p style={{ fontSize: 13, color: '#5E6E85', marginTop: 3 }}>{c.disciplineLabel ?? 'Sin especialidad definida'}{c.city ? ` · ${c.city}` : ''}</p>
                {c.court && <p style={{ fontSize: 12, color: '#9BAAB8', marginTop: 2 }}>{c.court}</p>}
              </div>
              <div className="flex flex-col gap-2">
                <Btn variant={c.interested ? 'secondary' : 'primary'} disabled={busy === c.id} onClick={() => void toggle(c)}>{c.interested ? 'Interés enviado ✓' : 'Mostrar interés'}</Btn>
                <Btn variant="secondary" onClick={() => setOpen(open === c.id ? null : c.id)}>{open === c.id ? 'Ocultar detalles' : 'Ver detalles'}</Btn>
              </div>
            </div>
            {open === c.id && (
              <dl className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 pt-4" style={{ borderTop: '1px solid #EEF1F6', margin: 0 }}>
                {[['Especialidad', c.disciplineLabel ?? '—'], ['Ciudad', c.city ?? '—'], ['Despacho', c.court ?? '—'], ['Prioridad', c.priority]].map(([term, value]) => (
                  <div key={term}><dt style={{ fontSize: 11, color: '#9BAAB8' }}>{term}</dt><dd style={{ fontSize: 13, fontWeight: 600, color: '#0F1923', margin: '2px 0 0', textTransform: term === 'Prioridad' ? 'capitalize' : 'none' }}>{value}</dd></div>
                ))}
              </dl>
            )}
            <div className="flex items-center gap-4 mt-4 pt-4" style={{ borderTop: '1px solid #EEF1F6', fontSize: 12.5, color: '#9BAAB8' }}>
              <span>Plazo: {c.businessDays} días hábiles</span>
              {c.deadline && <><span style={{ color: '#CBD5E1' }}>·</span><span>Vcto: {fileDate(c.deadline)}</span></>}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
