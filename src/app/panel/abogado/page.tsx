'use client';

import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { useAbogado, longDate, money } from '@/components/panel/abogado';
import { Card, PageHeader, SectionLabel, StatusBadge } from '@/components/panel/kit';

// Dashboard del Panel Abogado (prototipo: AbogadoSummaryDashboard) con los datos reales del cliente.

function stageOfCase(c: { dictamen: unknown; executionStart: string | null; quote: { status: string } | null }) {
  if (c.dictamen) return 11;
  if (c.executionStart) return 6;
  if (c.quote?.status === 'aprobada') return 5;
  return 2;
}

export default function PanelAbogadoPage() {
  const { user } = useAuth();
  const { data, error } = useAbogado();
  if (!data) return error ? <p role="alert" style={{ color: '#B91C1C', fontSize: 13 }}>{error}</p> : <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>;

  const cases = data.cases;
  const toReview = cases.filter(c => c.quote?.status === 'enviada');
  const unpaid = cases.flatMap(c => c.payments.filter(p => p.status !== 'validado').map(p => ({ c, p })));
  const stats = [
    { label: 'Expedientes activos', val: cases.filter(c => !c.dictamen).length, color: '#0F2D6E', note: 'en curso' },
    { label: 'Propuestas por revisar', val: toReview.length, color: '#D97706', note: 'requieren su aprobación' },
    { label: 'Pagos pendientes', val: unpaid.length, color: unpaid.length > 0 ? '#DC2626' : '#16A34A', note: 'por pagar o validar' },
    { label: 'Dictámenes listos', val: cases.filter(c => c.dictamen).length, color: '#16A34A', note: 'disponibles' },
  ];
  const upcoming = unpaid.filter(x => x.p.dueDate).sort((a, b) => String(a.p.dueDate).localeCompare(String(b.p.dueDate))).slice(0, 5);

  return (
    <>
      <PageHeader title="Dashboard" subtitle={`${user?.displayName ?? ''} · Resumen ejecutivo`} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-7">
        {stats.map(s => (
          <Card key={s.label} className="px-5 py-5">
            <div style={{ fontSize: 44, fontWeight: 800, color: s.color, lineHeight: 1, letterSpacing: '-0.02em' }}>{s.val}</div>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#1A2436', marginTop: 6 }}>{s.label}</div>
            <div style={{ fontSize: 12, color: '#9BAAB8', marginTop: 2 }}>{s.note}</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 overflow-hidden">
          <div className="px-6 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid #EEF1F6' }}>
            <span style={{ fontSize: 15, fontWeight: 600, color: '#0F1923' }}>Expedientes recientes</span>
            <Link href="/portal/cases" style={{ fontSize: 12.5, color: '#1D4ED8', fontWeight: 500, textDecoration: 'none' }}>Ver todos →</Link>
          </div>
          {cases.length === 0 && <div className="px-6 py-6 text-center" style={{ fontSize: 13, color: '#9BAAB8' }}>Aún no tiene casos registrados.</div>}
          {cases.slice(0, 6).map((c, i, list) => (
            <Link key={c.id} href={`/portal/cases/${c.id}`} className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50"
              style={{ borderBottom: i < list.length - 1 ? '1px solid #F4F6FA' : 'none', textDecoration: 'none' }}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono-cnp" style={{ fontSize: 10.5, color: '#9BAAB8' }}>{c.code}</span>
                  <StatusBadge stage={stageOfCase(c)} />
                  {c.quote?.status === 'enviada' && <span style={{ fontSize: 10, fontWeight: 700, color: '#D97706', background: '#FEF3C7', padding: '1px 6px', borderRadius: 4 }}>PROPUESTA</span>}
                </div>
                <p style={{ fontSize: 13.5, fontWeight: 600, color: '#0F1923', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</p>
                {c.responsible && <p style={{ fontSize: 11.5, color: '#7890AA', marginTop: 2 }}>Gestionado por <strong style={{ color: '#0F2D6E' }}>{c.responsible}</strong></p>}
              </div>
              {c.quote?.finalValue != null && <span className="font-mono-cnp" style={{ fontSize: 11, color: '#9BAAB8', flexShrink: 0 }}>{money(c.quote.finalValue)}</span>}
            </Link>
          ))}
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="overflow-hidden">
            <div className="px-5 py-4" style={{ borderBottom: '1px solid #EEF1F6' }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#0F1923' }}>Acciones requeridas</span>
            </div>
            {toReview.length === 0 && unpaid.length === 0 ? (
              <div className="px-5 py-6 text-center" style={{ fontSize: 13, color: '#9BAAB8' }}>Sin pendientes</div>
            ) : (
              <>
                {toReview.map(c => (
                  <Link key={c.id} href="/panel/notificaciones" className="block px-5 py-3.5 hover:bg-slate-50" style={{ borderBottom: '1px solid #F4F6FA', textDecoration: 'none' }}>
                    <div className="flex items-start gap-2">
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{ background: '#D97706' }} />
                      <div>
                        <p style={{ fontSize: 12.5, fontWeight: 600, color: '#0F1923' }}>{c.code}</p>
                        <p style={{ fontSize: 12, color: '#5E6E85', lineHeight: 1.5 }}>Revise y apruebe la propuesta comercial.</p>
                      </div>
                    </div>
                  </Link>
                ))}
                {unpaid.slice(0, 3).map(({ c, p }) => (
                  <Link key={p.id} href="/panel/abogado/pagos" className="block px-5 py-3.5 hover:bg-slate-50" style={{ borderBottom: '1px solid #F4F6FA', textDecoration: 'none' }}>
                    <div className="flex items-start gap-2">
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{ background: '#D97706' }} />
                      <div>
                        <p style={{ fontSize: 12.5, fontWeight: 600, color: '#0F1923' }}>{c.code}</p>
                        <p style={{ fontSize: 12, color: '#5E6E85', lineHeight: 1.5 }}>{p.number === 1 ? 'Pago de entrada' : 'Pago del saldo'} · {money(p.amount)}{p.receiptUploaded ? ' · en revisión' : ''}</p>
                        {p.dueDate && <p className="font-mono-cnp" style={{ fontSize: 11, color: '#D97706', marginTop: 2 }}>Límite: {longDate(p.dueDate)}</p>}
                      </div>
                    </div>
                  </Link>
                ))}
              </>
            )}
          </Card>

          <Card className="p-5">
            <SectionLabel>Próximos vencimientos de pago</SectionLabel>
            <div className="flex flex-col gap-3 mt-4">
              {upcoming.length === 0 && <span style={{ fontSize: 12.5, color: '#9BAAB8' }}>Sin vencimientos próximos.</span>}
              {upcoming.map(({ c, p }) => (
                <div key={p.id} className="flex items-center justify-between">
                  <span style={{ fontSize: 12, color: '#5E6E85' }}>{c.code}</span>
                  <span className="font-mono-cnp" style={{ fontSize: 11, fontWeight: 600, color: '#D97706' }}>{longDate(p.dueDate)}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
