'use client';

import { useRouter } from 'next/navigation';
import { PaymentsView, useAbogado } from '@/components/panel/abogado';

export default function PagosAbogadoPage() {
  const state = useAbogado();
  const router = useRouter();
  if (!state.data && !state.error) return <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>;
  return <PaymentsView state={state} onGoNotifications={() => router.push('/panel/notificaciones')} />;
}
