'use client';

import { useAuth } from '@/hooks/useAuth';
import PerfilView from '@/components/panel/PerfilView';

export default function PerfilPage() {
  const { user } = useAuth();
  if (!user) return <p style={{ fontSize: 13, color: '#9BAAB8' }}>Cargando…</p>;
  return <PerfilView role={user.role} />;
}
