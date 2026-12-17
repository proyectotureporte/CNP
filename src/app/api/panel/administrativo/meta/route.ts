import { NextRequest, NextResponse } from 'next/server';
import { systemSetting } from '@/lib/db';
import { actorFromRequest } from '@/lib/auth/caseAccess';

/** La meta mensual de recaudo (por defecto $200.000.000) la edita el Administrativo. */
export async function PUT(request: NextRequest) {
  const actor = actorFromRequest(request);
  if (!actor || (!actor.allRoles && actor.role !== 'administrativo')) {
    return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
  }
  const body = await request.json().catch(() => ({})) as { value?: number };
  const value = Math.round(Number(body.value));
  if (!Number.isFinite(value) || value <= 0 || value > 1e13) {
    return NextResponse.json({ success: false, error: 'Indique una meta válida' }, { status: 400 });
  }
  await systemSetting.upsertSystemSetting({ key: 'meta_recaudo_mensual', value: String(value), dataType: 'number', description: 'Meta mensual de recaudo (COP)' });
  return NextResponse.json({ success: true, data: { value } });
}
