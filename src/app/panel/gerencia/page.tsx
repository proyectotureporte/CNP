'use client';

import { Suspense } from 'react';
import CaseBoard from '@/components/panel/CaseBoard';

export default function Page() {
  return <Suspense fallback={null}><CaseBoard mode="gerencia" /></Suspense>;
}
