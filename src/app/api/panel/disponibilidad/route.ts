import { NextRequest, NextResponse } from 'next/server';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { getAvailability, saveAvailability, type PanelAvailability } from '@/lib/panel/disponibilidad';

/** Disponibilidad del perito que inicia sesión (estado, tope de encargos y horario semanal). */
function perito(request: NextRequest) {
  const actor = actorFromRequest(request);
  return actor && actor.role === 'perito' ? actor : null;
}

export async function GET(request: NextRequest) {
  try {
    const actor = perito(request);
    if (!actor) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    const data = await getAvailability(actor.userId);
    if (!data) return NextResponse.json({ success: false, error: 'Perfil de perito no configurado' }, { status: 409 });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('[panel/disponibilidad] GET error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo la disponibilidad' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const actor = perito(request);
    if (!actor) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    const body = await request.json() as { status?: PanelAvailability; maxActive?: number; blocked?: unknown };
    if (body.status && !['available', 'busy', 'unavailable'].includes(body.status)) {
      return NextResponse.json({ success: false, error: 'Estado no válido' }, { status: 400 });
    }
    const data = await saveAvailability(actor.userId, body);
    if (!data) return NextResponse.json({ success: false, error: 'Perfil de perito no configurado' }, { status: 409 });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('[panel/disponibilidad] PUT error:', error);
    return NextResponse.json({ success: false, error: 'Error guardando la disponibilidad' }, { status: 500 });
  }
}
