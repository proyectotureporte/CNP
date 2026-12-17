'use client';

import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Btn, Card, PageHeader, Pill, SectionLabel, fileDate } from './kit';

// Servicios CNP (prototipo «CRM CNP | PERITUS»: ServicesView, ClientContactView y ExpertConsultationView).
// Las solicitudes llegan al equipo de CNP y su respuesta vuelve a esta misma sección, por notificación y por correo.

export interface Req {
  id: string; code: string; kind: 'contacto' | 'consulta'; topic: string; tier: string | null; urgency: string | null; price: number | null;
  subject: string | null; body: string; status: 'nueva' | 'en_gestion' | 'respondida'; response: string | null;
  respondedByName: string | null; respondedAt: string | null; createdAt: string;
}

const CONTACT_REASONS = ['Orientación sobre un servicio', 'Estado de una solicitud', 'Soporte con la plataforma', 'Otro asunto'];
const SPECIALTIES = ['Financiera y contable', 'Avalúos', 'Ingeniería y obra civil', 'Propiedad intelectual', 'Daños y perjuicios'];
const TIERS = {
  express: { label: 'Consulta Express', price: '$180.000', duration: 'Respuesta escrita · 48 horas' },
  especializada: { label: 'Consulta Especializada', price: '$320.000', duration: 'Videollamada 45 min + resumen' },
} as const;

const label: CSSProperties = { fontSize: 12.5, fontWeight: 600, color: '#5E6E85', display: 'block', marginBottom: 6 };
const field: CSSProperties = { width: '100%', border: '1.5px solid #E4E8F0', borderRadius: 9, padding: '10px 12px', background: '#F8FAFC', color: '#0F1923', fontFamily: 'inherit' };
export const STATUS_PILL: Record<Req['status'], { text: string; bg: string; fg: string }> = {
  nueva: { text: 'Buscando especialista', bg: '#FEF3C7', fg: '#B45309' },
  en_gestion: { text: 'En gestión', bg: '#EEF3FD', fg: '#1D4ED8' },
  respondida: { text: 'Respondida', bg: '#DCFCE7', fg: '#15803D' },
};

async function post(payload: Record<string, string>): Promise<{ ok: boolean; data?: Req; error?: string }> {
  const res = await fetch('/api/panel/solicitudes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const json = await res.json().catch(() => ({}));
  return res.ok && json.success ? { ok: true, data: json.data } : { ok: false, error: json.error || 'No se pudo enviar la solicitud' };
}

function ContactView({ onBack, onSent }: { onBack: () => void; onSent: () => void }) {
  const [sent, setSent] = useState<Req | null>(null);
  const [topic, setTopic] = useState(''); const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    const r = await post({ kind: 'contacto', topic, body });
    setBusy(false);
    if (!r.ok) { setError(r.error ?? ''); return; }
    setSent(r.data ?? null); setTopic(''); setBody(''); onSent();
  }
  return (
    <>
      <PageHeader title="Contactar a CNP" subtitle="Canal directo con nuestro equipo de coordinación" action={<Btn variant="secondary" onClick={onBack}>Volver a servicios</Btn>} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5" style={{ maxWidth: 980 }}>
        <Card className="lg:col-span-2 p-6">
          {sent ? (
            <div className="py-14 text-center">
              <div className="mx-auto mb-4 flex items-center justify-center rounded-full" style={{ width: 46, height: 46, background: '#DCFCE7', color: '#16A34A', fontSize: 22 }}>✓</div>
              <p style={{ fontSize: 17, fontWeight: 700, color: '#0F1923' }}>Mensaje recibido</p>
              <p style={{ fontSize: 13, color: '#5E6E85', marginTop: 5 }}>CNP responderá en este mismo canal en un máximo de 1 día hábil. Solicitud <span className="font-mono-cnp">{sent.code}</span>.</p>
              <div className="mt-5"><Btn variant="secondary" onClick={() => setSent(null)}>Enviar otro mensaje</Btn></div>
            </div>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-4">
              <div><SectionLabel>Nuevo mensaje</SectionLabel></div>
              <label><span style={label}>Motivo</span>
                <select required value={topic} onChange={e => setTopic(e.target.value)} style={field}>
                  <option value="">Seleccione una opción</option>
                  {CONTACT_REASONS.map(r => <option key={r}>{r}</option>)}
                </select>
              </label>
              <label><span style={label}>¿Cómo podemos ayudarle?</span>
                <textarea required rows={6} value={body} onChange={e => setBody(e.target.value)} placeholder="Describa brevemente su necesidad…" style={{ ...field, padding: '11px 12px', resize: 'vertical', outline: 'none' }} />
              </label>
              {error && <p role="alert" style={{ fontSize: 12.5, color: '#B91C1C' }}>{error}</p>}
              <div className="flex justify-end"><Btn disabled={busy}>{busy ? 'Enviando…' : 'Enviar a CNP'}</Btn></div>
            </form>
          )}
        </Card>
        <Card className="p-5 self-start">
          <SectionLabel>Compromiso de atención</SectionLabel>
          <div className="mt-4 flex flex-col gap-4">
            {[['Canal seguro', 'Su comunicación siempre es gestionada por CNP.'], ['Respuesta', 'Máximo 1 día hábil para solicitudes generales.'], ['Trazabilidad', 'Cada mensaje queda asociado a su perfil.']].map(([title, text]) => (
              <div key={title} className="pb-4" style={{ borderBottom: '1px solid #EEF1F6' }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: '#0F1923' }}>{title}</p>
                <p style={{ fontSize: 12, color: '#5E6E85', lineHeight: 1.5, marginTop: 2 }}>{text}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}

function ConsultationView({ onBack, onSent }: { onBack: () => void; onSent: () => void }) {
  const [selected, setSelected] = useState<keyof typeof TIERS>('express');
  const [sent, setSent] = useState<Req | null>(null);
  const [f, setF] = useState({ topic: '', urgency: 'Normal', subject: '', body: '' });
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    const r = await post({ kind: 'consulta', tier: selected, ...f });
    setBusy(false);
    if (!r.ok) { setError(r.error ?? ''); return; }
    setSent(r.data ?? null); onSent();
  }
  return (
    <>
      <PageHeader title="Consulta con un experto" subtitle="Orientación puntual, precio definido y respuesta coordinada por CNP" action={<Btn variant="secondary" onClick={onBack}>Volver a servicios</Btn>} />
      {sent ? (
        <Card className="p-8" style={{ maxWidth: 720 }}>
          <div className="flex items-start gap-4">
            <div className="flex items-center justify-center rounded-full flex-shrink-0" style={{ width: 44, height: 44, background: '#DCFCE7', color: '#16A34A', fontSize: 20 }}>✓</div>
            <div>
              <p style={{ fontSize: 18, fontWeight: 700, color: '#0F1923' }}>Consulta enviada a CNP</p>
              <p style={{ fontSize: 13, color: '#5E6E85', lineHeight: 1.6, marginTop: 5 }}>Validaremos el alcance y seleccionaremos al especialista más adecuado. Recibirá confirmación, enlace de pago y fecha estimada antes de iniciar.</p>
              <div className="mt-5 rounded-lg p-4" style={{ background: '#F8FAFC', border: '1px solid #E4E8F0' }}>
                <div className="flex justify-between"><span style={{ fontSize: 12.5, color: '#5E6E85' }}>Solicitud</span><span className="font-mono-cnp" style={{ fontSize: 12, color: '#0F1923' }}>{sent.code}</span></div>
                <div className="flex justify-between mt-2"><span style={{ fontSize: 12.5, color: '#5E6E85' }}>Estado</span><span style={{ fontSize: 12.5, fontWeight: 600, color: '#D97706' }}>Buscando especialista</span></div>
              </div>
            </div>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5" style={{ maxWidth: 1080 }}>
          <div className="lg:col-span-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
              {(Object.keys(TIERS) as Array<keyof typeof TIERS>).map(key => {
                const item = TIERS[key];
                return (
                  <button key={key} type="button" onClick={() => setSelected(key)} className="text-left rounded-xl p-5 bg-white card-shadow"
                    style={{ border: `2px solid ${selected === key ? '#1D4ED8' : 'transparent'}`, cursor: 'pointer' }}>
                    <div className="flex justify-between items-start gap-3">
                      <div><p style={{ fontSize: 15, fontWeight: 700, color: '#0F1923' }}>{item.label}</p><p style={{ fontSize: 12, color: '#5E6E85', marginTop: 4 }}>{item.duration}</p></div>
                      <p style={{ fontSize: 18, fontWeight: 800, color: '#0F2D6E', whiteSpace: 'nowrap' }}>{item.price}</p>
                    </div>
                  </button>
                );
              })}
            </div>
            <Card className="p-6">
              <form onSubmit={submit} className="flex flex-col gap-4">
                <SectionLabel>Cuéntenos su necesidad</SectionLabel>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label><span style={label}>Especialidad requerida</span>
                    <select required value={f.topic} onChange={e => setF({ ...f, topic: e.target.value })} style={field}>
                      <option value="">Seleccione</option>{SPECIALTIES.map(s => <option key={s}>{s}</option>)}
                    </select>
                  </label>
                  <label><span style={label}>Urgencia</span>
                    <select required value={f.urgency} onChange={e => setF({ ...f, urgency: e.target.value })} style={field}><option>Normal</option><option>Prioritaria</option></select>
                  </label>
                </div>
                <label><span style={label}>Pregunta principal</span>
                  <input required value={f.subject} onChange={e => setF({ ...f, subject: e.target.value })} placeholder="Escriba la pregunta que desea resolver" style={field} />
                </label>
                <label><span style={label}>Contexto breve</span>
                  <textarea required rows={5} value={f.body} onChange={e => setF({ ...f, body: e.target.value })} placeholder="Incluya hechos clave, fechas y el resultado que espera obtener…" style={{ ...field, resize: 'vertical' }} />
                </label>
                {error && <p role="alert" style={{ fontSize: 12.5, color: '#B91C1C' }}>{error}</p>}
                <div className="flex items-center justify-between pt-3" style={{ borderTop: '1px solid #EEF1F6' }}>
                  <span style={{ fontSize: 12, color: '#9BAAB8' }}>CNP confirmará el experto antes del pago.</span>
                  <Btn disabled={busy}>{busy ? 'Enviando…' : 'Enviar consulta'}</Btn>
                </div>
              </form>
            </Card>
          </div>
          <Card className="p-5 self-start">
            <SectionLabel>Cómo funciona</SectionLabel>
            <div className="mt-4 flex flex-col gap-4">
              {['Describa su consulta', 'CNP selecciona al experto', 'Confirme y realice el pago', 'Reciba la respuesta por CNP'].map((text, index) => (
                <div key={text} className="flex gap-3">
                  <div className="rounded-full flex items-center justify-center flex-shrink-0" style={{ width: 24, height: 24, background: '#EEF3FD', color: '#1D4ED8', fontSize: 11, fontWeight: 700 }}>{index + 1}</div>
                  <p style={{ fontSize: 12.5, color: '#5E6E85', paddingTop: 2 }}>{text}</p>
                </div>
              ))}
            </div>
            <p className="mt-5 pt-4" style={{ borderTop: '1px solid #EEF1F6', fontSize: 11.5, color: '#9BAAB8', lineHeight: 1.55 }}>No hay contacto directo cliente–perito. CNP coordina, revisa y entrega toda comunicación.</p>
          </Card>
        </div>
      )}
    </>
  );
}

export default function ServiciosView() {
  const [view, setView] = useState<'home' | 'contact' | 'consultation'>('home');
  const [mine, setMine] = useState<Req[]>([]);
  const load = useCallback(async () => {
    const json = await fetch('/api/panel/solicitudes').then(r => r.json()).catch(() => null);
    if (json?.success) setMine(json.data);
  }, []);
  useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load]);

  if (view === 'contact') return <ContactView onBack={() => setView('home')} onSent={() => void load()} />;
  if (view === 'consultation') return <ConsultationView onBack={() => setView('home')} onSent={() => void load()} />;

  return (
    <>
      <PageHeader title="Servicios CNP" subtitle="Orientación y consultas técnicas para su práctica jurídica" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5" style={{ maxWidth: 980 }}>
        <Card className="p-7 flex flex-col">
          <div className="rounded-xl flex items-center justify-center mb-5" style={{ width: 48, height: 48, background: '#EEF3FD', color: '#1D4ED8' }}>
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M3 5h16v10H8l-5 4V5z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><path d="M7 9h8M7 12h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </div>
          <p style={{ fontSize: 18, fontWeight: 700, color: '#0F1923' }}>Contactar a CNP</p>
          <p style={{ fontSize: 13, color: '#5E6E85', lineHeight: 1.65, marginTop: 7, flex: 1 }}>Solicite orientación sobre un servicio, alcance pericial, estado de una solicitud o cualquier necesidad de coordinación.</p>
          <div className="mt-6 pt-5" style={{ borderTop: '1px solid #EEF1F6' }}>
            <div className="flex items-center justify-between mb-4">
              <span style={{ fontSize: 12, color: '#9BAAB8' }}>Respuesta en máximo 1 día hábil</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#16A34A', background: '#DCFCE7', padding: '3px 8px', borderRadius: 10 }}>Sin costo</span>
            </div>
            <Btn onClick={() => setView('contact')} style={{ width: '100%' }}>Escribir a CNP</Btn>
          </div>
        </Card>

        <Card className="p-7 flex flex-col">
          <div className="rounded-xl flex items-center justify-center mb-5" style={{ width: 48, height: 48, background: '#EEF3FD', color: '#1D4ED8' }}>
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none"><circle cx="11" cy="8" r="4" stroke="currentColor" strokeWidth="1.5" /><path d="M4 19c.8-4 3.1-6 7-6s6.2 2 7 6M17 4v4M15 6h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </div>
          <p style={{ fontSize: 18, fontWeight: 700, color: '#0F1923' }}>Consulta con un experto</p>
          <p style={{ fontSize: 13, color: '#5E6E85', lineHeight: 1.65, marginTop: 7, flex: 1 }}>Resuelva una pregunta técnica puntual con un especialista seleccionado y coordinado por CNP.</p>
          <div className="mt-6 pt-5" style={{ borderTop: '1px solid #EEF1F6' }}>
            <div className="flex items-center justify-between mb-4">
              <span style={{ fontSize: 12, color: '#9BAAB8' }}>Respuesta desde 48 horas</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#0F2D6E', background: '#EEF3FD', padding: '3px 8px', borderRadius: 10 }}>Desde $180.000</span>
            </div>
            <Btn onClick={() => setView('consultation')} style={{ width: '100%' }}>Crear consulta</Btn>
          </div>
        </Card>
      </div>

      <Card className="mt-5 p-5" style={{ maxWidth: 980, background: '#F8FAFF', border: '1px solid #DBEAFE' }}>
        <div className="flex items-start gap-4">
          <div className="rounded-full flex items-center justify-center flex-shrink-0" style={{ width: 28, height: 28, background: '#DBEAFE', color: '#1D4ED8', fontSize: 12, fontWeight: 800 }}>i</div>
          <div>
            <p style={{ fontSize: 13, fontWeight: 700, color: '#0F1923' }}>CNP mantiene la trazabilidad de principio a fin</p>
            <p style={{ fontSize: 12.5, color: '#5E6E85', lineHeight: 1.55, marginTop: 3 }}>La selección del especialista, las preguntas adicionales y la entrega de la respuesta pasan siempre por CNP. No existe comunicación directa entre el abogado y el perito.</p>
          </div>
        </div>
      </Card>

      {mine.length > 0 && (
        <Card className="mt-5 p-6" style={{ maxWidth: 980 }}>
          <SectionLabel>Mis solicitudes</SectionLabel>
          <div className="flex flex-col mt-3">
            {mine.map(r => {
              const pill = STATUS_PILL[r.status];
              return (
                <div key={r.id} style={{ padding: '12px 0', borderBottom: '1px solid #F4F6FA' }}>
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-mono-cnp" style={{ fontSize: 11.5, color: '#9BAAB8' }}>{r.code}</span>
                    <span style={{ fontSize: 13.5, fontWeight: 600, color: '#0F1923' }}>{r.kind === 'consulta' ? `Consulta · ${r.topic}` : r.topic}</span>
                    <Pill bg={pill.bg} fg={pill.fg}>{r.kind === 'contacto' && r.status === 'nueva' ? 'Recibida' : pill.text}</Pill>
                    <span className="font-mono-cnp" style={{ fontSize: 11, color: '#9BAAB8', marginLeft: 'auto' }}>{fileDate(r.createdAt)}</span>
                  </div>
                  <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 4 }}>{r.subject ?? r.body}</p>
                  {r.response && (
                    <div className="rounded-lg mt-2" style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '10px 14px' }}>
                      <p style={{ fontSize: 11.5, fontWeight: 600, color: '#15803D' }}>Respuesta de CNP{r.respondedAt ? ` · ${fileDate(r.respondedAt)}` : ''}</p>
                      <p style={{ fontSize: 13, color: '#0F1923', marginTop: 3, whiteSpace: 'pre-wrap' }}>{r.response}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </>
  );
}
