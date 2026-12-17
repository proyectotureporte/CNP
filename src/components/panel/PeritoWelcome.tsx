'use client';

import { useEffect, useState } from 'react';
import { Avatar, SectionLabel } from './kit';

export const WELCOME_KEY = 'cnp-welcome-seen';

interface CaseLite { finished: boolean; milestones: Array<{ step: string; status: string }> }

/** Pantalla de bienvenida del perito tras iniciar sesión (prototipo: OnboardingWelcome, rol perito), con sus datos reales. */
export default function PeritoWelcome({ name, onContinue, onLogout }: { name: string; onContinue: () => void; onLogout: () => void }) {
  const [cases, setCases] = useState<CaseLite[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch('/api/panel/cases').then(r => r.json()).then(j => { if (alive) setCases(j.success ? j.data : []); }).catch(() => alive && setCases([]));
    return () => { alive = false; };
  }, []);

  const active = (cases ?? []).filter(c => !c.finished);
  const pending = active.filter(c => c.milestones.some(m => m.step !== 'review' && (m.status === 'ready' || m.status === 'changes'))).length;
  const nextStep = pending > 0
    ? 'Su siguiente acción es presentar el informe de avance solicitado por CNP.'
    : 'No tiene entregas pendientes por ahora. Revise sus encargos para ver el estado de cada caso.';

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'radial-gradient(circle at 85% 10%, #E8EEFB 0%, transparent 34%), #F4F6FA', fontSize: 14, lineHeight: 1.5 }}>
      <div className="px-8 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-md flex items-center justify-center" style={{ width: 36, height: 36, background: '#0D1B2E', color: 'white', fontSize: 10, fontWeight: 800, boxShadow: '0 6px 16px rgba(13,27,46,0.18)' }}>CNP</div>
          <div>
            <p style={{ fontSize: 13.5, fontWeight: 750, color: '#0D1B2E' }}>CNP | PERITUS</p>
            <p style={{ fontSize: 10.5, color: '#9BAAB8' }}>Centro Nacional de Pruebas</p>
          </div>
        </div>
        <button onClick={onLogout} className="rounded-lg"
          style={{ background: 'rgba(255,255,255,0.72)', border: '1px solid #E4E8F0', color: '#5E6E85', fontSize: 12, fontWeight: 600, padding: '7px 12px', cursor: 'pointer' }}>
          Cerrar sesión
        </button>
      </div>
      <div className="flex-1 flex items-center justify-center px-6 pb-14 pt-6">
        <div className="bg-white rounded-xl card-shadow w-full overflow-hidden" style={{ maxWidth: 980, boxShadow: '0 24px 70px rgba(13,27,46,0.12)' }}>
          <div className="grid grid-cols-1 lg:grid-cols-5">
            <div className="lg:col-span-2 p-9 flex flex-col justify-between relative overflow-hidden" style={{ background: 'linear-gradient(150deg, #0D1B2E 0%, #132B4B 100%)', minHeight: 520 }}>
              <div className="absolute rounded-full" style={{ width: 260, height: 260, right: -130, top: -110, border: '1px solid rgba(255,255,255,0.09)' }} />
              <div className="absolute rounded-full" style={{ width: 180, height: 180, right: -85, top: -70, border: '1px solid rgba(255,255,255,0.08)' }} />
              <div className="relative">
                <span className="inline-flex rounded-md" style={{ background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.68)', fontSize: 10.5, fontWeight: 650, letterSpacing: '0.09em', textTransform: 'uppercase', padding: '5px 9px' }}>Portal del perito</span>
                <p style={{ fontSize: 34, fontWeight: 800, color: 'white', lineHeight: 1.12, letterSpacing: '-0.025em', marginTop: 24 }}>Todo su caso,<br />en un solo lugar.</p>
                <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)', lineHeight: 1.7, marginTop: 16, maxWidth: 280 }}>Consulte avances, documentos y próximos hitos con la trazabilidad coordinada por CNP.</p>
              </div>
              <div className="relative">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-5 h-px" style={{ background: '#60A5FA' }} />
                  <span style={{ fontSize: 10, fontWeight: 650, color: '#93C5FD', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Principio CNP</span>
                </div>
                <p style={{ fontSize: 12.5, fontWeight: 550, color: 'rgba(255,255,255,0.72)', lineHeight: 1.6 }}>Un solo caso · Una sola trazabilidad · Diferentes niveles de acceso</p>
              </div>
            </div>

            <div className="lg:col-span-3 p-9 lg:p-10" style={{ background: 'white' }}>
              <div className="flex items-center gap-4">
                <Avatar name={name} size={58} />
                <div>
                  <p style={{ fontSize: 11, fontWeight: 650, color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Sesión iniciada</p>
                  <p style={{ fontSize: 25, fontWeight: 800, color: '#0F1923', lineHeight: 1.2, marginTop: 3 }}>Hola, {name}</p>
                  <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 4 }}>Perito del Centro Nacional de Pruebas.</p>
                </div>
              </div>

              <div className="mt-8">
                <SectionLabel>Resumen de hoy</SectionLabel>
                <div className="grid grid-cols-2 gap-4 mt-3">
                  <div className="rounded-xl p-5" style={{ background: '#F8FAFC', border: '1px solid #E4E8F0' }}>
                    <div className="flex items-center justify-between">
                      <p style={{ fontSize: 32, fontWeight: 850, color: '#0F2D6E', lineHeight: 1 }}>{cases ? active.length : '–'}</p>
                      <div className="rounded-lg flex items-center justify-center" style={{ width: 32, height: 32, background: '#EEF3FD', color: '#1D4ED8' }}>
                        <svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M3 2h10a1 1 0 011 1v10a1 1 0 01-1 1H3a1 1 0 01-1-1V3a1 1 0 011-1zm2 4h6M5 9h6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
                      </div>
                    </div>
                    <p style={{ fontSize: 12, color: '#5E6E85', lineHeight: 1.45, marginTop: 9 }}>{active.length === 1 ? 'encargo pericial activo' : 'encargos periciales activos'}</p>
                  </div>
                  <div className="rounded-xl p-5" style={{ background: '#FFFBEB', border: '1px solid #FDE68A' }}>
                    <div className="flex items-center justify-between">
                      <p style={{ fontSize: 32, fontWeight: 850, color: '#B45309', lineHeight: 1 }}>{cases ? pending : '–'}</p>
                      <div className="rounded-lg flex items-center justify-center" style={{ width: 32, height: 32, background: '#FEF3C7', color: '#D97706' }}>
                        <svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M8 2v7M8 12.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /><circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.2" /></svg>
                      </div>
                    </div>
                    <p style={{ fontSize: 12, color: '#92400E', lineHeight: 1.45, marginTop: 9 }}>{pending === 1 ? 'informe de avance por enviar' : 'informes de avance por enviar'}</p>
                  </div>
                </div>
              </div>

              <div className="mt-5 rounded-xl p-4 flex items-start gap-3" style={{ background: '#F8FAFF', border: '1px solid #DBEAFE' }}>
                <div className="rounded-full flex items-center justify-center flex-shrink-0" style={{ width: 26, height: 26, background: '#1D4ED8', color: 'white' }}>
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2 6h8M7 3l3 3-3 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </div>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Siguiente paso</p>
                  <p style={{ fontSize: 12.5, color: '#5E6E85', lineHeight: 1.5, marginTop: 3 }}>{nextStep}</p>
                </div>
              </div>

              <div className="mt-7">
                <button onClick={onContinue} className="w-full flex items-center justify-center gap-2 rounded-lg"
                  style={{ fontSize: 13, fontWeight: 600, padding: '12px 18px', border: '1px solid #0F2D6E', background: '#0F2D6E', color: 'white', cursor: 'pointer' }}>
                  Ir a mis encargos
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 7h9M8 3.5L11.5 7 8 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
