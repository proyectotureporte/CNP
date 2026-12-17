'use client';

import { useCallback, useEffect, useState } from 'react';
import { Avatar, AvailabilityDot, Btn, Card, EmptyState, PageHeader, Pill, type Availability } from './kit';

// Matching IA de peritos (prototipo «CRM CNP | PERITUS», MatchingView con role «cnp»): para cada caso sin perito,
// los peritos más compatibles por disciplina, perfil, disponibilidad y calificación de Gerencia.

interface Expert {
  userId: string; name: string; brand: string; score: number; reasons: string[]; concerns: string[];
  interested: boolean; availability: string; experience: number | null; city: string | null; specialization: string | null;
}
interface PendingCase { id: string; code: string | null; title: string; disciplineLabel: string | null; priority: string; businessDays: number; ai: boolean; experts: Expert[] }

const AVAIL: Record<string, Availability> = { disponible: 'available', ocupado: 'busy', no_disponible: 'unavailable' };

export default function MatchingView() {
  const [cases, setCases] = useState<PendingCase[] | null>(null);
  const [canAssign, setCanAssign] = useState(false);
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/panel/matching');
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo cargar el matching'); setCases([]); return; }
    setError(''); setCases(json.data); setCanAssign(Boolean(json.canAssign));
  }, []);
  useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load]);

  async function assign(caseId: string, userId: string) {
    setBusy(`${caseId}|${userId}`); setError(''); setConfirm('');
    const res = await fetch(`/api/cases/${caseId}/assign`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'assignedExpert', userId }) });
    const json = await res.json().catch(() => ({}));
    setBusy('');
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo asignar el perito'); return; }
    await load();
  }

  return (
    <>
      <PageHeader title="Matching IA de Peritos" subtitle="Asignación inteligente por especialidad, disponibilidad y track record" />
      {error && <p role="alert" style={{ color: '#B91C1C', fontSize: 13, marginBottom: 12 }}>{error}</p>}
      {!cases && <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>}
      {cases && cases.length === 0 && !error && <EmptyState title="Ningún caso espera perito" subtitle="Cuando un cliente acepte la propuesta y el caso no tenga perito, aparecerá aquí con los peritos recomendados." />}
      {(cases ?? []).map(c => (
        <div key={c.id} className="mb-7">
          <div className="rounded-xl p-4 mb-5 flex items-start gap-3" style={{ background: '#EEF3FD', border: '1px solid #BFDBFE' }}>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className="flex-shrink-0 mt-0.5"><circle cx="9" cy="9" r="7" stroke="#1D4ED8" strokeWidth="1.4" /><path d="M9 6v4M9 12.5v.5" stroke="#1D4ED8" strokeWidth="1.4" strokeLinecap="round" /></svg>
            <div>
              <p style={{ fontSize: 13, fontWeight: 600, color: '#1E3A8A' }}>Caso requiere asignación de perito</p>
              <p style={{ fontSize: 12.5, color: '#3B82F6' }}>{c.code} · {c.title}{c.disciplineLabel ? ` · ${c.disciplineLabel}` : ''}</p>
            </div>
          </div>
          <p style={{ fontSize: 13.5, fontWeight: 600, color: '#0F1923', marginBottom: 12 }}>Peritos recomendados por IA{!c.ai && <span style={{ fontSize: 11.5, fontWeight: 500, color: '#9BAAB8', marginLeft: 8 }}>· IA no configurada: puntuación por reglas</span>}</p>
          {c.experts.length === 0 && <p style={{ fontSize: 13, color: '#9BAAB8' }}>No hay peritos activados y disponibles para esta disciplina.</p>}
          <div className="flex flex-col gap-3">
            {c.experts.map((e, i) => (
              <Card key={e.userId} className="p-5 flex items-center gap-4">
                <div style={{ width: 40, fontWeight: 800, fontSize: 22, color: '#0F2D6E', flexShrink: 0, textAlign: 'center' }}>#{i + 1}</div>
                <Avatar name={e.name} size={44} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p style={{ fontSize: 14, fontWeight: 700, color: '#0F1923' }}>{e.name}</p>
                    <Pill bg="#F1F5F9" fg="#5E6E85">{e.brand}</Pill>
                    {e.interested && <Pill bg="#DCFCE7" fg="#15803D">Mostró interés</Pill>}
                  </div>
                  <p style={{ fontSize: 12.5, color: '#5E6E85' }}>{c.ai ? e.reasons[0] : e.specialization ?? e.reasons[0]}</p>
                  <div className="flex items-center gap-3 mt-1.5">
                    <AvailabilityDot status={AVAIL[e.availability] ?? 'available'} />
                    <span style={{ fontSize: 12, color: '#9BAAB8' }}>{[e.experience != null ? `${e.experience} años` : '', e.city ?? ''].filter(Boolean).join(' · ')}</span>
                  </div>
                  {e.concerns.length > 0 && <p style={{ fontSize: 11.5, color: '#B45309', marginTop: 4 }}>{e.concerns.join(' · ')}</p>}
                </div>
                <div className="text-center flex-shrink-0">
                  <div style={{ fontSize: 28, fontWeight: 800, color: '#0F2D6E', lineHeight: 1 }}>{e.score}%</div>
                  <div style={{ fontSize: 11, color: '#9BAAB8', marginTop: 2 }}>compatibilidad</div>
                </div>
                {canAssign && (confirm === `${c.id}|${e.userId}`
                  ? <div className="flex flex-col gap-1.5"><Btn disabled={busy === `${c.id}|${e.userId}`} onClick={() => void assign(c.id, e.userId)}>Confirmar</Btn><Btn variant="secondary" onClick={() => setConfirm('')}>Cancelar</Btn></div>
                  : <Btn onClick={() => setConfirm(`${c.id}|${e.userId}`)}>Asignar</Btn>)}
              </Card>
            ))}
          </div>
          {!canAssign && c.experts.length > 0 && <p style={{ fontSize: 12, color: '#9BAAB8', marginTop: 10 }}>La asignación la realiza el Comercial Jurídico del caso.</p>}
        </div>
      ))}
    </>
  );
}
