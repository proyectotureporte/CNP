'use client';

import { useEffect, useRef } from 'react';
import { realtimeClient } from '@/lib/realtime/client';

/**
 * Suscribe a uno o más eventos de tiempo real (canal 'crm').
 * Llama a `onEvent` cada vez que se dispara alguno de los eventos listados.
 *
 * (Reimplementado sobre WebSockets nativos; el nombre se mantiene para no
 * tocar los componentes que ya lo consumen.)
 */
export function usePusher(
  events: string | string[],
  onEvent: (eventName: string, data: Record<string, unknown>) => void
) {
  const callbackRef = useRef(onEvent);
  callbackRef.current = onEvent;

  const key = Array.isArray(events) ? events.join(',') : events;

  useEffect(() => {
    const eventList = Array.isArray(events) ? events : [events];
    const unsubscribe = realtimeClient.subscribe(eventList, (evt, data) => {
      callbackRef.current(evt, data);
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/**
 * Mantiene al día una pantalla con documentos: la vuelve a cargar cuando alguien (otra persona, Peritus o un proceso) sube,
 * reemplaza, edita o elimina uno. Con `caseId` solo atiende los cambios de ese caso.
 */
export function useDocumentosEnVivo(recargar: () => void, caseId?: string | null) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recargarRef = useRef(recargar);
  useEffect(() => { recargarRef.current = recargar; }, [recargar]);
  usePusher(['documentos'], (_evento, data) => {
    if (caseId && data.caseId && data.caseId !== caseId) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => recargarRef.current(), 250);
  });
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
}
