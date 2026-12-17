import { NextRequest, NextResponse } from 'next/server';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { getTariffs, saveTariffs } from '@/lib/investigation/server';

const READERS = ['comercial_juridico', 'junta', 'administrativo'];

export async function GET(request: NextRequest) {
  const actor = actorFromRequest(request);
  if (!actor || (!actor.allRoles && !READERS.includes(actor.role))) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
  return NextResponse.json({ success: true, data: { tariffs: await getTariffs(), canEdit: actor.allRoles || actor.role === 'junta' } });
}

/** Las tarifas de la calculadora las ajusta Gerencia (valores del prototipo, pendientes de confirmar). */
export async function PUT(request: NextRequest) {
  const actor = actorFromRequest(request);
  if (!actor || (!actor.allRoles && actor.role !== 'junta')) return NextResponse.json({ success: false, error: 'Solo Gerencia edita las tarifas' }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  return NextResponse.json({ success: true, data: { tariffs: await saveTariffs(body.tariffs) } });
}
