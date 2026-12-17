'use client';

import { useRouter } from 'next/navigation';
import { useNotifications } from '@/hooks/useNotifications';
import { useAuth } from '@/hooks/useAuth';
import { DictamenDelivery, ProposalNotification, useAbogado } from '@/components/panel/abogado';
import { Btn, Card, PageHeader } from '@/components/panel/kit';

// Notificaciones (prototipo «CRM CNP | PERITUS»): tarjetas con punto de color, etiqueta de tipo y fecha en mono.

const typeColor: Record<string, string> = { warning: '#D97706', action: '#1D4ED8', success: '#16A34A', info: '#6D28D9' };
const typeBg: Record<string, string> = { warning: '#FEF3C7', action: '#EEF3FD', success: '#DCFCE7', info: '#EDE9FE' };
const typeLabel: Record<string, string> = { warning: 'Alerta', action: 'Acción requerida', success: 'Completado', info: 'Información' };
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const when = (v?: string) => { if (!v) return ''; const d = new Date(v); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };

export default function NotificacionesPage() {
  const { notifications, loading, unreadCount, markAsRead, markAllRead } = useNotifications();
  const router = useRouter();
  const { user } = useAuth();
  const isClient = user?.role === 'cliente' || user?.role === 'abogado';
  const abogado = useAbogado();
  const live = isClient ? (abogado.data?.cases ?? []) : [];
  const toReview = live.filter(c => c.quote?.status === 'enviada');
  const delivered = live.filter(c => c.dictamen);
  const liveCard = (key: string, kind: 'action' | 'success', title: string, body: string, extra: React.ReactNode) => (
    <Card key={key} className="p-5">
      <div className="flex items-start gap-3">
        <div className="rounded-lg flex items-center justify-center flex-shrink-0" style={{ width: 36, height: 36, background: typeBg[kind] }}>
          <div className="w-2 h-2 rounded-full" style={{ background: typeColor[kind] }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-3 mb-1">
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: '#1D4ED8' }} />
              <span style={{ fontSize: 13.5, fontWeight: 700, color: '#0F1923' }}>{title}</span>
            </div>
            <span className="font-mono-cnp flex-shrink-0" style={{ fontSize: 11, color: '#9BAAB8' }}>Hoy</span>
          </div>
          <p style={{ fontSize: 13, color: '#5E6E85', lineHeight: 1.55 }}>{body}</p>
          {extra}
          <div className="mt-2"><span style={{ fontSize: 11, color: typeColor[kind], background: typeBg[kind], padding: '2px 8px', borderRadius: 6, fontWeight: 600 }}>{typeLabel[kind]}</span></div>
        </div>
      </div>
    </Card>
  );
  return (
    <>
      <PageHeader title="Notificaciones" subtitle={`${unreadCount} sin leer`}
        action={<Btn variant="secondary" onClick={markAllRead}>Marcar todo leído</Btn>} />
      {(toReview.length > 0 || delivered.length > 0) && (
        <div className="flex flex-col gap-3 mb-3" style={{ maxWidth: 640 }}>
          {toReview.map(c => liveCard(`p-${c.id}`, 'action', 'Su propuesta comercial está lista',
            `${c.code}: Revise la propuesta comercial, apruébela o sugiera cambios.`,
            <ProposalNotification c={c} canAct={Boolean(abogado.data?.canAct)} busy={abogado.busy} error={abogado.error}
              onApprove={() => abogado.approve(c)} onSuggest={(m) => abogado.suggest(c, m)} onGoPayments={() => router.push('/panel/abogado/pagos')} />))}
          {delivered.map(c => liveCard(`d-${c.id}`, 'success', 'Su dictamen final está listo',
            `${c.code}: gerencia aprobó el dictamen final de «${c.title}». Ya puede descargarlo y consultar los anexos.`, <DictamenDelivery c={c} />))}
        </div>
      )}
      {loading ? <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p> : notifications.length === 0 && toReview.length === 0 && delivered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24">
          <p style={{ fontSize: 16, fontWeight: 600, color: '#1A2436', marginBottom: 6 }}>No tiene notificaciones</p>
          <p style={{ fontSize: 13.5, color: '#9BAAB8', textAlign: 'center', maxWidth: 340 }}>Aquí aparecerán los avisos sobre sus casos.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3" style={{ maxWidth: 640 }}>
          {notifications.map((n) => {
            const kind = n.linkUrl && n.type === 'info' ? 'action' : n.type === 'error' ? 'warning' : n.type;
            const read = n.isRead;
            return (
              <Card key={n._id} className="p-5 cursor-pointer" style={{ opacity: read ? 0.72 : 1 }}
                onClick={async () => { if (!read) await markAsRead(n._id); }}>
                <div className="flex items-start gap-3">
                  <div className="rounded-lg flex items-center justify-center flex-shrink-0" style={{ width: 36, height: 36, background: typeBg[kind] ?? typeBg.info }}>
                    <div className="w-2 h-2 rounded-full" style={{ background: typeColor[kind] ?? typeColor.info }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <div className="flex items-center gap-2">
                        {!read && <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: '#1D4ED8' }} />}
                        <span style={{ fontSize: 13.5, fontWeight: read ? 500 : 700, color: '#0F1923' }}>{n.title}</span>
                      </div>
                      <span className="font-mono-cnp flex-shrink-0" style={{ fontSize: 11, color: '#9BAAB8' }}>{when(n._createdAt)}</span>
                    </div>
                    {n.message && <p style={{ fontSize: 13, color: '#5E6E85', lineHeight: 1.55 }}>{n.message}</p>}
                    <div className="mt-2 flex items-center gap-3 flex-wrap">
                      <span style={{ fontSize: 11, color: typeColor[kind] ?? typeColor.info, background: typeBg[kind] ?? typeBg.info, padding: '2px 8px', borderRadius: 6, fontWeight: 600 }}>{typeLabel[kind] ?? typeLabel.info}</span>
                      {n.linkUrl && (
                        <button onClick={async (e) => { e.stopPropagation(); if (!read) await markAsRead(n._id); router.push(n.linkUrl!); }}
                          style={{ fontSize: 12, fontWeight: 600, color: '#1D4ED8', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>Abrir →</button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
