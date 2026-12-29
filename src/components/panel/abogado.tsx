'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useDocumentosEnVivo } from '@/hooks/usePusher';
import { PdfBadge, SectionLabel, labelStyle, primaryBtn, smallBtn } from './kit';

// Piezas del Panel Abogado del prototipo «CRM CNP | PERITUS» (ProposalNotification / DictamenNotifications), con datos reales.

export interface PanelCase {
  id: string; code: string; title: string; status: string; executionStart: string | null; responsible?: string | null;
  quote: { id: string; version: number; status: string; finalValue: number | null; validUntil: string | null; sentAt: string | null; pdfUrl: string | null; installments: number } | null;
  payments: Array<{ id: string; number: number; amount: number; percentage: number; dueDate: string | null; status: string; receiptUploaded: boolean }>;
  dictamen: { approvedAt: string; downloadUrl: string; annexUrl: string | null } | null;
}
export interface CompanyDoc { kind: string; label: string; downloadUrl: string | null; document: { fileName: string | null } | null }

export const money = (n: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n).replace(/\s/g, ' ');
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const longDate = (v?: string | null) => { if (!v) return '—'; const d = new Date(v); return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

const secondaryBtn = { ...primaryBtn, background: 'white', color: '#0F2D6E' };

export function useAbogado() {
  const [data, setData] = useState<{ canAct: boolean; cases: PanelCase[] } | null>(null);
  const [docs, setDocs] = useState<CompanyDoc[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([fetch('/api/panel/abogado'), fetch('/api/company-documents')]);
    const ja = await a.json().catch(() => ({}));
    if (!a.ok || !ja.success) { setError(ja.error || 'No se pudieron cargar sus casos'); return; }
    setError(''); setData(ja.data);
    const jb = await b.json().catch(() => ({}));
    if (b.ok && jb.success) setDocs(jb.data);
  }, []);
  useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load]);
  useDocumentosEnVivo(() => void load());

  async function approve(c: PanelCase) {
    if (!c.quote) return false;
    setBusy(true); setError('');
    const res = await fetch(`/api/quotes/${c.quote.id}/approve`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo aprobar la propuesta'); return false; }
    await load(); return true;
  }
  async function suggest(c: PanelCase, message: string) {
    if (!c.quote) return false;
    setBusy(true); setError('');
    const res = await fetch(`/api/quotes/${c.quote.id}/feedback`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message }) });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok || !json.success) { setError(json.error || 'No se pudieron enviar las sugerencias'); return false; }
    await load(); return true;
  }
  async function uploadReceipt(caseId: string, paymentId: string, file: File) {
    setBusy(true); setError('');
    const form = new FormData(); form.append('paymentId', paymentId); form.append('file', file);
    const res = await fetch(`/api/cases/${caseId}/payment-receipts`, { method: 'POST', body: form });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo cargar el comprobante'); return false; }
    await load(); return true;
  }
  return { data, docs, error, busy, load, approve, suggest, uploadReceipt };
}

/** Contenido de la notificación de propuesta comercial: PDF, aprobación y sugerencias. */
export function ProposalNotification({ c, canAct, busy, error, onApprove, onSuggest, onGoPayments }: {
  c: PanelCase; canAct: boolean; busy: boolean; error: string; onApprove: () => Promise<boolean>; onSuggest: (message: string) => Promise<boolean>; onGoPayments: () => void;
}) {
  const [suggesting, setSuggesting] = useState(false);
  const [draft, setDraft] = useState('');
  const [sent, setSent] = useState('');
  const q = c.quote!;
  const approved = q.status === 'aprobada';

  return (
    <div className="mt-4" onClick={e => e.stopPropagation()} style={{ cursor: 'default' }}>
      <div className="rounded-lg overflow-hidden" style={{ border: '1px solid #E4E8F0' }}>
        <div className="flex items-center gap-2.5" style={{ padding: '10px 14px', background: 'white', borderBottom: '1px solid #E4E8F0' }}>
          <PdfBadge />
          <div className="min-w-0">
            <p className="truncate" style={{ fontSize: 12.5, fontWeight: 600, color: '#0F1923' }}>Propuesta_Comercial_{c.code}.pdf</p>
            <p style={{ fontSize: 11, color: '#9BAAB8' }}>Propuesta comercial · v{q.version}{q.finalValue !== null ? ` · ${money(q.finalValue)}` : ''}</p>
          </div>
        </div>
        <div style={{ background: '#EEF1F6', padding: 16 }}>
          {q.pdfUrl
            ? <iframe src={q.pdfUrl} title="Propuesta" style={{ width: '100%', height: 340, border: 'none', background: 'white', borderRadius: 4 }} />
            : <p style={{ fontSize: 13, color: '#9BAAB8', textAlign: 'center', padding: 24 }}>La propuesta no tiene un PDF adjunto. Contacte a su asesor comercial.</p>}
        </div>
      </div>

      {error && <p role="alert" style={{ color: '#B91C1C', fontSize: 13, marginTop: 10 }}>{error}</p>}

      {canAct && !approved && !suggesting && !sent && (
        <>
          <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 12 }}>Al aprobar se habilita el pago de entrada (50%); el saldo (50%) se paga con la entrega del dictamen.</p>
          <div className="flex items-center gap-2.5 flex-wrap mt-3">
            <button disabled={busy} style={{ ...primaryBtn, opacity: busy ? 0.5 : 1 }} onClick={async () => { if (await onApprove()) onGoPayments(); }}>Aprobar</button>
            <button disabled={busy} style={secondaryBtn} onClick={() => setSuggesting(true)}>Sugerencias de cambios</button>
          </div>
        </>
      )}
      {!canAct && !approved && <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 12 }}>Solo el cliente puede aprobar o comentar la propuesta.</p>}

      {!approved && suggesting && (
        <div className="mt-4">
          <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={3} autoFocus
            placeholder="Describa los cambios que sugiere a la propuesta…"
            style={{ width: '100%', fontSize: 13, lineHeight: 1.5, color: '#0F1923', padding: '10px 12px', borderRadius: 8, border: '1px solid #CBD5E1', background: 'white', resize: 'vertical', outline: 'none', fontFamily: 'inherit' }} />
          <div className="flex items-center gap-2 mt-2">
            <button disabled={draft.trim().length < 5 || busy} onClick={async () => { if (await onSuggest(draft.trim())) { setSent(draft.trim()); setSuggesting(false); } }}
              style={{ ...primaryBtn, opacity: draft.trim().length >= 5 ? 1 : 0.45, cursor: draft.trim().length >= 5 ? 'pointer' : 'not-allowed' }}>Enviar sugerencias</button>
            <button onClick={() => { setSuggesting(false); setDraft(''); }} style={{ fontSize: 12.5, fontWeight: 600, color: '#5E6E85', background: 'none', border: 'none', cursor: 'pointer', padding: '8px 6px' }}>Cancelar</button>
          </div>
        </div>
      )}

      {approved && (
        <div className="flex items-center justify-between gap-3 flex-wrap mt-4 rounded-lg" style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '10px 14px' }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: '#15803D' }}>Propuesta aprobada · los pagos se gestionan en la sección Pagos</span>
          <button style={smallBtn} onClick={onGoPayments}>Ir a Pagos</button>
        </div>
      )}
      {sent && (
        <div className="mt-4 rounded-lg" style={{ background: '#FFF7ED', border: '1px solid #FED7AA', padding: '10px 14px' }}>
          <p style={{ fontSize: 12.5, fontWeight: 600, color: '#C2410C' }}>Sugerencias enviadas a CNP</p>
          <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 3, lineHeight: 1.5 }}>{sent}</p>
        </div>
      )}
    </div>
  );
}

/** Documento final y anexos que recibe el cliente cuando gerencia aprueba el dictamen. */
export function DictamenDelivery({ c }: { c: PanelCase }) {
  const [showAnnexes, setShowAnnexes] = useState(false);
  const d = c.dictamen!;
  return (
    <div className="mt-3 rounded-lg" style={{ border: '1px solid #E4E8F0' }} onClick={e => e.stopPropagation()}>
      <div className="flex items-center justify-between gap-3 flex-wrap" style={{ padding: '10px 14px' }}>
        <div className="flex items-center gap-2.5 min-w-0">
          <PdfBadge />
          <div className="min-w-0">
            <p className="truncate" style={{ fontSize: 12.5, fontWeight: 600, color: '#0F1923' }}>Dictamen_final_{c.code}.pdf</p>
            <p style={{ fontSize: 11, color: '#9BAAB8' }}>Dictamen final · aprobado por gerencia</p>
          </div>
        </div>
        <div className="flex gap-2">
          <a href={d.downloadUrl} style={{ ...smallBtn, borderColor: '#0F2D6E', color: '#0F2D6E', textDecoration: 'none' }}>Descargar</a>
        </div>
      </div>
      {d.annexUrl && (
        <div style={{ padding: '10px 14px', borderTop: '1px solid #EEF1F6', background: '#FAFBFC' }}>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <p style={{ fontSize: 12.5, fontWeight: 600, color: '#0F1923' }}>Anexos del dictamen</p>
              <a href={d.annexUrl} target="_blank" rel="noreferrer" className="truncate" style={{ display: 'block', fontSize: 11.5, color: '#1D4ED8' }}>{d.annexUrl}</a>
            </div>
            <a href={d.annexUrl} target="_blank" rel="noreferrer" onClick={() => setShowAnnexes(true)} style={{ ...smallBtn, textDecoration: 'none' }}>{showAnnexes ? 'Abrir de nuevo' : 'Abrir anexos'}</a>
          </div>
        </div>
      )}
    </div>
  );
}

function PaymentSlot({ index, title, amount, description, file, validated, canAct, busy, dueDate, onAttach }: {
  index: number; title: string; amount: string; description: string; file: boolean; validated: boolean; canAct: boolean; busy: boolean; dueDate: string | null; onAttach: () => void;
}) {
  return (
    <div className="rounded-xl" style={{ border: `1px solid ${file ? '#BBF7D0' : '#E4E8F0'}`, background: file ? '#F0FDF4' : 'white', padding: '16px 18px' }}>
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-start gap-3 min-w-0">
          <span className="rounded-full flex items-center justify-center flex-shrink-0"
            style={{ width: 26, height: 26, background: file ? '#16A34A' : '#EEF3FD', color: file ? 'white' : '#1D4ED8', fontSize: 12, fontWeight: 700 }}>
            {file ? <svg width="12" height="10" viewBox="0 0 14 11" fill="none"><path d="M1 5.5L5 9.5L13 1.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg> : index}
          </span>
          <div className="min-w-0">
            <p style={{ fontSize: 14, fontWeight: 650, color: '#0F1923' }}>{title}</p>
            <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 2, lineHeight: 1.5 }}>{description}{dueDate ? ` Vence el ${longDate(dueDate)}.` : ''}</p>
          </div>
        </div>
        <span style={{ fontSize: 15, fontWeight: 700, color: '#0F2D6E', whiteSpace: 'nowrap' }}>{amount}</span>
      </div>
      <div className="flex items-center justify-between gap-3 flex-wrap" style={{ marginTop: 14, paddingTop: 12, borderTop: '1px dashed #E4E8F0' }}>
        <span style={{ fontSize: 12, color: file ? '#15803D' : '#9BAAB8' }}>
          {validated ? 'Pagado · validado por CNP' : file ? 'Constancia recibida · en revisión de CNP' : 'Constancia de pago pendiente'}
        </span>
        {!validated && canAct && (
          <button disabled={busy} onClick={onAttach} style={{ ...smallBtn, opacity: busy ? 0.5 : 1 }}>{file ? 'Reemplazar constancia' : 'Adjuntar constancia'}</button>
        )}
      </div>
    </div>
  );
}

const FIXED_DETAIL: Record<string, string> = {
  rut: 'Registro Único Tributario de CNP',
  camara: 'Certificado de existencia y representación legal',
  bank: 'Cuenta para la transferencia de los pagos',
};
function FixedDocument({ doc }: { doc: CompanyDoc }) {
  return (
    <div className="rounded-lg" style={{ border: '1px solid #E4E8F0' }}>
      <div className="flex items-center justify-between gap-3" style={{ padding: '10px 14px' }}>
        <div className="flex items-center gap-2.5 min-w-0">
          <PdfBadge />
          <div className="min-w-0">
            <p style={{ fontSize: 13, fontWeight: 600, color: '#0F1923' }}>{doc.label}</p>
            <p style={{ fontSize: 11.5, color: '#9BAAB8' }}>{doc.document?.fileName ?? FIXED_DETAIL[doc.kind] ?? ''}</p>
          </div>
        </div>
        {doc.downloadUrl
          ? <a href={doc.downloadUrl} target="_blank" rel="noreferrer" style={{ ...smallBtn, textDecoration: 'none' }}>Ver</a>
          : <span className="inline-flex rounded-full" style={{ background: '#F1F5F9', color: '#5E6E85', fontSize: 11, fontWeight: 600, padding: '2px 9px' }}>Pendiente de cargar</span>}
      </div>
    </div>
  );
}

/** Sección Pagos del abogado: pagos de la propuesta aprobada, constancias y documentos fijos. */
export function PaymentsView({ state, onGoNotifications }: { state: ReturnType<typeof useAbogado>; onGoNotifications: () => void }) {
  const { data, docs, error, busy, uploadReceipt } = state;
  const fileRef = useRef<HTMLInputElement>(null);
  const target = useRef<{ caseId: string; paymentId: string } | null>(null);
  const cases = (data?.cases ?? []).filter(c => c.quote);
  const statusChip = {
    enviada: { label: 'Propuesta pendiente de aprobación', bg: '#FEF3C7', fg: '#B45309' },
    aprobada: { label: 'Propuesta aprobada', bg: '#DCFCE7', fg: '#15803D' },
  } as Record<string, { label: string; bg: string; fg: string }>;

  return (
    <>
      <div className="mb-6">
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#0F1923', lineHeight: 1.2, margin: 0 }}>Pagos</h1>
        <p style={{ fontSize: 13, color: '#9BAAB8', marginTop: 3 }}>Pagos de sus servicios, constancias y documentos para realizarlos</p>
      </div>
      <input ref={fileRef} type="file" hidden accept=".pdf,.jpg,.jpeg,.png"
        onChange={(e) => { const f = e.target.files?.[0]; if (f && target.current) void uploadReceipt(target.current.caseId, target.current.paymentId, f); e.target.value = ''; }} />
      {error && <p role="alert" style={{ color: '#B91C1C', fontSize: 13, marginBottom: 12 }}>{error}</p>}
      {data && cases.length === 0 && (
        <div className="flex flex-col items-center justify-center py-24">
          <p style={{ fontSize: 16, fontWeight: 600, color: '#1A2436', marginBottom: 6 }}>Aún no tiene propuestas</p>
          <p style={{ fontSize: 13.5, color: '#9BAAB8', textAlign: 'center', maxWidth: 340 }}>Cuando CNP le envíe una propuesta, podrá aprobarla desde Notificaciones y aquí verá sus pagos.</p>
        </div>
      )}
      <div className="flex flex-col gap-5" style={{ maxWidth: 820 }}>
        {cases.map(c => {
          const q = c.quote!;
          const chip = statusChip[q.status] ?? { label: 'En gestión', bg: '#F1F5F9', fg: '#5E6E85' };
          const approved = q.status === 'aprobada';
          return (
            <div key={c.id} className="flex flex-col gap-5">
              <div className="bg-white rounded-xl card-shadow p-6">
                <div className="flex items-start justify-between gap-6 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="font-mono-cnp" style={{ fontSize: 11, color: '#9BAAB8' }}>{c.code}</span>
                      <span className="inline-flex items-center rounded-full" style={{ background: chip.bg, color: chip.fg, fontSize: 11, fontWeight: 600, padding: '2px 9px' }}>{chip.label}</span>
                    </div>
                    <h2 style={{ fontSize: 17, fontWeight: 700, color: '#0F1923', margin: 0 }}>{c.title}</h2>
                  </div>
                  {q.finalValue !== null && (
                    <div className="text-right">
                      <p style={labelStyle}>Valor total</p>
                      <p style={{ fontSize: 22, fontWeight: 700, color: '#0F2D6E', marginTop: 4 }}>{money(q.finalValue)}</p>
                    </div>
                  )}
                </div>
                {approved ? (
                  <div className={`grid gap-3 mt-5 ${c.payments.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                    {c.payments.map(p => (
                      <div key={p.id} className="rounded-lg" style={{ background: '#F8FAFC', border: '1px solid #EEF1F6', padding: '10px 14px' }}>
                        <p style={{ fontSize: 11.5, color: '#9BAAB8' }}>{p.number === 1 ? 'Pago de entrada' : p.number === c.payments.length ? 'Pago al final del servicio' : `Pago ${p.number}`} · {p.percentage}%</p>
                        <p style={{ fontSize: 15, fontWeight: 700, color: '#0F1923', marginTop: 2 }}>{money(p.amount)}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg mt-5 flex items-center justify-between gap-4 flex-wrap" style={{ background: '#F8FAFC', border: '1px solid #EEF1F6', padding: '12px 16px' }}>
                    <p style={{ fontSize: 13, color: '#5E6E85', lineHeight: 1.5, maxWidth: 520 }}>Los pagos se habilitan cuando apruebe la propuesta comercial. Puede revisarla y aprobarla desde la notificación.</p>
                    <button style={secondaryBtn} onClick={onGoNotifications}>Ir a la notificación</button>
                  </div>
                )}
              </div>

              {approved && (
                <div className="bg-white rounded-xl card-shadow p-6">
                  <p style={labelStyle}>Constancias de pago</p>
                  <p style={{ fontSize: 13, color: '#5E6E85', margin: '6px 0 14px', lineHeight: 1.5 }}>
                    El servicio se paga en {c.payments.length === 2 ? 'dos momentos' : 'varios momentos'}. Cada pago se respalda con su constancia.
                  </p>
                  <div className="flex flex-col gap-3">
                    {c.payments.map(p => (
                      <PaymentSlot key={p.id} index={p.number}
                        title={p.number === 1 ? 'Pago de entrada' : p.number === c.payments.length ? 'Pago al final del servicio' : `Pago ${p.number}`}
                        amount={money(p.amount)}
                        description={p.number === 1 ? `${p.percentage}% del valor del servicio. Se realiza para dar inicio al caso.` : p.number === c.payments.length ? `${p.percentage}% restante. Se realiza al finalizar el servicio.` : `${p.percentage}% del valor del servicio.`}
                        dueDate={p.dueDate} file={p.receiptUploaded || p.status === 'validado'} validated={p.status === 'validado'} canAct={Boolean(data?.canAct)} busy={busy}
                        onAttach={() => { target.current = { caseId: c.id, paymentId: p.id }; fileRef.current?.click(); }} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {cases.some(c => c.quote?.status === 'aprobada') && (
          <div className="bg-white rounded-xl card-shadow p-6">
            <p style={labelStyle}>Documentos para realizar el pago</p>
            <div className="flex flex-col gap-2.5 mt-3.5">
              {docs.map(d => <FixedDocument key={d.kind} doc={d} />)}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export function KpiLabel({ children }: { children: ReactNode }) { return <SectionLabel>{children}</SectionLabel>; }
