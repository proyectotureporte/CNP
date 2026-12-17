import { NextRequest, NextResponse } from 'next/server';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { canAssignExpert } from '@/lib/auth/permissions';
import { listMatching } from '@/lib/panel/oportunidades';

const ROLES = ['junta', 'comercial_juridico', 'administrativo'];

/** Casos por asignar con los peritos más compatibles; asignar sigue siendo del Comercial Jurídico (/api/cases/:id/assign). */
export async function GET(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor) return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    if (!actor.allRoles && !ROLES.includes(actor.role)) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    return NextResponse.json({ success: true, data: await listMatching(), canAssign: canAssignExpert(actor.role, actor.allRoles) });
  } catch (error) {
    console.error('[panel/matching] GET error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo el matching' }, { status: 500 });
  }
}
