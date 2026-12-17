'use client';

import { useEffect, useState } from 'react';
import { AVAILABILITY, AvailabilityDot, Btn, Card, PageHeader, ProgressBar, SectionLabel, type Availability } from './kit';

// Disponibilidad del perito (prototipo «CRM CNP | PERITUS»: AvailabilityView y tarjeta «Mi disponibilidad» de Mis Encargos).

interface Data { status: Availability; maxActive: number; active: number; blocked: string[] }

const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'];
const HOURS = ['8:00', '9:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00'];

async function save(patch: Partial<Pick<Data, 'status' | 'maxActive' | 'blocked'>>): Promise<Data | null> {
  const res = await fetch('/api/panel/disponibilidad', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
  const json = await res.json().catch(() => ({}));
  return res.ok && json.success ? json.data : null;
}

function useAvailability() {
  const [data, setData] = useState<Data | null>(null);
  useEffect(() => {
    let alive = true;
    void fetch('/api/panel/disponibilidad').then(r => r.json()).then(j => { if (alive && j.success) setData(j.data); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return [data, setData] as const;
}

/** Tarjeta «Mi disponibilidad» de Mis Encargos: cambia el estado con un clic. */
export function MyAvailabilityCard() {
  const [data, setData] = useAvailability();
  const [busy, setBusy] = useState(false);
  if (!data) return null;
  async function pick(status: Availability) {
    setBusy(true);
    const next = await save({ status });
    if (next) setData(next);
    setBusy(false);
  }
  return (
    <Card className="p-5 mb-5 flex items-center justify-between">
      <div><SectionLabel>Mi disponibilidad</SectionLabel><div className="mt-2"><AvailabilityDot status={data.status} /></div></div>
      <div className="flex gap-2">
        {(Object.keys(AVAILABILITY) as Availability[]).map(s => (
          <button key={s} disabled={busy} onClick={() => void pick(s)}
            style={{ fontSize: 12.5, color: '#5E6E85', border: '1px solid #E4E8F0', background: 'white', cursor: 'pointer', padding: '6px 12px', borderRadius: 8 }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = '#0F2D6E')} onMouseLeave={e => (e.currentTarget.style.borderColor = '#E4E8F0')}>{AVAILABILITY[s].label}</button>
        ))}
      </div>
    </Card>
  );
}

/** «Semana del 22–26 sept 2026» de la semana en curso (lunes a viernes). */
function weekLabel(): string {
  const now = new Date(); const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const friday = new Date(monday); friday.setDate(monday.getDate() + 4);
  const month = (d: Date) => d.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '');
  return monday.getMonth() === friday.getMonth()
    ? `${monday.getDate()}–${friday.getDate()} ${month(friday)} ${friday.getFullYear()}`
    : `${monday.getDate()} ${month(monday)} – ${friday.getDate()} ${month(friday)} ${friday.getFullYear()}`;
}

export default function DisponibilidadView() {
  const [data, setData] = useAvailability();
  const [status, setStatus] = useState<Availability | null>(null);
  const [max, setMax] = useState<number | null>(null);
  const [blocked, setBlocked] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');

  if (!data) return <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>;
  const avail = status ?? data.status;
  const maxActive = max ?? data.maxActive;
  const cells = blocked ?? data.blocked;
  const toggle = (key: string) => setBlocked(cells.includes(key) ? cells.filter(c => c !== key) : [...cells, key]);

  async function submit() {
    setSaving(true); setNote('');
    const next = await save({ status: avail, maxActive, blocked: cells });
    setSaving(false);
    if (next) { setData(next); setStatus(null); setMax(null); setBlocked(null); setNote('Disponibilidad guardada.'); } else setNote('No se pudo guardar. Intente de nuevo.');
  }

  return (
    <>
      <PageHeader title="Mi Disponibilidad" subtitle="Administra tu calendario y disponibilidad para nuevos encargos" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-5">
          <SectionLabel>Estado actual</SectionLabel>
          <div className="mt-4 flex flex-col gap-2">
            {(Object.keys(AVAILABILITY) as Availability[]).map(s => {
              const { label, color } = AVAILABILITY[s];
              return (
                <button key={s} onClick={() => setStatus(s)} className="flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all"
                  style={{ border: `1.5px solid ${avail === s ? color : '#E4E8F0'}`, background: avail === s ? `${color}08` : 'white', cursor: 'pointer' }}>
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: color }} />
                  <span style={{ fontSize: 13.5, fontWeight: avail === s ? 700 : 400, color: avail === s ? color : '#5E6E85' }}>{label}</span>
                  {avail === s && <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="ml-auto"><path d="M2 7l4 4 6-8" stroke={color} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                </button>
              );
            })}
          </div>
          <div className="mt-5 pt-5" style={{ borderTop: '1px solid #EEF1F6' }}>
            <SectionLabel>Carga actual</SectionLabel>
            <div className="mt-3">
              <div className="flex justify-between items-center mb-1.5">
                <span style={{ fontSize: 13, color: '#5E6E85' }}>Encargos activos</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#0F2D6E' }}>
                  {data.active}{' / '}
                  <select value={maxActive} onChange={e => setMax(Number(e.target.value))} aria-label="Máximo de encargos simultáneos"
                    style={{ fontSize: 13, fontWeight: 700, color: '#0F2D6E', border: 'none', background: 'transparent', cursor: 'pointer', outline: 'none' }}>
                    {Array.from({ length: 10 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}</option>)}
                  </select> máx.
                </span>
              </div>
              <ProgressBar value={Math.round((data.active / maxActive) * 100)} />
            </div>
          </div>
          <div className="mt-4"><Btn style={{ width: '100%' }} onClick={() => void submit()} disabled={saving}>{saving ? 'Guardando…' : 'Guardar disponibilidad'}</Btn></div>
          {note && <p role="status" style={{ fontSize: 12, color: note.startsWith('No') ? '#B91C1C' : '#15803D', marginTop: 8, textAlign: 'center' }}>{note}</p>}
        </Card>

        <Card className="lg:col-span-2 p-5">
          <SectionLabel>{`Horario semanal — semana del ${weekLabel()}`}</SectionLabel>
          <div className="mt-4 overflow-x-auto no-scrollbar">
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ width: 52, padding: '4px 6px' }} />
                  {DAYS.map(d => <th key={d} style={{ fontSize: 12, fontWeight: 600, color: '#9BAAB8', padding: '4px 8px', textAlign: 'center' }}>{d}</th>)}
                </tr>
              </thead>
              <tbody>
                {HOURS.map((h, hi) => (
                  <tr key={h}>
                    <td className="font-mono-cnp" style={{ fontSize: 10.5, color: '#CBD5E1', padding: '4px 6px', verticalAlign: 'middle' }}>{h}</td>
                    {DAYS.map((day, di) => {
                      const on = cells.includes(`${di}-${hi}`);
                      return (
                        <td key={day} style={{ padding: 3 }}>
                          <button type="button" aria-label={`${day} ${h}: ${on ? 'ocupado' : 'disponible'}`} aria-pressed={on} onClick={() => toggle(`${di}-${hi}`)}
                            style={{ display: 'block', width: '100%', height: 28, borderRadius: 6, cursor: 'pointer', background: on ? '#DBEAFE' : '#F8FAFC', border: `1px solid ${on ? '#BFDBFE' : '#EEF1F6'}` }} />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-4 mt-4" style={{ fontSize: 12, color: '#9BAAB8' }}>
            <div className="flex items-center gap-1.5"><div style={{ width: 12, height: 12, borderRadius: 3, background: '#DBEAFE', border: '1px solid #BFDBFE' }} /> Ocupado</div>
            <div className="flex items-center gap-1.5"><div style={{ width: 12, height: 12, borderRadius: 3, background: '#F8FAFC', border: '1px solid #EEF1F6' }} /> Disponible</div>
          </div>
          <p style={{ fontSize: 11.5, color: '#9BAAB8', marginTop: 10 }}>Haga clic en una franja para marcarla como ocupada o liberarla y pulse «Guardar disponibilidad».</p>
        </Card>
      </div>
    </>
  );
}
