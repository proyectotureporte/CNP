'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Cronograma del dictamen. Presentación idéntica al prototipo «CRM CNP | PERITUS» (DictamenPlanner);
// los estados vienen de la API real (`/api/cases/[id]/milestones`).

type Mode = 'perito' | 'auditor' | 'gerencia';
type StepKind = 'self' | 'meeting' | 'partial' | 'final';
type StepStatus = 'ready' | 'in-review' | 'changes' | 'counter' | 'manager-review' | 'done';
type StepView = StepStatus | 'locked';
type Tone = 'neutral' | 'blue' | 'green' | 'amber' | 'orange';
type PhaseState = 'done' | 'current' | 'changes' | 'pending';

type Step = { id: string; kind: StepKind; title: string; meta: string; percent?: number; description: string; reviewer: string };
type HistoryEvent = { title: string; detail?: string; date: string; actor: string; tone: Tone };
type StepState = { status: StepStatus; version: number; comment?: string; history: HistoryEvent[] };

interface ApiEvent { id: string; title: string; detail: string | null; actorLabel: string | null; tone: string; createdAt: string }
interface ApiDoc { id: string; fileName: string; version: number; fileSize: number | null }
interface Finding { severity: 'alta' | 'media' | 'baja'; section: string; issue: string; recommendation: string }
interface AiReview { id: string; kind: 'audit' | 'counter'; status: 'pending' | 'done' | 'error' | 'unconfigured'; verdict: 'ok' | 'observaciones' | null; summary: string | null; findings: Finding[]; error: string | null }
interface ApiMilestone { id: string; step: string; status: string; version: number; comment: string | null; events: ApiEvent[]; documents: ApiDoc[]; aiReviews: AiReview[] }
interface Payload {
  milestones: ApiMilestone[];
  deadline: { start: string | null; end: string | null; remaining: number | null; total: number | null };
}

const STEPS: Step[] = [
  { id: 'review', kind: 'self', title: 'Revisión del caso', meta: '1 día', reviewer: 'Perito',
    description: 'Revisar el caso y entender el proceso.' },
  { id: 'periferia', kind: 'meeting', title: 'Periferia del dictamen', meta: 'Reunión con gerencia', reviewer: 'Gerencia CNP',
    description: 'Estructura y alcance del dictamen. Requiere una reunión con gerencia para validar los avances.' },
  { id: 'parcial-1', kind: 'partial', title: 'Entrega parcial 1', meta: '25% del dictamen', percent: 25, reviewer: 'Auditor CNP',
    description: 'Primer avance del dictamen. Pasa a revisión del auditor con auditoría de IA.' },
  { id: 'parcial-2', kind: 'partial', title: 'Entrega parcial 2', meta: '40% del dictamen', percent: 40, reviewer: 'Auditor CNP',
    description: 'Segundo avance del dictamen. Pasa a revisión del auditor con auditoría de IA.' },
  { id: 'parcial-3', kind: 'final', title: 'Entrega parcial 3', meta: '100% del dictamen', percent: 100, reviewer: 'Auditor CNP · Gerencia',
    description: 'Dictamen completo. Requiere auditoría y contradictamen con IA, y solo se libera con la revisión y aprobación de gerencia.' },
];
const API_STEP = ['review', 'periferia', 'parcial_1', 'parcial_2', 'parcial_3'];

function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  const d = iso && value.length <= 10 ? new Date(+iso[1], +iso[2] - 1, +iso[3]) : new Date(value);
  return d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }).replace('.', '');
}

const needsAuditor = (step: Step, status: StepStatus) =>
  (step.kind === 'partial' || step.kind === 'final') && (status === 'in-review' || status === 'counter');
const needsManager = (step: Step, status: StepView) =>
  (step.kind === 'meeting' && status === 'in-review') || (step.kind === 'final' && status === 'manager-review');

/** Resumen del cronograma de un caso (tarjetas del Panel de Auditor / Gerencia). */
export function summarizeStates(states: StepState[]) {
  return {
    forManager: STEPS.filter((step, i) => needsManager(step, states[i].status)).length,
    pending: STEPS.filter((step, i) => needsAuditor(step, states[i].status)).length,
    returned: states.filter(state => state.status === 'changes').length,
    withManager: states.filter(state => state.status === 'manager-review').length,
  };
}

function toStates(milestones: ApiMilestone[]): StepState[] {
  return STEPS.map((_, i) => {
    const m = milestones.find(x => x.step === API_STEP[i]);
    const status = (m?.status ?? 'locked').replace('_', '-') as StepStatus;
    return {
      status: status === ('locked' as StepStatus) ? 'ready' : status,
      version: m?.version ?? 0,
      comment: m?.comment ?? undefined,
      history: (m?.events ?? []).map(e => ({
        title: e.title, detail: e.detail ?? undefined, date: formatDate(e.createdAt), actor: e.actorLabel ?? '',
        tone: (e.tone === 'red' ? 'orange' : e.tone) as Tone,
      })),
    };
  });
}

export function useCaseSchedule(caseId: string) {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    const res = await fetch(`/api/cases/${caseId}/milestones`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo cargar el cronograma'); return; }
    setError(''); setData(json.data);
  }, [caseId]);
  useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load]);
  return { data, error, reload: load };
}

/** Contador de días hábiles restantes para subir el dictamen. */
export function BusinessDaysCounter({ daysLeft, dueDate }: { daysLeft: number | null; dueDate: string | null }) {
  if (daysLeft === null) {
    return (
      <div className="rounded-xl flex flex-col justify-between flex-shrink-0" style={{ background: '#F8FAFC', border: '1px solid #E4E8F0', padding: '12px 16px', width: 216 }}>
        <span style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9BAAB8', lineHeight: 1.3 }}>Plazo para<br />subir el dictamen</span>
        <span className="mt-2" style={{ fontSize: 12, color: '#5E6E85' }}>El plazo empieza a contar cuando se confirme el pago de la entrada.</span>
      </div>
    );
  }
  const tone = daysLeft <= 5
    ? { fg: '#B91C1C', bg: '#FEF2F2', border: '#FECACA', label: 'Fecha límite próxima' }
    : daysLeft <= 10
      ? { fg: '#B45309', bg: '#FFFBEB', border: '#FDE68A', label: 'Atención al plazo' }
      : { fg: '#1D4ED8', bg: '#EEF3FD', border: '#BFDBFE', label: 'Dentro del plazo' };
  return (
    <div className="rounded-xl flex flex-col justify-between flex-shrink-0" style={{ background: tone.bg, border: `1px solid ${tone.border}`, padding: '12px 16px', width: 216 }}>
      <div>
        <div className="flex items-center justify-between gap-2">
          <span style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9BAAB8', lineHeight: 1.3 }}>
            Plazo para<br />subir el dictamen
          </span>
        </div>
        <div className="flex gap-2 mt-1.5 items-center justify-start">
          <span style={{ fontSize: 36, fontWeight: 700, lineHeight: 1, color: tone.fg, letterSpacing: '-0.03em' }}>{daysLeft}</span>
          <span style={{ fontSize: 12, color: '#5E6E85', paddingBottom: 3, lineHeight: 1.25 }}>días hábiles restantes</span>
        </div>
        <span className="inline-flex rounded-full mt-2" style={{ background: 'white', color: tone.fg, border: `1px solid ${tone.border}`, fontSize: 11, fontWeight: 600, padding: '2px 9px' }}>{tone.label}</span>
      </div>
      <span className="mt-2" style={{ fontSize: 12, color: '#5E6E85' }}>Límite: <strong style={{ color: '#0F1923' }}>{formatDate(dueDate)}</strong></span>
    </div>
  );
}

const TONES: Record<Tone, { bg: string; fg: string; border: string }> = {
  neutral: { bg: '#F1F5F9', fg: '#5E6E85', border: '#E4E8F0' },
  blue: { bg: '#EEF3FD', fg: '#1D4ED8', border: '#BFDBFE' },
  green: { bg: '#DCFCE7', fg: '#15803D', border: '#BBF7D0' },
  amber: { bg: '#FEF3C7', fg: '#B45309', border: '#FDE68A' },
  orange: { bg: '#FFEDD5', fg: '#C2410C', border: '#FED7AA' },
};

function statusInfo(step: Step, view: StepView): { label: string; tone: Tone } {
  switch (view) {
    case 'done':
      return { label: { self: 'Completada', meeting: 'Validada', partial: 'Aceptada', final: 'Liberada' }[step.kind], tone: 'green' };
    case 'in-review':
      return { label: step.kind === 'meeting' ? 'Pendiente de reunión' : 'En revisión', tone: 'amber' };
    case 'counter':
      return { label: 'Contradictamen en curso', tone: 'amber' };
    case 'manager-review':
      return { label: 'En revisión de gerencia', tone: 'amber' };
    case 'changes':
      return { label: 'Con comentarios', tone: 'orange' };
    case 'ready':
      return { label: 'En curso', tone: 'blue' };
    default:
      return { label: 'Bloqueada', tone: 'neutral' };
  }
}

/** Fases del flujo de revisión de cada etapa y su estado actual. */
function phasesFor(step: Step, view: StepView): { label: string; state: PhaseState }[] {
  const labels = {
    self: ['Revisar el caso y entender el proceso'],
    meeting: ['Reunión solicitada', 'Validación de avances por gerencia'],
    partial: ['Entrega enviada', 'Auditoría con IA', 'Aceptación del auditor'],
    final: ['Entrega enviada', 'Auditoría con IA', 'Contradictamen con IA', 'Aprobación de gerencia'],
  }[step.kind];
  const states: PhaseState[] = labels.map((_, i) => {
    if (view === 'done') return 'done';
    if (view === 'locked') return 'pending';
    if (view === 'ready') return i === 0 ? 'current' : 'pending';
    if (i === 0) return 'done';
    if (view === 'manager-review') return i === labels.length - 1 ? 'current' : 'done';
    if (view === 'counter') return i < 2 ? 'done' : i === 2 ? 'current' : 'pending';
    if (view === 'changes') return i === 1 ? 'changes' : 'pending';
    // En revisión: el auditor ejecuta la auditoría con IA.
    return i === 1 ? 'current' : 'pending';
  });
  return labels.map((label, i) => ({ label, state: states[i] }));
}

function Chip({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: Tone }) {
  const t = TONES[tone];
  return (
    <span className="inline-flex items-center gap-1 rounded-full"
      style={{ background: t.bg, color: t.fg, fontSize: 11, fontWeight: 600, padding: '2px 9px', whiteSpace: 'nowrap' }}>
      {children}
    </span>
  );
}

function Check({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size - 2} viewBox="0 0 14 11" fill="none">
      <path d="M1 5.5L5 9.5L13 1.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Lock() {
  return (
    <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
      <rect x="2.5" y="6" width="9" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M4.5 6V4.5a2.5 2.5 0 015 0V6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function Clock() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
      <circle cx="7" cy="7" r="5.3" stroke="currentColor" strokeWidth="1.4" />
      <path d="M7 4.2V7l1.9 1.3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CommentIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
      <path d="M2 3.5A1.5 1.5 0 013.5 2h7A1.5 1.5 0 0112 3.5v5A1.5 1.5 0 0110.5 10H6l-3 2.2V10h0A1 1 0 012 9V3.5z"
        stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

function StepIcon({ view, index }: { view: StepView; index: number }) {
  const look = {
    done: { bg: '#16A34A', fg: 'white', border: '#16A34A', icon: <Check /> },
    'in-review': { bg: '#FEF3C7', fg: '#B45309', border: '#F59E0B', icon: <Clock /> },
    'manager-review': { bg: '#FEF3C7', fg: '#B45309', border: '#F59E0B', icon: <Clock /> },
    counter: { bg: '#FEF3C7', fg: '#B45309', border: '#F59E0B', icon: <Clock /> },
    changes: { bg: '#FFEDD5', fg: '#C2410C', border: '#FB923C', icon: <CommentIcon /> },
    ready: { bg: '#0F2D6E', fg: 'white', border: '#0F2D6E', icon: index },
    locked: { bg: 'white', fg: '#9BAAB8', border: '#CBD5E1', icon: <Lock /> },
  }[view];
  return (
    <span className="rounded-full flex items-center justify-center flex-shrink-0"
      style={{ width: 30, height: 30, background: look.bg, color: look.fg, border: `1.5px solid ${look.border}`, fontSize: 12, fontWeight: 700 }}>
      {look.icon}
    </span>
  );
}

function PhaseDot({ state }: { state: PhaseState }) {
  const look = {
    done: { bg: '#16A34A', border: '#16A34A', fg: 'white' },
    current: { bg: '#FEF3C7', border: '#F59E0B', fg: '#B45309' },
    changes: { bg: '#FFEDD5', border: '#FB923C', fg: '#C2410C' },
    pending: { bg: 'white', border: '#CBD5E1', fg: '#CBD5E1' },
  }[state];
  return (
    <span className="rounded-full flex items-center justify-center flex-shrink-0"
      style={{ width: 20, height: 20, background: look.bg, border: `1.5px solid ${look.border}`, color: look.fg }}>
      {state === 'done' ? <Check size={10} /> : state === 'current' ? <Clock /> : state === 'changes' ? <CommentIcon /> : null}
    </span>
  );
}

const primaryBtn: React.CSSProperties = {
  fontSize: 12.5, fontWeight: 600, padding: '8px 14px', borderRadius: 8, border: '1px solid #0F2D6E',
  background: '#0F2D6E', color: 'white', cursor: 'pointer',
};
/** Documento de la entrega que el auditor o gerencia están revisando. */
function DocumentPreview({ doc }: { doc: ApiDoc }) {
  const size = doc.fileSize ? `${(doc.fileSize / 1048576).toFixed(1)} MB` : null;
  return (
    <div className="mt-5 rounded-lg overflow-hidden" style={{ border: '1px solid #E4E8F0' }}>
      <div className="flex items-center justify-between gap-3 flex-wrap" style={{ padding: '10px 14px', background: 'white' }}>
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="rounded flex items-center justify-center flex-shrink-0"
            style={{ width: 28, height: 32, background: '#FEE2E2', color: '#B91C1C', fontSize: 8.5, fontWeight: 700, letterSpacing: '0.04em' }}>
            {(doc.fileName.split('.').pop() ?? 'DOC').slice(0, 4).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate" style={{ fontSize: 12.5, fontWeight: 600, color: '#0F1923' }}>{doc.fileName}</p>
            <p style={{ fontSize: 11, color: '#9BAAB8' }}>Documento a revisar · v{doc.version}{size ? ` · ${size}` : ''}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <a href={`/api/documents/${doc.id}/download`} target="_blank" rel="noreferrer"
            style={{ fontSize: 11.5, fontWeight: 600, padding: '5px 10px', borderRadius: 7, border: '1px solid #CBD5E1', background: 'white', color: '#0F1923', cursor: 'pointer', textDecoration: 'none' }}>Abrir</a>
        </div>
      </div>
    </div>
  );
}

/** Revisión del auditor: check (aprobar) o comentarios que devuelven el hito al perito. */
function AiReviewBox({ review, title }: { review: AiReview | undefined; title: string }) {
  if (!review) return null;
  const sev = { alta: { bg: '#FEE2E2', fg: '#B91C1C' }, media: { bg: '#FEF3C7', fg: '#B45309' }, baja: { bg: '#F1F5F9', fg: '#5E6E85' } };
  return (
    <div className="mt-4 rounded-lg" style={{ border: '1px solid #E4E8F0', background: 'white', padding: '12px 14px' }}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9BAAB8' }}>{title} · IA</p>
        {review.status === 'done' && <Chip tone={review.verdict === 'ok' ? 'green' : 'orange'}>{review.verdict === 'ok' ? 'Sin observaciones' : 'Con observaciones'}</Chip>}
        {review.status === 'pending' && <Chip tone="amber">Analizando…</Chip>}
        {review.status === 'error' && <Chip tone="orange">Error</Chip>}
        {review.status === 'unconfigured' && <Chip>IA no configurada</Chip>}
      </div>
      {review.summary && <p style={{ fontSize: 12.5, color: '#0F1923', marginTop: 8, lineHeight: 1.5 }}>{review.summary}</p>}
      {review.error && <p style={{ fontSize: 12, color: '#B91C1C', marginTop: 8 }}>{review.error}</p>}
      {review.findings?.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {review.findings.map((f, i) => (
            <li key={i} className="rounded-lg" style={{ border: '1px solid #EEF1F6', background: '#FAFBFC', padding: '9px 12px' }}>
              <div className="flex items-center gap-2">
                <span className="inline-flex rounded-full" style={{ background: sev[f.severity].bg, color: sev[f.severity].fg, fontSize: 10.5, fontWeight: 700, padding: '1px 8px', textTransform: 'uppercase' }}>{f.severity}</span>
                <span style={{ fontSize: 11.5, color: '#5E6E85' }}>{f.section}</span>
              </div>
              <p style={{ fontSize: 12.5, color: '#0F1923', marginTop: 5, lineHeight: 1.45 }}>{f.issue}</p>
              <p style={{ fontSize: 12, color: '#5E6E85', marginTop: 3, lineHeight: 1.45 }}><strong>Sugerencia:</strong> {f.recommendation}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AuditorReview({ final, view, onApprove, onContradictamen, onReturn, onRunAi, aiConfigured, audit, counter, busy }: {
  final: boolean; view: StepView; onApprove: () => void; onContradictamen: () => void; onReturn: (comment: string) => void;
  onRunAi: (kind: 'audit' | 'counter') => void; aiConfigured: boolean | null; audit?: AiReview; counter?: AiReview; busy: boolean;
}) {
  const [commenting, setCommenting] = useState(false);
  const [draft, setDraft] = useState('');
  const afterAudit = view === 'counter';

  return (
    <div className="mt-5 rounded-lg" style={{ border: '1px solid #E4E8F0', background: '#FAFBFC', padding: '14px 16px' }}>
      <p style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9BAAB8' }}>
        {afterAudit ? 'Contradictamen' : 'Revisión del auditor'}
      </p>
      <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 4, lineHeight: 1.5 }}>
        {afterAudit
          ? 'La auditoría fue aprobada. Realice el contradictamen con IA y avise a gerencia que el dictamen está aprobado.'
          : final
            ? 'Dé check para aprobar la auditoría con IA o deje comentarios para devolver el hito al perito. Tras el check podrá hacer el contradictamen.'
            : 'Dé check para aprobar la entrega o deje comentarios para devolverla al perito. Se repite hasta que apruebe el hito.'}
      </p>
      <div className="flex items-center gap-2 flex-wrap mt-3">
        {(() => {
          const kind: 'audit' | 'counter' = afterAudit ? 'counter' : 'audit';
          const r = afterAudit ? counter : audit;
          const off = aiConfigured === false || r?.status === 'pending' || busy;
          return (
            <button disabled={off} onClick={() => onRunAi(kind)}
              style={{ ...primaryBtn, background: 'white', color: '#0F2D6E', borderColor: '#CBD5E1', opacity: off ? 0.55 : 1, cursor: off ? 'not-allowed' : 'pointer' }}>
              {aiConfigured === false ? 'IA no configurada' : r?.status === 'pending' ? 'Analizando con IA…' : r ? (afterAudit ? 'Repetir contradictamen con IA' : 'Auditar de nuevo con IA') : (afterAudit ? 'Contradictamen con IA' : 'Auditar con IA')}
            </button>
          );
        })()}
        {afterAudit ? (
          <button onClick={onContradictamen} style={primaryBtn}>Hacer contradictamen y avisar a gerencia</button>
        ) : (
          <button onClick={onApprove} className="inline-flex items-center gap-2"
            style={{ ...primaryBtn, background: '#16A34A', borderColor: '#16A34A' }}>
            <Check size={12} /> Dar check (aprobar)
          </button>
        )}
        {!commenting && (
          <button onClick={() => setCommenting(true)}
            style={{ ...primaryBtn, background: 'white', color: '#C2410C', borderColor: '#FDBA74' }}>
            Dejar comentarios
          </button>
        )}
      </div>
      {commenting && (
        <div className="mt-3">
          <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={3} autoFocus
            placeholder="Describa los cambios que el perito debe hacer en este hito…"
            style={{ width: '100%', fontSize: 13, lineHeight: 1.5, color: '#0F1923', padding: '10px 12px', borderRadius: 8,
              border: '1px solid #CBD5E1', background: 'white', resize: 'vertical', outline: 'none', fontFamily: 'inherit' }} />
          <div className="flex items-center gap-2 mt-2">
            <button disabled={!draft.trim()} onClick={() => onReturn(draft.trim())}
              style={{ ...primaryBtn, background: '#C2410C', borderColor: '#C2410C', opacity: draft.trim() ? 1 : 0.45, cursor: draft.trim() ? 'pointer' : 'not-allowed' }}>
              Devolver al perito
            </button>
            <button onClick={() => { setCommenting(false); setDraft(''); }}
              style={{ fontSize: 12.5, fontWeight: 600, color: '#5E6E85', background: 'none', border: 'none', cursor: 'pointer', padding: '8px 6px' }}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      <AiReviewBox review={audit} title="Auditoría" />
      <AiReviewBox review={counter} title="Contradictamen" />
    </div>
  );
}

/** Aprobación de gerencia: valida los avances de la Periferia o libera el dictamen final. */
function ManagerReview({ final, onApprove, onReturn }: { final: boolean; onApprove: () => void; onReturn: (comment: string) => void }) {
  const [commenting, setCommenting] = useState(false);
  const [draft, setDraft] = useState('');
  return (
    <div className="mt-5 rounded-lg" style={{ border: '1px solid #E4E8F0', background: '#FAFBFC', padding: '14px 16px' }}>
      <p style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9BAAB8' }}>Aprobación de gerencia</p>
      <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 4, lineHeight: 1.5 }}>
        {final
          ? 'El auditor aprobó la auditoría y realizó el contradictamen. Al aprobar, el dictamen se libera y se notifica al cliente en el Panel Abogado.'
          : 'El perito solicitó la reunión con gerencia. Valide los avances de la periferia del dictamen o envíe observaciones.'}
      </p>
      <div className="flex items-center gap-2 flex-wrap mt-3">
        <button onClick={onApprove} className="inline-flex items-center gap-2"
          style={{ ...primaryBtn, background: '#16A34A', borderColor: '#16A34A' }}>
          <Check size={12} /> {final ? 'Aprobar y liberar dictamen' : 'Validar avances'}
        </button>
        {!commenting && (
          <button onClick={() => setCommenting(true)}
            style={{ ...primaryBtn, background: 'white', color: '#C2410C', borderColor: '#FDBA74' }}>
            {final ? 'Devolver con comentarios' : 'Enviar observaciones'}
          </button>
        )}
      </div>
      {commenting && (
        <div className="mt-3">
          <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={3} autoFocus
            placeholder="Describa lo que el perito debe ajustar…"
            style={{ width: '100%', fontSize: 13, lineHeight: 1.5, color: '#0F1923', padding: '10px 12px', borderRadius: 8,
              border: '1px solid #CBD5E1', background: 'white', resize: 'vertical', outline: 'none', fontFamily: 'inherit' }} />
          <div className="flex items-center gap-2 mt-2">
            <button disabled={!draft.trim()} onClick={() => onReturn(draft.trim())}
              style={{ ...primaryBtn, background: '#C2410C', borderColor: '#C2410C', opacity: draft.trim() ? 1 : 0.45, cursor: draft.trim() ? 'pointer' : 'not-allowed' }}>
              Devolver al perito
            </button>
            <button onClick={() => { setCommenting(false); setDraft(''); }}
              style={{ fontSize: 12.5, fontWeight: 600, color: '#5E6E85', background: 'none', border: 'none', cursor: 'pointer', padding: '8px 6px' }}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Cronograma de elaboración del dictamen. */
export default function DictamenSchedule({ caseId, mode = 'perito', onChanged }: { caseId: string; mode?: Mode; onChanged?: () => void }) {
  const { data, error: loadError, reload } = useCaseSchedule(caseId);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const isAuditor = mode === 'auditor';
  const isManager = mode === 'gerencia';

  const states = data ? toStates(data.milestones) : null;

  useEffect(() => {
    if (!isAuditor) return;
    fetch(`/api/cases/${caseId}/milestones/parcial_1/ai`).then(r => r.json()).then(j => setAiConfigured(Boolean(j?.data?.configured))).catch(() => setAiConfigured(false));
  }, [caseId, isAuditor]);

  const pendingAi = data?.milestones.some(m => m.aiReviews.some(r => r.status === 'pending'));
  useEffect(() => {
    if (!pendingAi) return;
    const t = setInterval(() => void reload(), 4000);
    return () => clearInterval(t);
  }, [pendingAi, reload]);

  useEffect(() => {
    if (!states || selected !== null) return;
    const target = isAuditor ? states.findIndex((state, i) => needsAuditor(STEPS[i], state.status))
      : isManager ? states.findIndex((state, i) => needsManager(STEPS[i], state.status)) : -1;
    if (target !== -1) { setSelected(target); return; }
    const firstOpen = states.findIndex(state => state.status !== 'done');
    setSelected(firstOpen === -1 ? STEPS.length - 1 : firstOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (!states || !data || selected === null) {
    return loadError ? <p role="alert" style={{ color: '#B91C1C', fontSize: 13 }}>{loadError}</p> : <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando cronograma…</p>;
  }

  const viewOf = (index: number): StepView =>
    index > 0 && states[index - 1].status !== 'done' ? 'locked' : states[index].status;

  async function act(step: number, action: string, comment?: string) {
    setBusy(true); setError('');
    const res = await fetch(`/api/cases/${caseId}/milestones`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: API_STEP[step], action, comment }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo completar la acción'); return false; }
    await reload(); onChanged?.();
    return true;
  }

  async function uploadAndSubmit(step: number, file: File) {
    setBusy(true); setError('');
    const form = new FormData(); form.append('file', file);
    const res = await fetch(`/api/cases/${caseId}/milestones/${API_STEP[step]}/file`, { method: 'POST', body: form });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo subir el archivo'); return; }
    await act(step, 'submit');
  }

  async function runAi(step: number, kind: 'audit' | 'counter') {
    setBusy(true); setError('');
    const res = await fetch(`/api/cases/${caseId}/milestones/${API_STEP[step]}/ai`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(json.error || 'No se pudo iniciar la IA'); return; }
    await reload();
  }

  const doneCount = states.filter(state => state.status === 'done').length;
  const approvedPercent = STEPS.reduce((max, step, i) =>
    states[i].status === 'done' && step.percent ? Math.max(max, step.percent) : max, 0);

  const step = STEPS[selected];
  const apiMilestone = data.milestones.find(m => m.step === API_STEP[selected]);
  const state = states[selected];
  const view = viewOf(selected);
  const status = statusInfo(step, view);
  const phases = phasesFor(step, view);
  const nextVersion = state.version + 1;
  const docs = [...(apiMilestone?.documents ?? [])].sort((a, b) => b.version - a.version);
  const lastDoc = docs[0];
  const audit = apiMilestone?.aiReviews.find(r => r.kind === 'audit');
  const counter = apiMilestone?.aiReviews.find(r => r.kind === 'counter');
  const neededVersion = view === 'changes' ? state.version + 1 : 1;

  // Acciones del perito según la etapa y su estado.
  const sendEntrega = () => {
    if ((lastDoc?.version ?? 0) >= neededVersion) void act(selected, 'submit');
    else fileRef.current?.click();
  };
  const peritoAction = mode !== 'perito' ? null : (() => {
    if (view === 'ready') {
      if (step.kind === 'self') return { label: 'Marcar revisión como completada', run: () => act(selected, 'complete_review') };
      if (step.kind === 'meeting') return { label: 'Solicitar reunión con gerencia', run: () => act(selected, 'request_meeting') };
      return { label: step.kind === 'final' ? 'Enviar dictamen completo a revisión' : `Enviar entrega ${step.percent}% a revisión`, run: sendEntrega };
    }
    if (view === 'changes') {
      if (step.kind === 'meeting') return { label: 'Solicitar nueva reunión', run: () => act(selected, 'request_meeting') };
      return { label: `Enviar versión corregida (v${nextVersion})`, run: sendEntrega };
    }
    return null;
  })();

  const reviewer = (step.kind === 'partial' || step.kind === 'final') ? {
    approve: () => void act(selected, 'approve'),
    contradictamen: () => void act(selected, 'counter'),
    returnToExpert: (comment: string) => void act(selected, 'return', comment),
  } : null;
  const auditorCanAct = isAuditor && reviewer !== null && (view === 'in-review' || view === 'counter');

  const managerActions = step.kind === 'meeting' ? {
    approve: () => void act(selected, 'approve'),
    returnToExpert: (comment: string) => void act(selected, 'return', comment),
  } : step.kind === 'final' ? {
    approve: () => void act(selected, 'release'),
    returnToExpert: (comment: string) => void act(selected, 'return', comment),
  } : null;
  const managerCanAct = isManager && managerActions !== null && needsManager(step, view);

  const previousStep = STEPS[selected - 1];
  const lockedMessage = `Se habilita cuando «${previousStep?.title}» esté ${previousStep?.kind === 'meeting' ? 'validada' : previousStep?.kind === 'self' ? 'completada' : 'aceptada'}.`;
  const infoMessage: string | undefined = (() => {
    if (view === 'locked') return lockedMessage;
    if (isManager) {
      if (view === 'ready') return step.kind === 'meeting' ? 'El perito aún no ha solicitado la reunión.' : step.kind === 'self' ? 'Etapa gestionada por el perito.' : 'El perito aún no ha enviado esta entrega.';
      if (view === 'in-review') return step.kind === 'meeting' ? undefined : 'En revisión del auditor. Gerencia aprueba solo el dictamen final.';
      if (view === 'counter') return 'El auditor aprobó la auditoría y está realizando el contradictamen.';
      if (view === 'changes') return step.kind === 'meeting' ? 'Observaciones enviadas al perito.' : 'Devuelta al perito con comentarios.';
      if (view === 'manager-review') return undefined;
      return { self: 'Etapa completada por el perito.', meeting: 'Avances validados por gerencia.', partial: 'Entrega aceptada por el auditor.', final: 'Dictamen aprobado y liberado. El cliente fue notificado.' }[step.kind];
    }
    if (isAuditor) {
      const reviewable = step.kind === 'partial' || step.kind === 'final';
      if (view === 'ready') return reviewable ? 'El perito aún no ha enviado esta entrega.' : 'Etapa gestionada por el perito.';
      if (view === 'in-review') return reviewable ? undefined : 'Este hito se valida con gerencia y no requiere revisión del auditor.';
      if (view === 'changes') return reviewable
        ? `Devuelta al perito con sus comentarios. Volverá a su bandeja cuando envíe la v${state.version + 1}.`
        : 'Gerencia devolvió observaciones al perito.';
      if (view === 'counter') return undefined;
      if (view === 'manager-review') return 'Contradictamen realizado. Gerencia fue notificada y revisa el dictamen para liberarlo.';
      return { self: 'Etapa completada por el perito.', meeting: 'Gerencia validó los avances.', partial: 'Entrega aprobada con check.', final: 'Gerencia aprobó y liberó el dictamen.' }[step.kind];
    }
    if (view === 'in-review') return step.kind === 'meeting'
      ? 'Reunión solicitada. Gerencia validará los avances y el estado se actualizará aquí.'
      : 'El auditor está revisando la entrega con auditoría de IA. Recibirá su check o sus comentarios aquí.';
    if (view === 'counter') return 'El auditor aprobó la auditoría y está realizando el contradictamen con IA.';
    if (view === 'manager-review') return 'Auditoría y contradictamen aprobados. Gerencia fue notificada y está revisando el dictamen para liberarlo.';
    if (view === 'done') return { self: 'Etapa completada.', meeting: 'Gerencia validó los avances.', partial: 'El auditor aceptó esta entrega.', final: 'Gerencia aprobó y liberó el dictamen.' }[step.kind];
    return undefined;
  })();

  return (
    <div>
      <input ref={fileRef} type="file" accept=".pdf,.doc,.docx" className="hidden"
        onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void uploadAndSubmit(selected, f); }} />
      {error && <p role="alert" className="mb-3 rounded-lg" style={{ fontSize: 12.5, color: '#B91C1C', background: '#FEF2F2', border: '1px solid #FECACA', padding: '8px 12px' }}>{error}</p>}
      {/* Encabezado */}
      <div className="flex items-start justify-between gap-6">
        <div>
          <span style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9BAAB8' }}>
            Cronograma de elaboración del dictamen
          </span>
          <p style={{ fontSize: 13, color: '#5E6E85', marginTop: 4 }}>
            {isManager
              ? 'Valide los avances de la Periferia y apruebe el dictamen final cuando el auditor lo haya aprobado.'
              : isAuditor
                ? 'Revise las entregas con IA. Dé check para aprobar o deje comentarios para devolverlas al perito.'
                : 'Envíe cada entrega a revisión. El auditor la acepta o le envía comentarios para ajustarla.'}
          </p>
        </div>
        <div className="flex items-center gap-5 flex-shrink-0">
          <div className="text-right">
            <p style={{ fontSize: 11, color: '#9BAAB8' }}>Etapas completadas</p>
            <p style={{ fontSize: 15, fontWeight: 700, color: '#0F1923' }}>{doneCount} <span style={{ color: '#9BAAB8', fontWeight: 500 }}>/ {STEPS.length}</span></p>
          </div>
          <div style={{ width: 150 }}>
            <div className="flex justify-between" style={{ fontSize: 11 }}>
              <span style={{ color: '#9BAAB8' }}>Dictamen aceptado</span>
              <span style={{ fontWeight: 700, color: '#15803D' }}>{approvedPercent}%</span>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden mt-1.5" style={{ background: '#E4E8F0' }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${approvedPercent}%`, background: '#16A34A' }} />
            </div>
          </div>
        </div>
      </div>

      {/* Línea de tiempo horizontal */}
      <div className="mt-4 overflow-x-auto">
        <div style={{ minWidth: 780 }}>
          <div className="grid grid-cols-5 gap-3">
            {STEPS.map((item, index) => {
              const itemView = viewOf(index);
              const itemStatus = statusInfo(item, itemView);
              const isSelected = index === selected;
              return (
                <button key={item.id} onClick={() => setSelected(index)} className="text-left rounded-xl transition-colors"
                  style={{ padding: '12px 12px 14px', cursor: 'pointer',
                    background: isSelected ? '#F5F8FF' : 'transparent',
                    border: `1.5px solid ${isSelected ? '#1D4ED8' : '#E4E8F0'}` }}>
                  <div className="flex items-center gap-2">
                    <StepIcon view={itemView} index={index + 1} />
                    {index < STEPS.length - 1 && (
                      <span className="flex-1 rounded-full" style={{ height: 2, background: itemView === 'done' ? '#16A34A' : '#E4E8F0' }} />
                    )}
                  </div>
                  <p style={{ fontSize: 13.5, fontWeight: 650, color: itemView === 'locked' ? '#9BAAB8' : '#0F1923', marginTop: 10, lineHeight: 1.3 }}>{item.title}</p>
                  <p style={{ fontSize: 11.5, color: '#9BAAB8', marginTop: 2 }}>{item.meta}</p>
                  <div className="mt-2.5"><Chip tone={itemStatus.tone}>{itemStatus.label}</Chip></div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Detalle de la etapa seleccionada */}
      <div className="mt-4 rounded-xl grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" style={{ border: '1px solid #E4E8F0' }}>
        <div className="p-5">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 style={{ fontSize: 16, fontWeight: 700, color: '#0F1923', margin: 0 }}>{step.title}</h3>
            {step.percent !== undefined && <Chip tone="blue">{step.percent}%</Chip>}
            <Chip tone={status.tone}>{status.label}</Chip>
            {state.version > 0 && <span className="font-mono-cnp" style={{ fontSize: 11, color: '#9BAAB8' }}>v{state.version}</span>}
          </div>
          <p style={{ fontSize: 13, color: '#5E6E85', marginTop: 6, lineHeight: 1.5 }}>{step.description}</p>

          <p style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9BAAB8', marginTop: 18 }}>
            Flujo de revisión · {step.reviewer}
          </p>
          <div className="flex items-center flex-wrap gap-y-2 mt-2.5">
            {phases.map((phase, i) => (
              <div key={phase.label} className="flex items-center">
                <span className="flex items-center gap-2">
                  <PhaseDot state={phase.state} />
                  <span style={{ fontSize: 12.5, fontWeight: phase.state === 'pending' ? 500 : 600,
                    color: phase.state === 'pending' ? '#9BAAB8' : phase.state === 'changes' ? '#C2410C' : '#0F1923' }}>{phase.label}</span>
                </span>
                {i < phases.length - 1 && <span className="mx-3" style={{ width: 22, height: 1.5, background: phase.state === 'done' ? '#16A34A' : '#E4E8F0' }} />}
              </div>
            ))}
          </div>

          {view === 'changes' && state.comment && (
            <div className="rounded-lg mt-4 flex gap-3" style={{ background: '#FFF7ED', border: '1px solid #FED7AA', padding: '12px 14px' }}>
              <span style={{ color: '#C2410C', marginTop: 1 }}><CommentIcon /></span>
              <div>
                <p style={{ fontSize: 12, fontWeight: 600, color: '#C2410C' }}>
                  Comentarios {step.kind === 'meeting' || state.history.at(-1)?.actor === 'Gerencia CNP' ? 'de gerencia' : 'del auditor'}
                </p>
                <p style={{ fontSize: 13, color: '#0F1923', marginTop: 3, lineHeight: 1.5 }}>{state.comment}</p>
              </div>
            </div>
          )}

          <div className="mt-5 flex items-center gap-3 flex-wrap">
            {peritoAction && <button disabled={busy} onClick={peritoAction.run} style={{ ...primaryBtn, opacity: busy ? 0.55 : 1 }}>{peritoAction.label}</button>}
            {infoMessage && (
              <p className="flex items-start justify-start gap-2" style={{ fontSize: 12.5, lineHeight: 1.45,
                color: view === 'done' ? '#15803D' : view === 'locked' || view === 'ready' ? '#9BAAB8' : '#B45309' }}>
                {view === 'done' ? <Check /> : view === 'locked' ? <Lock /> : <Clock />}
                {infoMessage}
              </p>
            )}
          </div>

          {(isAuditor ? (step.kind === 'partial' || step.kind === 'final') : isManager && step.kind === 'final') && state.version > 0 && (
            lastDoc && <DocumentPreview doc={lastDoc} />
          )}

          {managerCanAct && managerActions && (
            <ManagerReview key={`${caseId}-${selected}-${view}-${state.version}`} final={step.kind === 'final'}
              onApprove={managerActions.approve} onReturn={managerActions.returnToExpert} />
          )}

          {auditorCanAct && reviewer && (
            <AuditorReview key={`${caseId}-${selected}-${view}-${state.version}`} final={step.kind === 'final'} view={view}
              onApprove={reviewer.approve} onContradictamen={reviewer.contradictamen} onReturn={reviewer.returnToExpert}
              onRunAi={kind => void runAi(selected, kind)} aiConfigured={aiConfigured} audit={audit} counter={counter} busy={busy} />
          )}
        </div>

        {/* Historial */}
        <div className="p-5 lg:border-l border-t lg:border-t-0" style={{ borderColor: '#E4E8F0', background: '#FAFBFC', borderBottomRightRadius: 12 }}>
          <p style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9BAAB8' }}>Historial</p>
          {state.history.length === 0 ? (
            <p style={{ fontSize: 12.5, color: '#9BAAB8', marginTop: 10 }}>Aún no hay movimientos en esta etapa.</p>
          ) : (
            <ol className="mt-3 flex flex-col" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {[...state.history].reverse().map((event, i, list) => (
                <li key={`${event.title}-${i}`} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className="rounded-full mt-1" style={{ width: 8, height: 8, background: TONES[event.tone].fg }} />
                    {i < list.length - 1 && <span className="flex-1" style={{ width: 1, background: '#E4E8F0', marginTop: 4 }} />}
                  </div>
                  <div className="pb-4 min-w-0">
                    <p style={{ fontSize: 12.5, fontWeight: 600, color: '#0F1923', lineHeight: 1.35 }}>{event.title}</p>
                    {event.detail && <p style={{ fontSize: 12, color: '#5E6E85', marginTop: 2, lineHeight: 1.45 }}>{event.detail}</p>}
                    <p style={{ fontSize: 11, color: '#9BAAB8', marginTop: 3 }}>{event.actor} · {event.date}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
