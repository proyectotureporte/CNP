'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { PageHeader, Pill, labelStyle, primaryBtn, smallBtn } from '@/components/panel/kit';
import { longDate } from '@/components/panel/abogado';

// Ranking de peritos (prototipo: ExpertRankingView) con las calificaciones reales de Gerencia.

const CRITERIA: Array<{ id: 'quality' | 'deadlines' | 'clarity' | 'communication'; label: string }> = [
  { id: 'quality', label: 'Calidad técnica' }, { id: 'deadlines', label: 'Cumplimiento de plazos' },
  { id: 'clarity', label: 'Claridad' }, { id: 'communication', label: 'Comunicación' },
];
interface Expert { id: string; name: string; brand: string | null; ratings: number; overall: number; quality: number; deadlines: number; clarity: number; communication: number; casesDelivered: number; casesActive: number }
interface Unrated { id: string; caseCode: string; title: string; expertId: string }
interface Recent { expertId: string; expertName: string; caseCode: string | null; overall: number; comment: string | null; createdAt: string }

function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`bg-white rounded-xl card-shadow p-6 ${className}`}>{children}</div>;
}

function Stars({ value, onChange, size = 18 }: { value: number; onChange?: (value: number) => void; size?: number }) {
  return (
    <span className="inline-flex items-center" style={{ gap: 2 }}>
      {[1, 2, 3, 4, 5].map(n => {
        const filled = Math.round(value) >= n;
        const star = <span style={{ fontSize: size, lineHeight: 1, color: filled ? '#F59E0B' : '#D5DCE6' }}>★</span>;
        return onChange
          ? <button key={n} type="button" onClick={() => onChange(n)} aria-label={`${n} de 5`} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>{star}</button>
          : <span key={n}>{star}</span>;
      })}
    </span>
  );
}

function RatingForm({ expert, cases, onClose, onSaved }: { expert: Expert; cases: Unrated[]; onClose: () => void; onSaved: () => void }) {
  const [caseId, setCaseId] = useState(cases[0]?.id ?? 'general');
  const [scores, setScores] = useState<number[]>(CRITERIA.map(() => 0));
  const [comment, setComment] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const ready = scores.every(score => score > 0);

  async function save() {
    setBusy(true); setError('');
    const res = await fetch('/api/panel/gerencia/ranking', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expertUserId: expert.id, caseId: caseId === 'general' ? undefined : caseId, scores: Object.fromEntries(CRITERIA.map((c, i) => [c.id, scores[i]])), comment: comment.trim() }) });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo guardar'); return; }
    onSaved(); onClose();
  }

  return (
    <Panel className="mb-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span style={labelStyle}>Calificar perito</span>
          <h3 style={{ fontSize: 17, fontWeight: 700, color: '#0F1923', margin: '4px 0 0' }}>{expert.name}</h3>
          <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 2 }}>{expert.brand === 'Peritus' ? 'PERITUS' : 'CNP'}</p>
        </div>
        <button onClick={onClose} style={{ ...smallBtn, border: 'none', color: '#5E6E85' }}>Cerrar</button>
      </div>
      <label className="block mt-4" style={{ fontSize: 12, color: '#9BAAB8' }}>
        Caso evaluado
        <select value={caseId} onChange={e => setCaseId(e.target.value)}
          style={{ display: 'block', marginTop: 4, fontSize: 13, color: '#0F1923', padding: '7px 10px', borderRadius: 8, border: '1px solid #CBD5E1', background: 'white', minWidth: 280 }}>
          {cases.map(c => <option key={c.id} value={c.id}>{c.caseCode} · {c.title}</option>)}
          <option value="general">Evaluación general</option>
        </select>
      </label>
      <div className="grid gap-x-8 gap-y-3 mt-5 sm:grid-cols-2">
        {CRITERIA.map((criterion, i) => (
          <div key={criterion.id} className="flex items-center justify-between gap-3" style={{ padding: '8px 0', borderBottom: '1px solid #F4F6FA' }}>
            <span style={{ fontSize: 13, color: '#0F1923' }}>{criterion.label}</span>
            <Stars value={scores[i]} onChange={value => setScores(prev => prev.map((s, j) => j === i ? value : s))} />
          </div>
        ))}
      </div>
      <textarea value={comment} onChange={e => setComment(e.target.value)} rows={2} placeholder="Comentario (opcional)"
        style={{ width: '100%', marginTop: 14, fontSize: 13, lineHeight: 1.5, padding: '10px 12px', borderRadius: 8, border: '1px solid #CBD5E1', resize: 'vertical', outline: 'none', fontFamily: 'inherit' }} />
      {error && <p role="alert" style={{ color: '#B91C1C', fontSize: 13, marginTop: 8 }}>{error}</p>}
      <div className="flex items-center gap-3 mt-3">
        <button disabled={!ready || busy} onClick={save} style={{ ...primaryBtn, opacity: ready ? 1 : 0.45, cursor: ready ? 'pointer' : 'not-allowed' }}>Guardar calificación</button>
        {!ready && <span style={{ fontSize: 12, color: '#9BAAB8' }}>Califique los cuatro criterios.</span>}
      </div>
    </Panel>
  );
}

export default function RankingPage() {
  const [data, setData] = useState<{ experts: Expert[]; unrated: Unrated[]; recent: Recent[] } | null>(null);
  const [error, setError] = useState('');
  const [rating, setRating] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/panel/gerencia/ranking');
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo cargar el ranking'); return; }
    setData(json.data);
  }, []);
  useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load]);

  if (!data) return error ? <p role="alert" style={{ color: '#B91C1C', fontSize: 13 }}>{error}</p> : <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>;

  const ranked = [...data.experts].sort((a, b) => b.overall - a.overall || b.ratings - a.ratings).map((expert, i) => ({ expert, position: i + 1 }));
  const podiumColor = ['#F59E0B', '#94A3B8', '#B45309'];
  const brandLabel = (b: string | null) => (b === 'Peritus' ? 'PERITUS' : 'CNP');
  const ratingExpert = rating ? data.experts.find(e => e.id === rating) : null;

  return (
    <>
      <PageHeader title="Ranking de peritos" subtitle="Calificación de gerencia por calidad técnica, plazos, claridad y comunicación" />

      <div className="grid gap-4 mb-5 md:grid-cols-3">
        {ranked.slice(0, 3).map(({ expert, position }) => (
          <Panel key={expert.id}>
            <div className="flex items-center justify-between">
              <span className="rounded-full flex items-center justify-center" style={{ width: 28, height: 28, background: podiumColor[position - 1], color: 'white', fontSize: 13, fontWeight: 700 }}>{position}</span>
              <span style={{ fontSize: 11.5, color: '#9BAAB8' }}>{expert.ratings} calificaciones</span>
            </div>
            <p style={{ fontSize: 15, fontWeight: 700, color: '#0F1923', marginTop: 12 }}>{expert.name}</p>
            <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 2 }}>{brandLabel(expert.brand)}</p>
            <div className="flex items-center gap-2 mt-3">
              <span style={{ fontSize: 26, fontWeight: 700, color: '#0F2D6E', lineHeight: 1 }}>{expert.ratings ? expert.overall.toFixed(2) : '—'}</span>
              <Stars value={expert.overall} size={15} />
            </div>
          </Panel>
        ))}
      </div>

      {data.unrated.length > 0 && (
        <Panel className="mb-5">
          <span style={labelStyle}>Dictámenes entregados por calificar</span>
          <div className="flex flex-col mt-3">
            {data.unrated.slice(0, 6).map(u => (
              <div key={u.id} className="flex items-center justify-between gap-3" style={{ padding: '10px 0', borderBottom: '1px solid #F4F6FA' }}>
                <p style={{ fontSize: 13, color: '#0F1923' }}><strong className="font-mono-cnp" style={{ fontSize: 12 }}>{u.caseCode}</strong> · {u.title} · <span style={{ color: '#5E6E85' }}>{data.experts.find(e => e.id === u.expertId)?.name}</span></p>
                <button style={smallBtn} onClick={() => setRating(u.expertId)}>Calificar</button>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {ratingExpert && <RatingForm key={ratingExpert.id} expert={ratingExpert} cases={data.unrated.filter(u => u.expertId === ratingExpert.id)} onClose={() => setRating(null)} onSaved={() => void load()} />}

      <div className="bg-white rounded-xl card-shadow overflow-hidden">
        {ranked.length === 0 && <p style={{ padding: 24, fontSize: 13, color: '#9BAAB8' }}>No hay peritos activos.</p>}
        {ranked.map(({ expert, position }) => (
          <div key={expert.id} className="flex items-center gap-5 flex-wrap" style={{ padding: '16px 20px', borderBottom: '1px solid #F4F6FA' }}>
            <span style={{ width: 24, fontSize: 15, fontWeight: 700, color: position <= 3 ? '#0F2D6E' : '#9BAAB8' }}>{position}</span>
            <div className="min-w-0" style={{ flex: '1 1 200px' }}>
              <p style={{ fontSize: 14, fontWeight: 650, color: '#0F1923' }}>{expert.name} <Pill bg="#EEF3FD" fg="#1D4ED8">{brandLabel(expert.brand)}</Pill></p>
              <p style={{ fontSize: 12, color: '#5E6E85' }}>{expert.casesDelivered} entregados · {expert.casesActive} activos · {expert.ratings} calificaciones</p>
            </div>
            <div className="grid grid-cols-4 gap-3" style={{ flex: '2 1 320px' }}>
              {CRITERIA.map(criterion => {
                const v = expert.ratings ? expert[criterion.id] : 0;
                return (
                  <div key={criterion.id} title={`${criterion.label}: ${v.toFixed(2)}`}>
                    <div className="flex justify-between" style={{ fontSize: 10.5, color: '#9BAAB8' }}>
                      <span className="truncate">{criterion.label.split(' ')[0]}</span><span>{expert.ratings ? v.toFixed(1) : '—'}</span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden mt-1" style={{ background: '#E4E8F0' }}>
                      <div className="h-full rounded-full" style={{ width: `${(v / 5) * 100}%`, background: '#1D4ED8' }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="text-right" style={{ width: 84 }}>
              <p style={{ fontSize: 18, fontWeight: 700, color: '#0F1923', lineHeight: 1 }}>{expert.ratings ? expert.overall.toFixed(2) : '—'}</p>
              <Stars value={expert.overall} size={12} />
            </div>
            <button style={smallBtn} onClick={() => setRating(expert.id)}>Calificar</button>
          </div>
        ))}
      </div>

      <Panel className="mt-5">
        <span style={labelStyle}>Calificaciones recientes</span>
        <div className="flex flex-col mt-3">
          {data.recent.length === 0 && <p style={{ fontSize: 13, color: '#9BAAB8', padding: '8px 0' }}>Aún no hay calificaciones.</p>}
          {data.recent.map((entry, i) => (
            <div key={i} className="flex items-start justify-between gap-4" style={{ padding: '10px 0', borderBottom: '1px solid #F4F6FA' }}>
              <div className="min-w-0">
                <p style={{ fontSize: 13, fontWeight: 600, color: '#0F1923' }}>{entry.expertName}{entry.caseCode && <span className="font-mono-cnp" style={{ fontSize: 11, color: '#9BAAB8', fontWeight: 400 }}> · {entry.caseCode}</span>}</p>
                {entry.comment && <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 2 }}>{entry.comment}</p>}
              </div>
              <div className="text-right flex-shrink-0">
                <span style={{ fontSize: 13, fontWeight: 700, color: '#0F1923' }}>★ {Number(entry.overall).toFixed(1)}</span>
                <p style={{ fontSize: 11, color: '#9BAAB8' }}>{longDate(entry.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </>
  );
}
