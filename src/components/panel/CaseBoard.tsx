'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import DictamenSchedule, { BusinessDaysCounter } from './DictamenSchedule';
import { MyAvailabilityCard } from './DisponibilidadView';
import { Card, CaseMilestonesCompact, Chevron, PageHeader, SectionLabel, Stat, StatusBadge, stageOf } from './kit';

// Panel de Auditor / Panel del Perito / Cronograma del perito (Gerencia): estructura y estilos del prototipo.

interface BoardCase {
  id: string; code: string; title: string; discipline: string | null; clientName: string | null; brand: string;
  expert: { id: string | null; name: string; brand: string | null } | null;
  deadline: { start: string | null; end: string | null; remaining: number | null; total: number | null };
  finished: boolean;
  summary: { done: number; total: number; approvedPercent: number; forAuditor: number; forManager: number; returned: number };
  milestones: { step: string; status: string }[];
}

type Mode = 'perito' | 'auditor' | 'gerencia';

const isoDate = (v: string | null) => (v ? v.slice(0, 10) : 'Por definir');

function counts(c: BoardCase) {
  const withManager = c.milestones.filter(m => m.status === 'manager_review').length;
  return { pending: c.summary.forAuditor, returned: c.summary.returned, withManager, forManager: c.summary.forManager };
}

function CaseSection({ c, defaultOpen, mode, onChanged }: { c: BoardCase; defaultOpen: boolean; mode: 'auditor' | 'gerencia'; onChanged: () => void }) {
  const [open, setOpen] = useState(defaultOpen);
  const summary = counts(c);
  const chips = [
    mode === 'gerencia'
      ? summary.forManager > 0 && { label: 'Requiere su aprobación', bg: '#FEF3C7', fg: '#B45309' }
      : summary.pending > 0 && { label: 'Requiere su revisión', bg: '#FEF3C7', fg: '#B45309' },
    summary.returned > 0 && { label: 'Devuelto al perito', bg: '#FFEDD5', fg: '#C2410C' },
    summary.withManager > 0 && { label: 'En gerencia', bg: '#DCFCE7', fg: '#15803D' },
  ].filter(Boolean) as { label: string; bg: string; fg: string }[];

  return (
    <div className="bg-white rounded-xl card-shadow mb-5 overflow-hidden">
      <div className="flex items-start justify-between gap-6 p-6 pb-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="font-mono-cnp" style={{ fontSize: 11, color: '#9BAAB8' }}>{c.code}</span>
            <StatusBadge stage={stageOf(summary, c.finished, Boolean(c.expert))} />
            {chips.map(chip => (
              <span key={chip.label} className="inline-flex items-center rounded-full" style={{ background: chip.bg, color: chip.fg, fontSize: 11, fontWeight: 600, padding: '2px 9px' }}>{chip.label}</span>
            ))}
            {c.expert?.brand && <span className="inline-flex items-center rounded-full" style={{ background: '#F1F5F9', color: '#5E6E85', fontSize: 11, fontWeight: 600, padding: '2px 9px' }}>{c.expert.brand}</span>}
          </div>
          <h2 style={{ fontSize: 17, fontWeight: 700, color: '#0F1923', margin: 0 }}>{c.title}</h2>
          {c.discipline && <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 3 }}>{c.discipline}</p>}
        </div>
        <dl className="flex gap-8 flex-shrink-0" style={{ margin: 0 }}>
          {[['Perito', c.expert?.name ?? 'Por asignar'], ['Cliente', c.clientName ?? '—'], ['Fecha límite', isoDate(c.deadline.end)]].map(([term, value]) => (
            <div key={term}>
              <dt style={{ fontSize: 11, color: '#9BAAB8' }}>{term}</dt>
              <dd style={{ fontSize: 13, fontWeight: 600, color: '#0F1923', margin: '2px 0 0' }}>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="px-6 pb-5">
        <button onClick={() => setOpen(v => !v)} aria-expanded={open} className="inline-flex items-center gap-1.5"
          style={{ fontSize: 12.5, fontWeight: 600, color: '#1D4ED8', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
          {open ? 'Ocultar cronograma' : 'Ver cronograma'}
          <Chevron open={open} />
        </button>
      </div>
      <div className={open ? 'px-6 pb-6' : 'hidden'}>
        <div className="pt-5" style={{ borderTop: '1px solid #EEF1F6' }}>
          <DictamenSchedule caseId={c.id} mode={mode} onChanged={onChanged} />
        </div>
      </div>
    </div>
  );
}

/** Gerencia registra el enlace de anexos que el cliente ve junto al dictamen. */
function AnnexLink({ caseId }: { caseId: string }) {
  const [url, setUrl] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    fetch(`/api/cases/${caseId}/dictamen-annex`).then((r) => r.json()).then((j) => setUrl(j?.data?.url ?? '')).catch(() => undefined);
  }, [caseId]);
  async function save() {
    const res = await fetch(`/api/cases/${caseId}/dictamen-annex`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) });
    const json = await res.json().catch(() => ({}));
    setMsg(res.ok && json.success ? 'Enlace guardado' : json.error || 'No se pudo guardar');
  }
  return (
    <div className="mt-5 rounded-lg" style={{ border: '1px solid #E4E8F0', background: '#FAFBFC', padding: '14px 16px' }}>
      <SectionLabel>Anexos del dictamen</SectionLabel>
      <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 4 }}>Enlace donde el cliente consulta los anexos del dictamen liberado.</p>
      <div className="flex items-center gap-2 mt-3 flex-wrap">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" type="url"
          style={{ flex: 1, minWidth: 240, fontSize: 13, padding: '9px 12px', borderRadius: 8, border: '1px solid #CBD5E1', background: 'white', outline: 'none' }} />
        <button onClick={save} style={{ fontSize: 12.5, fontWeight: 600, padding: '8px 14px', borderRadius: 8, border: '1px solid #0F2D6E', background: '#0F2D6E', color: 'white', cursor: 'pointer' }}>Guardar enlace</button>
      </div>
      {msg && <p style={{ fontSize: 12, color: '#5E6E85', marginTop: 8 }}>{msg}</p>}
    </div>
  );
}

function PeritoCase({ c, onChanged }: { c: BoardCase; onChanged: () => void }) {
  const stage = stageOf(counts(c), c.finished, true);
  return (
    <div>
      <Card className="p-6 mb-5">
        <div className="flex items-stretch justify-between gap-6 mb-4">
          <div className="min-w-0 flex-1 flex flex-col">
            <div className="flex items-center gap-2 mb-2">
              <span className="font-mono-cnp" style={{ fontSize: 11, color: '#9BAAB8' }}>{c.code}</span>
              <StatusBadge stage={stage} />
            </div>
            <h2 style={{ fontSize: 17, fontWeight: 700, color: '#0F1923', margin: 0 }}>{c.title}</h2>
            {c.discipline && <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 3 }}>{c.discipline}</p>}
            <Link href={`/crm/cases/${c.id}`} className="self-start"
              style={{ textAlign: 'left', fontSize: 12.5, fontWeight: 600, color: '#1D4ED8', textDecoration: 'none', padding: 0, marginTop: 'auto', paddingTop: 10 }}>
              Abrir caso →
            </Link>
          </div>
          {!c.finished && <BusinessDaysCounter daysLeft={c.deadline.remaining} dueDate={c.deadline.end} />}
        </div>
        <div className="pt-4" style={{ borderTop: '1px solid #EEF1F6' }}>
          <div className="flex items-center justify-between mb-3">
            <SectionLabel>Hitos del dictamen</SectionLabel>
            <span style={{ fontSize: 11.5, fontWeight: 600, color: '#1D4ED8' }}>{c.summary.approvedPercent}% completado</span>
          </div>
          <CaseMilestonesCompact stage={stage} />
        </div>
      </Card>
      <Card className="p-6 mb-5">
        <DictamenSchedule caseId={c.id} mode="perito" onChanged={onChanged} />
      </Card>
    </div>
  );
}

export default function CaseBoard({ mode }: { mode: Mode }) {
  const { user } = useAuth();
  const params = useSearchParams();
  const focus = params.get('caso');
  const [cases, setCases] = useState<BoardCase[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/panel/cases');
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) { setError(json.error || 'No se pudieron cargar los casos'); return; }
    setError(''); setCases(json.data);
  }, []);
  useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load]);

  const list = (cases ?? []).filter(c => !focus || c.id === focus || mode !== 'perito');
  const totals = (cases ?? []).reduce((acc, c) => {
    const s = counts(c);
    return { pending: acc.pending + s.pending, returned: acc.returned + s.returned, withManager: acc.withManager + s.withManager, forManager: acc.forManager + s.forManager };
  }, { pending: 0, returned: 0, withManager: 0, forManager: 0 });

  const header = mode === 'perito'
    ? <PageHeader title="Mis Encargos" subtitle={`${user?.displayName ?? ''} · Vista del perito`} />
    : mode === 'auditor'
      ? <PageHeader title="Panel de Auditor" subtitle="Auditor CNP · Casos en curso" />
      : <PageHeader title="Cronograma del perito" subtitle="Gerencia CNP · Hitos que requieren su aprobación" />;

  return (
    <>
      {header}
      {error && <p role="alert" style={{ color: '#B91C1C', fontSize: 13 }}>{error}</p>}
      {mode === 'perito' && !user?.allRoles && <MyAvailabilityCard />}
      {mode === 'auditor' && cases && (
        <div className="grid gap-4 mb-7 grid-cols-2 xl:grid-cols-4">
          <Stat label="Casos en curso" value={cases.length} tone="#0F2D6E" hint="Con perito asignado" />
          <Stat label="Por revisar" value={totals.pending} tone="#B45309" hint="Entregas con IA pendientes" />
          <Stat label="Devueltos al perito" value={totals.returned} tone="#C2410C" hint="Esperando cambios" />
          <Stat label="En gerencia" value={totals.withManager} tone="#15803D" hint="Contradictamen realizado" />
        </div>
      )}
      {mode === 'gerencia' && cases && (
        <div className="grid gap-4 mb-7 grid-cols-2 xl:grid-cols-3">
          <Stat label="Casos en curso" value={cases.length} tone="#0F2D6E" hint="Con perito asignado" />
          <Stat label="Por aprobar" value={totals.forManager} tone="#B45309" hint="Periferia o dictamen final" />
          <Stat label="Devueltos al perito" value={totals.returned} tone="#C2410C" hint="Esperando cambios" />
        </div>
      )}
      {!cases && !error && <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>}
      {cases && list.length === 0 && (
        <div className="flex flex-col items-center justify-center py-24">
          <p style={{ fontSize: 16, fontWeight: 600, color: '#1A2436', marginBottom: 6 }}>{mode === 'perito' ? 'Aún no tiene casos asignados' : 'No hay casos en ejecución todavía'}</p>
          <p style={{ fontSize: 13.5, color: '#9BAAB8', textAlign: 'center', maxWidth: 340 }}>El plazo y el cronograma aparecen cuando el cliente paga la entrada.</p>
        </div>
      )}
      {mode === 'perito'
        ? list.map(c => <PeritoCase key={c.id} c={c} onChanged={load} />)
        : list.map(c => (
          <div key={c.id}>
            <CaseSection c={c} mode={mode} onChanged={load}
              defaultOpen={focus ? c.id === focus : mode === 'auditor' ? counts(c).pending > 0 : counts(c).forManager > 0} />
            {mode === 'gerencia' && c.finished && <div className="-mt-3 mb-5"><AnnexLink caseId={c.id} /></div>}
          </div>
        ))}
    </>
  );
}
