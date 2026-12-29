'use client';

import { useEffect, useState } from 'react';
import { useDocumentosEnVivo } from '@/hooks/usePusher';
import { useAuth } from '@/hooks/useAuth';
import { Card, EmptyState, PageHeader, Pill, fileDate } from './kit';

// Entregables (prototipo EntregasView, vista del cliente): lo que CNP libera — entregas aprobadas y el dictamen final.

interface Item { id: string; name: string; caseId: string; caseCode: string | null; caseTitle: string; date: string; responsible: string | null; downloadUrl: string }

export default function EntregablesView() {
  const { user } = useAuth();
  const [items, setItems] = useState<Item[] | null>(null);
  useEffect(() => {
    let alive = true;
    void fetch('/api/panel/entregables').then(r => r.json()).then(j => { if (alive) setItems(j.success ? j.data : []); }).catch(() => { if (alive) setItems([]); });
    return () => { alive = false; };
  }, []);
  useDocumentosEnVivo(() => {
    void fetch('/api/panel/entregables').then(r => r.json()).then(j => { if (j.success) setItems(j.data); }).catch(() => {});
  });
  if (!user || items === null) return <p style={{ color: '#9BAAB8' }}>Cargando…</p>;
  return (
    <>
      <PageHeader title="Entregables" subtitle={`${items.length} entregables en total`} />
      {items.length === 0 ? (
        <EmptyState title="Sin entregables" subtitle="Los entregables aparecerán aquí cuando el perito los genere." />
      ) : (
        <div className="flex flex-col gap-3">
          {items.map(d => (
            <Card key={`${d.id}-${d.caseId}`} className="px-6 py-4 flex items-center gap-4">
              <div className="rounded-lg flex items-center justify-center flex-shrink-0" style={{ width: 42, height: 42, background: '#F4F6FA' }}>
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={{ color: '#5E6E85' }}>
                  <path d="M10 1H5a1 1 0 00-1 1v14a1 1 0 001 1h9a1 1 0 001-1V6L10 1z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
                  <path d="M10 1v5h5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p style={{ fontSize: 14, fontWeight: 600, color: '#0F1923' }}>{d.name}</p>
                <p style={{ fontSize: 12.5, color: '#9BAAB8' }}>{d.caseCode ?? d.caseId} · {d.caseTitle}</p>
                {user.role === 'cliente' && d.responsible && <p style={{ fontSize: 11.5, color: '#1D4ED8', marginTop: 3 }}>Usuario responsable: {d.responsible}</p>}
              </div>
              <div className="font-mono-cnp" style={{ fontSize: 11.5, color: '#9BAAB8', flexShrink: 0 }}>{fileDate(d.date)}</div>
              <Pill bg="#DCFCE7" fg="#15803D">Disponible</Pill>
              <a href={d.downloadUrl} style={{ fontSize: 13, fontWeight: 600, color: '#1D4ED8', flexShrink: 0 }}>Descargar</a>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
