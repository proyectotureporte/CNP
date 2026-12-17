import { NextRequest, NextResponse } from 'next/server';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { canUseDocuments, listDocuments } from '@/lib/panel/documentos';

/** Banco de documentos de los casos del perito, del cliente o del abogado. */
export async function GET(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor) return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    if (!canUseDocuments(actor)) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    return NextResponse.json({ success: true, data: await listDocuments(actor) });
  } catch (error) {
    console.error('[panel/documentos] GET error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo los documentos' }, { status: 500 });
  }
}
