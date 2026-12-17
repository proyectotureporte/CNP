import { NextRequest, NextResponse } from 'next/server';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { getProfile, saveProfile, type ProfilePatch } from '@/lib/panel/perfil';

/** Perfil de quien inicia sesión: la firma (cliente), el perito o la cuenta interna. */
export async function GET(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor) return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    const data = await getProfile(actor);
    if (!data) return NextResponse.json({ success: false, error: 'Perfil no encontrado' }, { status: 404 });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('[panel/perfil] GET error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo el perfil' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor) return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    if (actor.userId === 'admin') return NextResponse.json({ success: false, error: 'La cuenta maestra no se edita aquí' }, { status: 403 });
    const result = await saveProfile(actor, await request.json() as ProfilePatch);
    if (!result.ok) return NextResponse.json({ success: false, error: result.error }, { status: 400 });
    return NextResponse.json({ success: true, data: await getProfile(actor) });
  } catch (error) {
    console.error('[panel/perfil] PUT error:', error);
    return NextResponse.json({ success: false, error: 'Error guardando el perfil' }, { status: 500 });
  }
}
