'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Panel, PageHeader, Pill, labelStyle, smallBtn } from './kit';

// Panel Administrador: Panel general / Pagos / Dictámenes aprobados (prototipo «CRM CNP | PERITUS», AdminView).

type PayStatus = 'confirmado' | 'por-validar' | 'pendiente';
interface Pay { id: string; number: number; amount: number; date: string | null; status: PayStatus; lastNumber: number; caseId: string; caseCode: string; clientName: string | null }
interface DictRow { caseId: string; caseCode: string; title: string; approvedAt: string | null; clientName: string | null; expertName: string | null; status: 'approved' | 'waiting' | 'drafting' }
interface Data {
  range: { from: string; to: string }; monthlyTarget: number; collected: number; paymentsCount: number; currentMonth: number;
  months: Array<{ month: string; collected: number }>; payments: Pay[]; dictamenes: DictRow[]; canEditTarget: boolean;
}

const money = (value: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);
const parse = (iso: string) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const formatDate = (iso: string) => parse(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/\./g, '');
const monthLabel = (key: string) => { const [y, m] = key.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('es-CO', { month: 'short' }).replace('.', ''); };
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const monthName = (d: Date) => { const label = d.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }); return label.charAt(0).toUpperCase() + label.slice(1); };

function presets(now: Date) {
  const y = now.getFullYear(); const m = now.getMonth();
  return [
    { id: 'month', label: 'Este mes', from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) },
    { id: 'prev', label: 'Mes anterior', from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) },
    { id: 'quarter', label: 'Últimos 3 meses', from: iso(new Date(y, m - 2, 1)), to: iso(new Date(y, m + 1, 0)) },
    { id: 'year', label: `Año ${y}`, from: `${y}-01-01`, to: `${y}-12-31` },
  ];
}

type Section = 'general' | 'pagos' | 'dictamenes';

const statusStyle: Record<PayStatus, { label: string; bg: string; fg: string }> = {
  confirmado: { label: 'Confirmado', bg: '#DCFCE7', fg: '#15803D' },
  'por-validar': { label: 'Constancia por validar', bg: '#FEF3C7', fg: '#B45309' },
  pendiente: { label: 'Pendiente', bg: '#F1F5F9', fg: '#5E6E85' },
};

export default function AdministrativoView({ section }: { section: Section }) {
  const now = useMemo(() => new Date(), []);
  const PRESETS = useMemo(() => presets(now), [now]);
  const [from, setFrom] = useState(PRESETS[0].from);
  const [to, setTo] = useState(PRESETS[0].to);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [filter, setFilter] = useState<'todos' | PayStatus>('todos');
  const [editingMeta, setEditingMeta] = useState(false);
  const [metaDraft, setMetaDraft] = useState('');

  const load = useCallback(async () => {
    const res = await fetch(`/api/panel/administrativo?from=${from}&to=${to}`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo cargar el panel'); return; }
    setError(''); setData(json.data);
  }, [from, to]);
  useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load]);

  async function validate(p: Pay) {
    setBusyId(p.id); setError('');
    const res = await fetch(`/api/payments/${p.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'validado' }) });
    const json = await res.json().catch(() => ({}));
    setBusyId('');
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo validar el pago'); return; }
    await load();
  }

  async function saveMeta() {
    const value = Number(metaDraft.replace(/\D/g, ''));
    const res = await fetch('/api/panel/administrativo/meta', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ value }) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo guardar la meta'); return; }
    setEditingMeta(false); await load();
  }

  const concept = (p: Pay) => (p.number === 1 ? 'Pago de entrada' : p.number === p.lastNumber ? 'Pago al final del servicio' : `Cuota ${p.number}`);

  if (!data) return <>{error ? <p role="alert" style={{ color: '#B91C1C', fontSize: 13 }}>{error}</p> : <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>}</>;

  const toValidate = data.payments.filter(p => p.status === 'por-validar').length;
  const approvedCount = data.dictamenes.filter(d => d.status === 'approved').length;
  const waitingCount = data.dictamenes.filter(d => d.status === 'waiting').length;
  const errorBox = error ? <p role="alert" className="mb-4" style={{ fontSize: 13, color: '#B91C1C' }}>{error}</p> : null;

  // ── Panel general ──
  if (section === 'general') {
    const validRange = from <= to;
    const monthsBars = data.months.map(m => ({ key: m.month, label: monthLabel(m.month), value: m.collected }));
    const scaleMax = Math.max(data.monthlyTarget, ...monthsBars.map(m => m.value));
    const progress = Math.min(100, Math.round((data.currentMonth / data.monthlyTarget) * 100));
    const missing = Math.max(0, data.monthlyTarget - data.currentMonth);
    const dateInput: React.CSSProperties = { fontSize: 12.5, color: '#0F1923', padding: '6px 10px', borderRadius: 8, border: '1px solid #CBD5E1', background: 'white', fontFamily: 'inherit' };

    return (
      <>
        <PageHeader title="Panel Administrador" subtitle="Administración CNP · Recaudo y operación" />
        {errorBox}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-stretch">
          <Panel>
            <span style={labelStyle}>Recaudo de cartera general</span>
            <div className="flex items-center gap-2 flex-wrap mt-3">
              {PRESETS.map(preset => {
                const active = preset.from === from && preset.to === to;
                return (
                  <button key={preset.id} onClick={() => { setFrom(preset.from); setTo(preset.to); }}
                    style={{ fontSize: 12, fontWeight: 600, padding: '5px 12px', borderRadius: 999, cursor: 'pointer',
                      border: `1px solid ${active ? '#0F2D6E' : '#E4E8F0'}`, background: active ? '#0F2D6E' : 'white', color: active ? 'white' : '#5E6E85' }}>
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2.5 flex-wrap mt-3">
              <label className="flex items-center gap-2" style={{ fontSize: 12, color: '#9BAAB8' }}>
                Desde <input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} style={dateInput} />
              </label>
              <label className="flex items-center gap-2" style={{ fontSize: 12, color: '#9BAAB8' }}>
                Hasta <input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} style={dateInput} />
              </label>
            </div>
            <p style={{ fontSize: 34, fontWeight: 700, color: '#0F2D6E', letterSpacing: '-0.02em', marginTop: 20, lineHeight: 1 }}>{money(data.collected)}</p>
            <p style={{ fontSize: 12.5, color: '#9BAAB8', marginTop: 6 }}>
              {validRange ? `${data.paymentsCount} pagos confirmados entre ${formatDate(from)} y ${formatDate(to)}` : 'La fecha inicial debe ser anterior a la final'}
            </p>
            {monthsBars.length > 0 && (
              <div className="mt-6">
                <div className="flex items-end gap-3" style={{ height: 120, position: 'relative', paddingTop: 8 }}>
                  <div style={{ position: 'absolute', left: 0, right: 0, bottom: `${(data.monthlyTarget / scaleMax) * 100}%`, borderTop: '1px dashed #93C5FD' }}>
                    <span style={{ position: 'absolute', right: 0, top: -16, fontSize: 10.5, color: '#1D4ED8', background: 'white', paddingLeft: 6 }}>Expectativa mensual</span>
                  </div>
                  {monthsBars.map(month => (
                    <div key={month.key} className="flex-1 flex flex-col items-center justify-end" style={{ height: '100%' }} title={`${month.label}: ${money(month.value)}`}>
                      <div className="w-full rounded-t" style={{ maxWidth: 44, height: `${(month.value / scaleMax) * 100}%`, minHeight: month.value ? 3 : 0,
                        background: month.value >= data.monthlyTarget ? '#16A34A' : '#1D4ED8' }} />
                    </div>
                  ))}
                </div>
                <div className="flex gap-3" style={{ borderTop: '1px solid #EEF1F6', marginTop: 0, paddingTop: 6 }}>
                  {monthsBars.map(month => (
                    <div key={month.key} className="flex-1 text-center" style={{ fontSize: 11, color: '#9BAAB8', textTransform: 'capitalize' }}>{month.label}</div>
                  ))}
                </div>
              </div>
            )}
          </Panel>

          <Panel>
            <span style={labelStyle}>Expectativa del mes</span>
            {editingMeta ? (
              <div className="mt-3">
                <input value={metaDraft} onChange={e => setMetaDraft(e.target.value)} inputMode="numeric" placeholder="200000000" autoFocus
                  style={{ width: '100%', fontSize: 16, fontWeight: 700, padding: '8px 10px', borderRadius: 8, border: '1px solid #CBD5E1', outline: 'none' }} />
                <div className="flex items-center gap-2 mt-2">
                  <button onClick={saveMeta} style={{ ...smallBtn, borderColor: '#0F2D6E', color: '#0F2D6E' }}>Guardar meta</button>
                  <button onClick={() => setEditingMeta(false)} style={{ ...smallBtn, border: 'none', color: '#5E6E85' }}>Cancelar</button>
                </div>
              </div>
            ) : (
              <>
                <p style={{ fontSize: 30, fontWeight: 700, color: '#0F1923', letterSpacing: '-0.02em', marginTop: 12, lineHeight: 1 }}>{money(data.monthlyTarget)}</p>
                <p style={{ fontSize: 12.5, color: '#9BAAB8', marginTop: 6 }}>
                  Meta de recaudo mensual
                  {data.canEditTarget && (
                    <button onClick={() => { setMetaDraft(String(data.monthlyTarget)); setEditingMeta(true); }}
                      style={{ marginLeft: 10, fontSize: 12, fontWeight: 600, color: '#1D4ED8', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>Editar</button>
                  )}
                </p>
              </>
            )}
            <div style={{ borderTop: '1px solid #EEF1F6', marginTop: 20, paddingTop: 16 }}>
              <div className="flex items-center justify-between" style={{ fontSize: 12.5 }}>
                <span style={{ color: '#5E6E85' }}>Recaudado en {monthName(now).toLowerCase()}</span>
                <span style={{ fontWeight: 700, color: '#0F1923' }}>{progress}%</span>
              </div>
              <p style={{ fontSize: 18, fontWeight: 700, color: '#0F2D6E', marginTop: 4 }}>{money(data.currentMonth)}</p>
              <div className="h-2 rounded-full overflow-hidden mt-3" style={{ background: '#E4E8F0' }}>
                <div className="h-full rounded-full transition-all" style={{ width: `${progress}%`, background: progress >= 100 ? '#16A34A' : '#1D4ED8' }} />
              </div>
              <p style={{ fontSize: 12, color: '#9BAAB8', marginTop: 8 }}>{missing > 0 ? `Faltan ${money(missing)} para la expectativa` : 'Expectativa del mes alcanzada'}</p>
            </div>
          </Panel>
        </div>

        <div className="grid gap-4 mt-5 sm:grid-cols-2">
          {[
            { label: 'Constancias por validar', value: toValidate, tone: '#B45309', action: 'Ir a Pagos', to: '/panel/administrativo/pagos' },
            { label: 'Dictámenes aprobados', value: approvedCount, tone: '#15803D', action: 'Ver dictámenes', to: '/panel/administrativo/dictamenes' },
          ].map(card => (
            <Panel key={card.label} className="flex flex-col justify-between">
              <div>
                <span style={labelStyle}>{card.label}</span>
                <p style={{ fontSize: 28, fontWeight: 700, color: card.tone, lineHeight: 1, marginTop: 10 }}>{card.value}</p>
              </div>
              <Link href={card.to} style={{ alignSelf: 'flex-start', fontSize: 12.5, fontWeight: 600, color: '#1D4ED8', textDecoration: 'none', padding: 0, marginTop: 12 }}>{card.action} →</Link>
            </Panel>
          ))}
        </div>
      </>
    );
  }

  // ── Pagos ──
  if (section === 'pagos') {
    const visible = data.payments.filter(p => filter === 'todos' || p.status === filter);
    const tabs: { id: 'todos' | PayStatus; label: string }[] = [
      { id: 'todos', label: 'Todos' }, { id: 'por-validar', label: 'Por validar' }, { id: 'confirmado', label: 'Confirmados' }, { id: 'pendiente', label: 'Pendientes' },
    ];
    const header: React.CSSProperties = { fontSize: 10.5, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9BAAB8' };
    const cols = '1.1fr 1.5fr 1.4fr 1fr 0.9fr 1.3fr 1fr';
    return (
      <>
        <PageHeader title="Pagos" subtitle="Constancias de pago de los servicios y su validación" />
        {errorBox}
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          {tabs.map(tab => {
            const active = filter === tab.id;
            const count = data.payments.filter(p => tab.id === 'todos' || p.status === tab.id).length;
            return (
              <button key={tab.id} onClick={() => setFilter(tab.id)}
                style={{ fontSize: 12.5, fontWeight: 600, padding: '6px 14px', borderRadius: 999, cursor: 'pointer',
                  border: `1px solid ${active ? '#0F2D6E' : '#E4E8F0'}`, background: active ? '#0F2D6E' : 'white', color: active ? 'white' : '#5E6E85' }}>
                {tab.label} <span style={{ opacity: 0.7, marginLeft: 4 }}>{count}</span>
              </button>
            );
          })}
        </div>
        <div className="bg-white rounded-xl card-shadow overflow-hidden">
          <div className="grid items-center gap-4" style={{ gridTemplateColumns: cols, padding: '12px 20px', borderBottom: '1px solid #EEF1F6' }}>
            {['Caso', 'Cliente', 'Concepto', 'Monto', 'Fecha', 'Estado', ''].map(h => <span key={h} style={header}>{h}</span>)}
          </div>
          {visible.map(payment => {
            const style = statusStyle[payment.status];
            return (
              <div key={payment.id} className="grid items-center gap-4" style={{ gridTemplateColumns: cols, padding: '14px 20px', borderBottom: '1px solid #F4F6FA', fontSize: 13 }}>
                <span className="font-mono-cnp" style={{ fontSize: 11.5, color: '#5E6E85' }}>{payment.caseCode}</span>
                <span style={{ color: '#0F1923', fontWeight: 600 }}>{payment.clientName ?? '—'}</span>
                <span style={{ color: '#5E6E85' }}>{concept(payment)}</span>
                <span style={{ color: '#0F1923', fontWeight: 600 }}>{money(payment.amount)}</span>
                <span style={{ color: '#9BAAB8', fontSize: 12 }}>{payment.date ? formatDate(payment.date) : '—'}</span>
                <span><Pill bg={style.bg} fg={style.fg}>{style.label}</Pill></span>
                <span className="text-right">
                  {payment.status === 'por-validar' && (
                    <button disabled={busyId === payment.id} style={{ ...smallBtn, borderColor: '#0F2D6E', color: '#0F2D6E', opacity: busyId === payment.id ? 0.5 : 1 }} onClick={() => validate(payment)}>Validar</button>
                  )}
                </span>
              </div>
            );
          })}
          {visible.length === 0 && <p style={{ padding: 24, fontSize: 13, color: '#9BAAB8' }}>No hay pagos en este estado.</p>}
        </div>
        <p style={{ fontSize: 12, color: '#9BAAB8', marginTop: 12 }}>Solo los pagos confirmados cuentan para el recaudo de cartera.</p>
      </>
    );
  }

  // ── Dictámenes aprobados ──
  const style = {
    approved: { label: 'Liberado al cliente', bg: '#DCFCE7', fg: '#15803D' },
    waiting: { label: 'En revisión de gerencia', bg: '#FEF3C7', fg: '#B45309' },
    drafting: { label: 'En elaboración', bg: '#F1F5F9', fg: '#5E6E85' },
  };
  return (
    <>
      <PageHeader title="Dictámenes aprobados" subtitle="Seguimiento de la aprobación y liberación del dictamen por parte de Gerencia" />
      <div className="grid grid-cols-2 gap-4 mb-5" style={{ maxWidth: 520 }}>
        <Panel><span style={labelStyle}>Aprobados</span><p style={{ fontSize: 28, fontWeight: 700, color: '#15803D', marginTop: 10, lineHeight: 1 }}>{approvedCount}</p></Panel>
        <Panel><span style={labelStyle}>En revisión de gerencia</span><p style={{ fontSize: 28, fontWeight: 700, color: '#B45309', marginTop: 10, lineHeight: 1 }}>{waitingCount}</p></Panel>
      </div>
      <div className="bg-white rounded-xl card-shadow overflow-hidden">
        {data.dictamenes.map(row => {
          const s = style[row.status];
          return (
            <div key={row.caseId} className="flex items-center justify-between gap-6 flex-wrap" style={{ padding: '16px 20px', borderBottom: '1px solid #F4F6FA' }}>
              <div className="min-w-0">
                <span className="font-mono-cnp" style={{ fontSize: 11, color: '#9BAAB8' }}>{row.caseCode}</span>
                <p style={{ fontSize: 14, fontWeight: 650, color: '#0F1923', marginTop: 2 }}>{row.title}</p>
                <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 2 }}>{[row.clientName, row.expertName].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="text-right">
                <Pill bg={s.bg} fg={s.fg}>{s.label}</Pill>
                {row.approvedAt && <p style={{ fontSize: 12, color: '#5E6E85', marginTop: 6 }}>Aprobado el <strong style={{ color: '#0F1923' }}>{formatDate(row.approvedAt)}</strong></p>}
              </div>
            </div>
          );
        })}
        {data.dictamenes.length === 0 && <p style={{ padding: 24, fontSize: 13, color: '#9BAAB8' }}>Aún no hay dictámenes en elaboración.</p>}
      </div>
    </>
  );
}
