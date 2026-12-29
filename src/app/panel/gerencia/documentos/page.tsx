'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useDocumentosEnVivo } from '@/hooks/usePusher';
import { PageHeader, PdfBadge, Pill, fileSize, labelStyle, primaryBtn, smallBtn } from '@/components/panel/kit';
import { longDate } from '@/components/panel/abogado';

// Cámara de Comercio y demás documentos fijos de CNP (prototipo: CamaraView), con carga real al servidor.

interface Old { id: string; fileName: string | null; fileSize?: number | string | null; createdAt: string; downloadUrl: string }
interface Doc { kind: string; label: string; downloadUrl: string | null; document: { fileName: string | null; period: string | null; createdAt: string } | null }

const SUBTITLE: Record<string, string> = {
  camara_comercio: 'Documento mensual que el abogado ve en su sección Pagos',
  rut: 'Registro Único Tributario que el abogado ve en su sección Pagos',
  cert_bancaria: 'Cuenta de CNP para los pagos, visible para el abogado en Pagos',
};

function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`bg-white rounded-xl card-shadow p-6 ${className}`}>{children}</div>;
}

export default function DocumentosCnpPage() {
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [history, setHistory] = useState<Old[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [replaced, setReplaced] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const target = useRef('');

  const load = useCallback(async () => {
    const res = await fetch('/api/company-documents');
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) { setError(json.error || 'No se pudieron cargar los documentos'); return; }
    setDocs(json.data); setHistory(json.history ?? []);
  }, []);
  useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load]);
  useDocumentosEnVivo(() => void load());

  async function upload(file: File) {
    setBusy(target.current); setError(''); setReplaced('');
    const form = new FormData(); form.append('kind', target.current); form.append('file', file);
    const res = await fetch('/api/company-documents', { method: 'POST', body: form });
    const json = await res.json().catch(() => ({}));
    const kind = target.current; setBusy('');
    if (!res.ok || !json.success) { setError(json.error || 'No se pudo cargar el documento'); return; }
    setReplaced(kind); await load();
  }

  const ordered = docs ? [...docs].sort((a, b) => (a.kind === 'camara_comercio' ? -1 : 0) - (b.kind === 'camara_comercio' ? -1 : 0)) : null;

  return (
    <>
      <PageHeader title="Cámara de Comercio" subtitle="Documentos de CNP que el abogado ve en su sección Pagos" />
      {error && <p role="alert" style={{ color: '#B91C1C', fontSize: 13, marginBottom: 12 }}>{error}</p>}
      <input ref={inputRef} type="file" accept=".pdf,.png,.jpg,.jpeg" className="sr-only" onChange={e => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} />
      {!docs && !error && <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>}
      <div className="flex flex-col gap-5" style={{ maxWidth: 720 }}>
        {ordered?.map(d => (
          <Panel key={d.kind}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span style={labelStyle}>{d.kind === 'camara_comercio' ? 'Documento vigente' : d.label}</span>
              {d.document ? <Pill bg="#DCFCE7" fg="#15803D">Visible para el abogado</Pill> : <Pill bg="#FEF3C7" fg="#B45309">Pendiente de cargar</Pill>}
            </div>
            <p style={{ fontSize: 12.5, color: '#5E6E85', marginTop: 6 }}>{d.kind === 'camara_comercio' ? 'Cámara de Comercio · ' : ''}{SUBTITLE[d.kind]}</p>
            {d.document && (
              <div className="flex items-center justify-between gap-4 flex-wrap mt-4 rounded-lg" style={{ border: '1px solid #E4E8F0', padding: '12px 16px' }}>
                <div className="flex items-center gap-3 min-w-0">
                  <PdfBadge />
                  <div className="min-w-0">
                    <p className="truncate" style={{ fontSize: 13.5, fontWeight: 600, color: '#0F1923' }}>{d.document.fileName}</p>
                    <p style={{ fontSize: 12, color: '#9BAAB8' }}>Subido el {longDate(d.document.createdAt)}</p>
                  </div>
                </div>
                {d.downloadUrl && <a href={d.downloadUrl} target="_blank" rel="noreferrer" style={{ ...smallBtn, textDecoration: 'none' }}>Abrir</a>}
              </div>
            )}
            <div className="flex items-center gap-3 flex-wrap mt-5">
              <button disabled={busy === d.kind} style={{ ...primaryBtn, opacity: busy === d.kind ? 0.6 : 1 }} onClick={() => { target.current = d.kind; inputRef.current?.click(); }}>
                {d.kind === 'camara_comercio' ? 'Cambiar documento del mes' : d.document ? 'Reemplazar documento' : 'Cargar documento'}
              </button>
              {d.kind === 'camara_comercio' && <span style={{ fontSize: 12.5, color: '#5E6E85' }}>Se cambia cada mes. El nuevo PDF reemplaza al vigente.</span>}
            </div>
            {replaced === d.kind && (
              <p className="mt-4 rounded-lg" style={{ fontSize: 12.5, color: '#15803D', background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '10px 14px' }}>
                Documento cargado. El abogado ya ve el nuevo documento en su sección Pagos.
              </p>
            )}
          </Panel>
        ))}
        <Panel>
          <span style={labelStyle}>Documentos anteriores</span>
          <div className="flex flex-col mt-3">
            {history.length === 0 && <p style={{ fontSize: 12.5, color: '#9BAAB8' }}>Aún no hay documentos reemplazados. Cuando cambie un documento, el anterior quedará aquí.</p>}
            {history.map(doc => (
              <div key={doc.id} className="flex items-center gap-3" style={{ padding: '10px 0', borderBottom: '1px solid #F4F6FA' }}>
                <PdfBadge />
                <div className="min-w-0 flex-1">
                  <p className="truncate" style={{ fontSize: 13, fontWeight: 600, color: '#0F1923' }}>{doc.fileName}</p>
                  <p style={{ fontSize: 11.5, color: '#9BAAB8' }}>{[fileSize(doc.fileSize), `Subido el ${longDate(doc.createdAt)}`].filter(Boolean).join(' · ')}</p>
                </div>
                <Pill bg="#F1F5F9" fg="#5E6E85">Reemplazado</Pill>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}
