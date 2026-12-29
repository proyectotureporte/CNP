'use client';

import { useEffect, useState } from 'react';
import { useDocumentosEnVivo } from '@/hooks/usePusher';
import { useAuth } from '@/hooks/useAuth';
import { Card, DocStatusBadge, EmptyState, PageHeader, TD, THead, TRow, fileDate, fileSize, type DocStatus } from './kit';

// Documentos: banco de información del abogado (tarjetas, búsqueda y filtros) y tabla de documentos del perito,
// ambos del prototipo «CRM CNP | PERITUS» (AbogadoDocumentosView / DocumentsView).

interface Doc {
  id: string; name: string; type: string; caseId: string; caseCode: string | null; caseTitle: string;
  date: string; size: number | null; status: DocStatus; downloadUrl: string | null; responsible: string | null;
}

const FILTERS = [
  { id: 'all', label: 'Todos' }, { id: 'approved', label: 'Aprobados' }, { id: 'received', label: 'Recibidos' },
  { id: 'pending', label: 'Pendientes' }, { id: 'final', label: 'Finales' },
];

function TypeIcon({ type }: { type: string }) {
  const [bg, fg] = type === 'PDF' ? ['#FEF3C7', '#D97706'] : type === 'XLSX' ? ['#DCFCE7', '#16A34A'] : ['#EDE9FE', '#6D28D9'];
  return (
    <div className="rounded-lg flex items-center justify-center flex-shrink-0" style={{ width: 38, height: 38, background: bg }}>
      <span style={{ fontSize: 10, fontWeight: 700, color: fg, letterSpacing: '0.05em' }}>{type}</span>
    </div>
  );
}

export default function DocumentosView() {
  const { user } = useAuth();
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    let alive = true;
    void fetch('/api/panel/documentos').then(r => r.json()).then(j => { if (alive) setDocs(j.success ? j.data : []); }).catch(() => { if (alive) setDocs([]); });
    return () => { alive = false; };
  }, []);
  useDocumentosEnVivo(() => {
    void fetch('/api/panel/documentos').then(r => r.json()).then(j => { if (j.success) setDocs(j.data); }).catch(() => {});
  });

  if (!user || docs === null) return <p style={{ color: '#9BAAB8' }}>Cargando…</p>;

  if (user.role === 'perito' || user.role === 'cliente') {
    const withOwner = user.role === 'cliente';
    return (
      <>
        <PageHeader title="Documentos" subtitle={`${docs.length} documento(s) disponibles`} />
        {docs.length === 0 ? (
          <EmptyState title="Sin documentos" subtitle="Los documentos compartidos por CNP aparecerán aquí." />
        ) : (
          <Card className="overflow-hidden">
            <table className="w-full">
              <THead cols={withOwner ? ['Documento', 'Caso', 'Usuario responsable', 'Tipo', 'Fecha', 'Estado', 'Tamaño', ''] : ['Documento', 'Caso', 'Tipo', 'Fecha', 'Estado', 'Tamaño', '']} />
              <tbody>
                {docs.map((d, i) => (
                  <TRow key={d.id} last={i === docs.length - 1}>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ color: '#9BAAB8' }}>
                          <path d="M8 1H3a1 1 0 00-1 1v10a1 1 0 001 1h8a1 1 0 001-1V5L8 1z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
                          <path d="M8 1v4h4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                        </svg>
                        <span style={{ fontSize: 13.5, fontWeight: 600, color: '#0F1923' }}>{d.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5"><div style={{ fontSize: 12, color: '#9BAAB8' }}>{d.caseCode ?? d.caseTitle}</div></td>
                    {withOwner && <TD>{d.responsible ?? 'Sin asignar'}</TD>}
                    <TD mono muted>{d.type}</TD>
                    <TD mono muted>{fileDate(d.date)}</TD>
                    <td className="px-5 py-3.5"><DocStatusBadge status={d.status} /></td>
                    <TD mono muted>{fileSize(d.size)}</TD>
                    <td className="px-5 py-3.5">{d.downloadUrl && <a href={d.downloadUrl} style={{ fontSize: 12.5, fontWeight: 600, color: '#1D4ED8' }}>Descargar</a>}</td>
                  </TRow>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </>
    );
  }

  const q = search.toLowerCase();
  const filtered = docs.filter(d =>
    (!search || d.name.toLowerCase().includes(q) || (d.caseCode ?? '').toLowerCase().includes(q) || d.caseTitle.toLowerCase().includes(q))
    && (filter === 'all' || d.status === filter));
  const stats = [
    { label: 'Total', val: docs.length, color: '#0F2D6E' },
    { label: 'Aprobados', val: docs.filter(d => d.status === 'approved' || d.status === 'final').length, color: '#16A34A' },
    { label: 'En revisión', val: docs.filter(d => d.status === 'review').length, color: '#6D28D9' },
    { label: 'Pendientes', val: docs.filter(d => d.status === 'pending').length, color: '#D97706' },
  ];

  return (
    <>
      <PageHeader title="Documentos" subtitle={`${docs.length} documentos en su banco de información`} />
      <div className="grid grid-cols-4 gap-4 mb-6">
        {stats.map(s => (
          <Card key={s.label} className="px-5 py-4">
            <div style={{ fontSize: 32, fontWeight: 800, color: s.color, lineHeight: 1 }}>{s.val}</div>
            <div style={{ fontSize: 12.5, color: '#9BAAB8', marginTop: 4 }}>{s.label}</div>
          </Card>
        ))}
      </div>

      <Card className="px-5 py-4 mb-5 flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 flex-1" style={{ minWidth: 200, border: '1.5px solid #E4E8F0', borderRadius: 9, padding: '7px 12px', background: '#F8FAFC' }}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ color: '#9BAAB8' }}>
            <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.3" />
            <path d="M10 10l2.5 2.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar documento o expediente…"
            style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', fontSize: 13, color: '#0F1923' }} />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {FILTERS.map(f => (
            <button key={f.id} onClick={() => setFilter(f.id)}
              style={{ fontSize: 12, fontWeight: 500, padding: '6px 12px', borderRadius: 8, cursor: 'pointer', background: filter === f.id ? '#0F2D6E' : 'white', color: filter === f.id ? 'white' : '#5E6E85', border: `1px solid ${filter === f.id ? '#0F2D6E' : '#E4E8F0'}` }}>
              {f.label}
            </button>
          ))}
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState title="Sin documentos" subtitle="No se encontraron documentos con ese criterio." />
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map(d => (
            <Card key={d.id} className="px-5 py-4 flex items-center gap-4">
              <TypeIcon type={d.type} />
              <div className="flex-1 min-w-0">
                <p style={{ fontSize: 14, fontWeight: 600, color: '#0F1923' }}>{d.name}</p>
                <div className="flex items-center gap-2 mt-0.5" style={{ fontSize: 12, color: '#9BAAB8' }}>
                  <span>{d.caseCode ?? '—'}</span>
                  <span style={{ color: '#E4E8F0' }}>·</span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.caseTitle}</span>
                </div>
              </div>
              <div className="flex items-center gap-4 flex-shrink-0">
                <span className="font-mono-cnp" style={{ fontSize: 11.5, color: '#9BAAB8' }}>{fileDate(d.date)}</span>
                <DocStatusBadge status={d.status} />
                <span className="font-mono-cnp" style={{ fontSize: 11, color: '#CBD5E1' }}>{fileSize(d.size)}</span>
                {d.downloadUrl && <a href={d.downloadUrl} style={{ fontSize: 12.5, fontWeight: 600, color: '#1D4ED8' }}>Descargar</a>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
