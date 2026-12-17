'use client';

import AppLayout from '@/components/layout/AppLayout';
import InterAppScope from '@/components/layout/InterAppScope';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const content = <AppLayout variant="admin">{children}</AppLayout>;

  return <InterAppScope>{content}</InterAppScope>;
}
