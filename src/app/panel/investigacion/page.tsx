'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { DOCUMENT_TEMPLATE, calculateValue, deriveNeeds, type Extracted, type Need, type Tariffs, type Variables } from '@/lib/investigation/calc';
import { money } from '@/components/panel/abogado';
import { PageHeader, Pill, StatusBadge, fileDate, fileSize, labelStyle, primaryBtn } from '@/components/panel/kit';

// Panel de investigación (prototipo «CRM CNP | PERITUS», InvestigationPanel): documento, calculadora, necesidades,
// perito idóneo y alerta de conflicto de intereses, con datos y cálculos reales.

interface CaseLite { _id: string; caseCode: string; title: string; status?: string; discipline?: string; client?: { name?: string } | null }
interface Conflict { party: string; caseCode: string | null; role: string; year: number | null }
interface Match { userId: string; name: string; brand: string; score: number; reasons: string[]; concerns: string[] }
interface Payload {
  case: { id: string; code: string; title: string; discipline: string | null };
  file: { name: string; size: number | null; updatedAt: string } | null; extracted: Extracted | null; calc: Variables | null;
  counterparty: string; counterpartyTaxId: string; tariffs: Tariffs; needs: Need[]; experts: Match[]; conflicts: Conflict[];
}

const ghostBtn: React.CSSProperties = { fontSize: 12, fontWeight: 600, padding: '6px 12px', borderRadius: 8, border: '1px solid #CBD5E1', background: 'white', color: '#0F1923', cursor: 'pointer' };

function Section({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="bg-white rounded-xl card-shadow p-6">
      <div className="flex items-start justify-between gap-4 flex-wrap mb-4">
        <div>
          <span style={labelStyle}>{title}</span>
          {subtitle && <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 4, lineHeight: 1.5 }}>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function OptionCard({ selected, onClick, title, detail, meta }: { selected: boolean; onClick: () => void; title: string; detail: string; meta: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} className="text-left rounded-lg"
      style={{ padding: '10px 12px', cursor: 'pointer', border: `1.5px solid ${selected ? '#1D4ED8' : '#E4E8F0'}`, background: selected ? '#F5F8FF' : 'white' }}>
      <div className="flex items-center justify-between gap-2">
        <span style={{ fontSize: 13, fontWeight: 650, color: '#0F1923' }}>{title}</span>
        <span className="font-mono-cnp" style={{ fontSize: 11, color: selected ? '#1D4ED8' : '#9BAAB8' }}>{meta}</span>
      </div>
      <p style={{ fontSize: 11.5, color: '#9BAAB8', marginTop: 2, lineHeight: 1.4 }}>{detail}</p>
    </button>
  );
}

function VariableHeader({ title, docValue, differs }: { title: string; docValue: string; differs: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap mb-2">
      <span style={{ fontSize: 13, fontWeight: 700, color: '#0F1923' }}>{title}</span>
      <span style={{ fontSize: 11.5, color: differs ? '#B45309' : '#9BAAB8' }}>{differs ? 'Difiere del documento · ' : 'Documento: '}{docValue}</span>
    </div>
  );
}

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([DOCUMENT_TEMPLATE], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = 'Plantilla_variables_dictamen.txt';
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function InvestigationPanel({ caseId, onBack, canEditTariffs }: { caseId: string; onBack: () => void; canEditTariffs: boolean }) {
  const [data, setData] = useState<Payload | null>(null);
  const [calc, setCalc] = useState<Variables | null>(null);
  const [party, setParty] = useState(''); const [taxId, setTaxId] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [saved, setSaved] = useState('');
  const [showTariffs, setShowTariffs] = useState(false);
  const [tariffDraft, setTariffDraft] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const apply = (d: Payload) => { setData(d); setCalc(d.calc); setParty(d.counterparty); setTaxId(d.counterpartyTaxId); };
  const load = useCallback(async () => {
    const res = await fetch(`/api/investigacion/${caseId}`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo cargar el caso'); return; }
    apply(json.data);
  }, [caseId]);
  useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load]);

  async function upload(file: File) {
    setBusy(true); setError('');
    const form = new FormData(); form.append('file', file);
    const res = await fetch(`/api/investigacion/${caseId}`, { method: 'POST', body: form });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo procesar el documento'); return; }
    apply(json.data);
  }
  async function save(patch: { calc?: Variables; counterparty?: string; counterpartyTaxId?: string }) {
    setBusy(true); setError(''); setSaved('');
    const res = await fetch(`/api/investigacion/${caseId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo guardar'); return; }
    apply(json.data); setSaved('Guardado');
  }
  async function saveTariffs() {
    try {
      const res = await fetch('/api/investigacion/tarifas', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tariffs: JSON.parse(tariffDraft) }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) { setError(json.error || 'No se pudieron guardar las tarifas'); return; }
      setShowTariffs(false); await load();
    } catch { setError('El JSON de tarifas no es válido'); }
  }

  if (!data) return error ? <p role="alert" style={{ color: '#B91C1C', fontSize: 13 }}>{error}</p> : <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>;

  const t = data.tariffs;
  const extracted = data.extracted;
  const hasDoc = Boolean(data.file && extracted && calc);
  const conflict = data.conflicts.length > 0;
  const result = calc ? calculateValue(t, calc) : null;
  const docResult = extracted ? calculateValue(t, extracted) : null;
  const needs = calc ? deriveNeeds(t, data.case.discipline, calc) : [];
  const dirty = Boolean(calc && JSON.stringify(calc) !== JSON.stringify(data.calc));
  const scopeLabel = (id: string) => t.scopes.find(s => s.id === id)?.label ?? id;
  const typeLabel = (id: string) => t.expertTypes.find(x => x.id === id)?.label ?? id;
  const resourceLabels = (ids: string[]) => ids.length ? ids.map(id => t.resources.find(r => r.id === id)?.label ?? id).join(', ') : 'Ninguno';
  const sameResources = calc && extracted ? calc.resources.length === extracted.resources.length && calc.resources.every(id => extracted.resources.includes(id)) : true;
  const modifiedVsDoc = calc && extracted ? calc.scope !== extracted.scope || calc.days !== extracted.days || !sameResources || calc.expertType !== extracted.expertType : false;
  const diff = extracted?.statedValue && result ? (result.total - extracted.statedValue) / extracted.statedValue : null;
  const level = diff === null ? null : Math.abs(diff) <= 0.05 ? 'ok' : Math.abs(diff) <= 0.1 ? 'mid' : 'high';
  const levelStyle = { ok: { label: 'Coincide', bg: '#DCFCE7', fg: '#15803D' }, mid: { label: 'Diferencia leve', bg: '#FEF3C7', fg: '#B45309' }, high: { label: 'Diferencia alta', bg: '#FEE2E2', fg: '#B91C1C' } };
  const toggleResource = (id: string) => calc && setCalc({ ...calc, resources: calc.resources.includes(id) ? calc.resources.filter(r => r !== id) : [...calc.resources, id] });
  const [best, ...others] = data.experts;
  const requiredLabel = calc ? typeLabel(calc.expertType) : '';

  return (
    <>
      <button onClick={onBack} style={{ fontSize: 12.5, color: '#9BAAB8', background: 'none', border: 'none', cursor: 'pointer', padding: 0, marginBottom: 12 }}>← Casos</button>
      <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="font-mono-cnp" style={{ fontSize: 11, color: '#9BAAB8' }}>{data.case.code}</span>
            <StatusBadge stage={data.file ? 6 : 2} />
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: '#0F1923', lineHeight: 1.2, margin: 0 }}>Panel de investigación</h1>
          <p style={{ fontSize: 13, color: '#9BAAB8', marginTop: 3 }}>{data.case.title}</p>
        </div>
        {canEditTariffs && (
          <button style={ghostBtn} onClick={async () => { const r = await fetch('/api/investigacion/tarifas'); const j = await r.json(); setTariffDraft(JSON.stringify(j.data.tariffs, null, 2)); setShowTariffs(true); }}>Tarifas de la calculadora</button>
        )}
      </div>
      {error && <p role="alert" style={{ color: '#B91C1C', fontSize: 13, marginBottom: 12 }}>{error}</p>}

      <div className="flex flex-col gap-5" style={{ maxWidth: 1100 }}>
        {/* Conflicto de intereses */}
        {hasDoc || data.counterparty ? (
          <div className="rounded-xl" role={conflict ? 'alert' : undefined}
            style={{ background: conflict ? '#FEF2F2' : 'white', border: `1px solid ${conflict ? '#FECACA' : '#E4E8F0'}`, padding: '16px 20px' }}>
            <div className="flex items-start justify-between gap-6 flex-wrap">
              <div className="flex items-start gap-3 min-w-0" style={{ flex: '1 1 340px' }}>
                <span className="rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ width: 30, height: 30, background: conflict ? '#DC2626' : '#DCFCE7', color: conflict ? 'white' : '#15803D', fontSize: 15, fontWeight: 700 }}>{conflict ? '!' : '✓'}</span>
                <div className="min-w-0">
                  <p style={{ fontSize: 14, fontWeight: 700, color: conflict ? '#B91C1C' : '#15803D' }}>{conflict ? 'Alerta de conflicto de intereses' : 'Sin conflicto de intereses'}</p>
                  {conflict ? (
                    <>
                      <p style={{ fontSize: 13, color: '#7F1D1D', marginTop: 3, lineHeight: 1.5 }}>CNP ya trabajó con la contraparte de este caso. Revise con gerencia antes de continuar.</p>
                      <ul className="mt-2 flex flex-col gap-1" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                        {data.conflicts.map((item, i) => (
                          <li key={i} style={{ fontSize: 12.5, color: '#7F1D1D' }}>
                            <strong>{item.party}</strong> · {item.role}{item.caseCode ? <> en <span className="font-mono-cnp">{item.caseCode}</span></> : null}{item.year ? ` (${item.year})` : ''}
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 3, lineHeight: 1.5 }}>No hay antecedentes de trabajo de CNP con la contraparte identificada.</p>
                  )}
                </div>
              </div>
              <div style={{ flex: '0 1 280px' }}>
                <label style={{ fontSize: 11.5, color: conflict ? '#991B1B' : '#9BAAB8' }}>
                  Contraparte del caso
                  <input value={party} onChange={e => setParty(e.target.value)} placeholder="Nombre de la contraparte"
                    style={{ display: 'block', width: '100%', marginTop: 4, fontSize: 13, color: '#0F1923', padding: '7px 10px', borderRadius: 8, border: '1px solid #CBD5E1', background: 'white', outline: 'none', fontFamily: 'inherit' }} />
                </label>
                <label style={{ fontSize: 11.5, color: conflict ? '#991B1B' : '#9BAAB8', display: 'block', marginTop: 8 }}>
                  NIT / documento (opcional)
                  <input value={taxId} onChange={e => setTaxId(e.target.value)}
                    style={{ display: 'block', width: '100%', marginTop: 4, fontSize: 13, color: '#0F1923', padding: '7px 10px', borderRadius: 8, border: '1px solid #CBD5E1', background: 'white', outline: 'none', fontFamily: 'inherit' }} />
                </label>
                <button disabled={busy} style={{ ...ghostBtn, marginTop: 8 }} onClick={() => save({ counterparty: party, counterpartyTaxId: taxId })}>Verificar y guardar contraparte</button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Documento del caso */}
        <Section title="Documento del caso" subtitle="Suba el documento del caso. De él salen el valor del dictamen, las necesidades, el perito idóneo y la contraparte.">
          <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,.txt,.md,.csv" className="sr-only" onChange={e => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} />
          {data.file && extracted ? (
            <div className="flex items-center justify-between gap-4 flex-wrap rounded-lg" style={{ border: '1px solid #E4E8F0', padding: '12px 16px' }}>
              <div className="flex items-center gap-3 min-w-0">
                <span className="rounded flex items-center justify-center flex-shrink-0" style={{ width: 28, height: 32, background: '#EEF3FD', color: '#1D4ED8', fontSize: 8.5, fontWeight: 700 }}>DOC</span>
                <div className="min-w-0">
                  <p className="truncate" style={{ fontSize: 13.5, fontWeight: 600, color: '#0F1923' }}>{data.file.name}</p>
                  <p style={{ fontSize: 12, color: '#9BAAB8' }}>
                    {[fileSize(data.file.size), `Subido el ${fileDate(data.file.updatedAt)}`, extracted.origin === 'documento' ? 'Variables leídas del documento' : 'Variables estimadas: no se encontraron en el documento'].filter(Boolean).join(' · ')}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Pill bg="#DCFCE7" fg="#15803D">Analizado</Pill>
                <button style={ghostBtn} disabled={busy} onClick={() => fileRef.current?.click()}>Reemplazar documento</button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl text-center" style={{ border: '1.5px dashed #CBD5E1', background: '#FAFBFC', padding: '32px 20px' }}>
              <p style={{ fontSize: 14, fontWeight: 600, color: '#0F1923' }}>Aún no hay documento del caso</p>
              <p style={{ fontSize: 12.5, color: '#5E6E85', margin: '6px auto 16px', maxWidth: 520, lineHeight: 1.5 }}>El documento debe traer las mismas variables de la calculadora: alcance, tiempo, recursos y tipo de perito.</p>
              <div className="flex items-center justify-center gap-3 flex-wrap">
                <button style={{ ...primaryBtn, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? 'Analizando…' : 'Subir documento'}</button>
                <button style={ghostBtn} onClick={downloadTemplate}>Descargar plantilla de variables</button>
              </div>
            </div>
          )}
          {data.file && (
            <button style={{ fontSize: 12, fontWeight: 600, color: '#1D4ED8', background: 'none', border: 'none', cursor: 'pointer', padding: 0, marginTop: 12 }} onClick={downloadTemplate}>Descargar plantilla de variables →</button>
          )}
        </Section>

        {hasDoc && calc && extracted && result && docResult && (
          <>
            {/* Calculadora */}
            <Section title="Calculadora del valor del dictamen"
              subtitle="Las variables de la calculadora son las mismas que trae el documento. Se cargan con lo que dice el documento y puede ajustarlas para comparar."
              action={modifiedVsDoc ? <button style={ghostBtn} onClick={() => setCalc({ scope: extracted.scope, days: extracted.days, resources: extracted.resources, expertType: extracted.expertType })}>Volver a los valores del documento</button> : undefined}>
              <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <div className="flex flex-col gap-5">
                  <div>
                    <VariableHeader title="1. Alcance" docValue={scopeLabel(extracted.scope)} differs={calc.scope !== extracted.scope} />
                    <div className="grid grid-cols-2 gap-2">
                      {t.scopes.map(s => <OptionCard key={s.id} selected={calc.scope === s.id} onClick={() => setCalc({ ...calc, scope: s.id })} title={s.label} detail={s.detail} meta={`×${s.factor.toFixed(1)}`} />)}
                    </div>
                  </div>
                  <div>
                    <VariableHeader title="2. Tiempo" docValue={`${extracted.days} días hábiles`} differs={calc.days !== extracted.days} />
                    <div className="flex items-center gap-4">
                      <input type="range" min={t.minDays} max={t.maxDays} step={1} value={calc.days} aria-label="Días hábiles" onChange={e => setCalc({ ...calc, days: Number(e.target.value) })} style={{ flex: 1, accentColor: '#1D4ED8' }} />
                      <span style={{ fontSize: 15, fontWeight: 700, color: '#0F1923', minWidth: 110, textAlign: 'right' }}>{calc.days} días hábiles</span>
                    </div>
                  </div>
                  <div>
                    <VariableHeader title="3. Recursos" docValue={resourceLabels(extracted.resources)} differs={!sameResources} />
                    <div className="flex flex-wrap gap-2">
                      {t.resources.map(r => {
                        const on = calc.resources.includes(r.id);
                        return (
                          <button key={r.id} type="button" aria-pressed={on} onClick={() => toggleResource(r.id)}
                            style={{ fontSize: 12.5, padding: '7px 12px', borderRadius: 999, cursor: 'pointer', fontWeight: 600, border: `1.5px solid ${on ? '#1D4ED8' : '#E4E8F0'}`, background: on ? '#F5F8FF' : 'white', color: on ? '#1D4ED8' : '#5E6E85' }}>
                            {r.label} <span className="font-mono-cnp" style={{ fontWeight: 400, opacity: 0.8 }}>· {money(r.cost)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <VariableHeader title="4. Tipo de perito" docValue={typeLabel(extracted.expertType)} differs={calc.expertType !== extracted.expertType} />
                    <div className="grid grid-cols-2 gap-2">
                      {t.expertTypes.map(x => <OptionCard key={x.id} selected={calc.expertType === x.id} onClick={() => setCalc({ ...calc, expertType: x.id })} title={x.label} detail={x.detail} meta={`${money(x.rate)}/día`} />)}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl flex flex-col" style={{ background: '#F5F8FF', border: '1px solid #DBEAFE', padding: 20 }}>
                  <span style={labelStyle}>Valor del dictamen</span>
                  <p style={{ fontSize: 32, fontWeight: 700, color: '#0F2D6E', letterSpacing: '-0.02em', lineHeight: 1.1, marginTop: 8 }}>{money(result.total)}</p>
                  <p style={{ fontSize: 12, color: '#9BAAB8', marginTop: 4 }}>Según los valores de la calculadora</p>
                  <div className="flex flex-col mt-4" style={{ fontSize: 12.5 }}>
                    {[
                      [`Honorarios (${calc.days} días × ${money(result.rate)})`, money(result.fees)],
                      [`Factor de alcance ×${result.factor.toFixed(1)}`, money(result.scoped)],
                      ['Recursos', money(result.resources)],
                      [`Gestión CNP (${Math.round(t.managementFee * 100)}%)`, money(result.management)],
                    ].map(([label, value]) => (
                      <div key={label} className="flex items-center justify-between gap-3" style={{ padding: '7px 0', borderBottom: '1px solid #DBEAFE' }}>
                        <span style={{ color: '#5E6E85' }}>{label}</span><span style={{ color: '#0F1923', fontWeight: 600 }}>{value}</span>
                      </div>
                    ))}
                  </div>
                  <p style={{ fontSize: 11, color: '#9BAAB8', marginTop: 10, lineHeight: 1.5 }}>
                    Valor = (honorarios × factor de alcance + recursos) + gestión CNP. Con las variables del documento: {money(docResult.total)}.
                  </p>
                  <div className="flex items-center gap-2 mt-3">
                    <button disabled={busy || !dirty} onClick={() => save({ calc })} style={{ ...ghostBtn, opacity: busy || !dirty ? 0.5 : 1 }}>Guardar cálculo</button>
                    {saved && !dirty && <span style={{ fontSize: 12, color: '#15803D' }}>{saved}</span>}
                  </div>
                </div>
              </div>

              <div className="mt-6 rounded-lg overflow-hidden" style={{ border: '1px solid #E4E8F0' }}>
                <div className="grid" style={{ gridTemplateColumns: '1fr 1.4fr 1.4fr 0.9fr', padding: '10px 16px', background: '#F8FAFC', borderBottom: '1px solid #E4E8F0' }}>
                  {['Variable', 'Lo que dice el documento', 'Lo que calcula la calculadora', 'Estado'].map(h => <span key={h} style={{ ...labelStyle, fontSize: 10 }}>{h}</span>)}
                </div>
                {[
                  { variable: 'Alcance', doc: scopeLabel(extracted.scope), calc: scopeLabel(calc.scope), same: extracted.scope === calc.scope },
                  { variable: 'Tiempo', doc: `${extracted.days} días hábiles`, calc: `${calc.days} días hábiles`, same: extracted.days === calc.days },
                  { variable: 'Recursos', doc: resourceLabels(extracted.resources), calc: resourceLabels(calc.resources), same: sameResources },
                  { variable: 'Tipo de perito', doc: typeLabel(extracted.expertType), calc: typeLabel(calc.expertType), same: extracted.expertType === calc.expertType },
                ].map(row => (
                  <div key={row.variable} className="grid items-center" style={{ gridTemplateColumns: '1fr 1.4fr 1.4fr 0.9fr', padding: '11px 16px', borderBottom: '1px solid #F4F6FA', fontSize: 13, gap: 8 }}>
                    <span style={{ fontWeight: 600, color: '#0F1923' }}>{row.variable}</span>
                    <span style={{ color: '#5E6E85' }}>{row.doc}</span>
                    <span style={{ color: row.same ? '#5E6E85' : '#B45309', fontWeight: row.same ? 400 : 600 }}>{row.calc}</span>
                    <span>{row.same ? <Pill bg="#DCFCE7" fg="#15803D">Coincide</Pill> : <Pill bg="#FEF3C7" fg="#B45309">Difiere</Pill>}</span>
                  </div>
                ))}
                <div className="grid items-center" style={{ gridTemplateColumns: '1fr 1.4fr 1.4fr 0.9fr', padding: '12px 16px', fontSize: 13, gap: 8, background: '#FAFBFC' }}>
                  <span style={{ fontWeight: 700, color: '#0F1923' }}>Valor del dictamen</span>
                  <span style={{ color: '#0F1923', fontWeight: 600 }}>{extracted.statedValue ? money(extracted.statedValue) : 'No indicado'}</span>
                  <span style={{ color: '#0F1923', fontWeight: 600 }}>
                    {money(result.total)}
                    {diff !== null && <span style={{ fontSize: 11.5, fontWeight: 500, color: '#9BAAB8', marginLeft: 6 }}>{diff > 0 ? '+' : ''}{(diff * 100).toFixed(1)}%</span>}
                  </span>
                  <span>{level ? <Pill bg={levelStyle[level].bg} fg={levelStyle[level].fg}>{levelStyle[level].label}</Pill> : <Pill bg="#F1F5F9" fg="#5E6E85">Sin valor</Pill>}</span>
                </div>
              </div>
            </Section>

            <div className="grid gap-5 xl:grid-cols-2 items-start">
              <Section title="Necesidades del dictamen" subtitle={`${needs.length} necesidades identificadas a partir de ${data.file?.name} y las variables del caso.`}>
                <div className="flex flex-col gap-4">
                  {(['Documental', 'Técnica', 'Operativa'] as const).map(group => {
                    const items = needs.filter(n => n.group === group);
                    if (!items.length) return null;
                    return (
                      <div key={group}>
                        <p style={{ fontSize: 12, fontWeight: 700, color: '#0F2D6E', marginBottom: 6 }}>{group}</p>
                        <ul className="flex flex-col" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                          {items.map(need => (
                            <li key={need.title} className="flex items-start justify-between gap-3" style={{ padding: '8px 0', borderTop: '1px solid #F4F6FA' }}>
                              <div className="min-w-0">
                                <p style={{ fontSize: 13, fontWeight: 600, color: '#0F1923' }}>{need.title}</p>
                                <p style={{ fontSize: 12, color: '#9BAAB8', marginTop: 1, lineHeight: 1.45 }}>{need.detail}</p>
                              </div>
                              <Pill bg={need.priority === 'Alta' ? '#FEE2E2' : '#F1F5F9'} fg={need.priority === 'Alta' ? '#B91C1C' : '#5E6E85'}>{need.priority}</Pill>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </Section>

              <Section title="Perito idóneo" subtitle={`Según la especialidad${data.case.discipline ? ` (${data.case.discipline})` : ''}, el tipo de perito ${requiredLabel}, la disponibilidad y la calificación.`}>
                {best ? (
                  <>
                    <div className="rounded-xl" style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', padding: 18 }}>
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <Pill bg="#16A34A" fg="white">Perito idóneo</Pill>
                          <p style={{ fontSize: 16, fontWeight: 700, color: '#0F1923', marginTop: 8 }}>{best.name}</p>
                          <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 2 }}>{best.brand}</p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p style={{ fontSize: 28, fontWeight: 700, color: '#15803D', lineHeight: 1 }}>{best.score}%</p>
                          <p style={{ fontSize: 11, color: '#9BAAB8' }}>de afinidad</p>
                        </div>
                      </div>
                      <ul className="mt-3 flex flex-col gap-1" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                        {best.reasons.map(reason => <li key={reason} style={{ fontSize: 12.5, color: '#166534' }}>✓ {reason}</li>)}
                        {best.concerns.map(concern => <li key={concern} style={{ fontSize: 12.5, color: '#B45309' }}>• {concern}</li>)}
                      </ul>
                    </div>
                    {others.length > 0 && <p style={{ ...labelStyle, margin: '18px 0 6px' }}>Otras opciones</p>}
                    {others.slice(0, 3).map(match => (
                      <div key={match.userId} className="flex items-center justify-between gap-3" style={{ padding: '9px 0', borderTop: '1px solid #F4F6FA' }}>
                        <div className="min-w-0">
                          <p style={{ fontSize: 13, fontWeight: 600, color: '#0F1923' }}>{match.name}</p>
                          <p style={{ fontSize: 11.5, color: '#9BAAB8' }}>{match.concerns[0] ?? match.reasons[0]}</p>
                        </div>
                        <span style={{ fontSize: 14, fontWeight: 700, color: '#0F2D6E' }}>{match.score}%</span>
                      </div>
                    ))}
                  </>
                ) : <p style={{ fontSize: 13, color: '#9BAAB8' }}>No hay peritos registrados para recomendar.</p>}
              </Section>
            </div>
          </>
        )}
      </div>

      {showTariffs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(13,27,46,0.48)' }} onClick={() => setShowTariffs(false)}>
          <div onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Tarifas" className="bg-white rounded-xl card-shadow" style={{ width: '100%', maxWidth: 680, maxHeight: '90vh', overflow: 'auto', padding: 24 }}>
            <p style={{ fontSize: 18, fontWeight: 700, color: '#0F1923' }}>Tarifas de la calculadora</p>
            <p style={{ fontSize: 12.5, color: '#5E6E85', margin: '6px 0 10px' }}>Valores iniciales del prototipo, pendientes de confirmar con el cliente. Se aplican a todos los cálculos nuevos.</p>
            <textarea value={tariffDraft} onChange={e => setTariffDraft(e.target.value)} rows={18} spellCheck={false}
              style={{ width: '100%', border: '1px solid #CBD5E1', borderRadius: 8, padding: '8px 10px', fontFamily: 'ui-monospace, monospace', fontSize: 12 }} />
            <div className="flex gap-2" style={{ marginTop: 12 }}>
              <button onClick={saveTariffs} style={primaryBtn}>Guardar tarifas</button>
              <button onClick={() => setShowTariffs(false)} style={{ ...ghostBtn, border: 'none' }}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function InvestigacionPage() {
  const { user } = useAuth();
  const [cases, setCases] = useState<CaseLite[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(async () => {
      const res = await fetch('/api/cases?limit=100');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) setCases(json.data); else setError(json.error || 'No se pudieron cargar los casos');
    }, 0);
    return () => clearTimeout(t);
  }, []);

  if (selected) return <InvestigationPanel caseId={selected} onBack={() => setSelected(null)} canEditTariffs={Boolean(user?.role === 'junta' || user?.allRoles)} />;

  return (
    <>
      <PageHeader title="Panel de investigación" subtitle="Abra el panel de investigación de cada caso" />
      {error && <p role="alert" style={{ color: '#B91C1C', fontSize: 13 }}>{error}</p>}
      {!cases && !error && <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>}
      <div className="flex flex-col gap-3" style={{ maxWidth: 900 }}>
        {cases?.map(c => (
          <div key={c._id} className="bg-white rounded-xl card-shadow p-5 flex items-center justify-between gap-6 flex-wrap">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="font-mono-cnp" style={{ fontSize: 11, color: '#9BAAB8' }}>{c.caseCode}</span>
                {c.status && <span style={{ fontSize: 10.5, fontWeight: 600, color: '#5E6E85', background: '#F1F5F9', borderRadius: 4, padding: '2px 7px' }}>{c.status.replace(/_/g, ' ')}</span>}
              </div>
              <p style={{ fontSize: 15, fontWeight: 700, color: '#0F1923' }}>{c.title}</p>
              {(c.client?.name || c.discipline) && <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 2 }}>{[c.client?.name, c.discipline].filter(Boolean).join(' · ')}</p>}
            </div>
            <button onClick={() => setSelected(c._id)} style={{ fontSize: 13, fontWeight: 600, padding: '8px 16px', borderRadius: 8, border: '1.5px solid #0F2D6E', background: 'white', color: '#0F2D6E', cursor: 'pointer' }}>Abrir panel</button>
          </div>
        ))}
        {cases && cases.length === 0 && <p style={{ fontSize: 13, color: '#9BAAB8' }}>No hay casos.</p>}
      </div>
    </>
  );
}
