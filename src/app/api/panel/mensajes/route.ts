import { NextRequest, NextResponse } from 'next/server';
import { actorFromRequest, canUseMessageAudience, requireCaseAccess } from '@/lib/auth/caseAccess';
import { canUseInbox, listConversations, markRead } from '@/lib/panel/mensajes';
import type { CaseMessageAudience } from '@/lib/types';

/** Bandeja de mensajes del panel: un hilo por caso y audiencia, con el último mensaje y los no leídos. */
export async function GET(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor) return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    if (!canUseInbox(actor)) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    return NextResponse.json({ success: true, data: await listConversations(actor) });
  } catch (error) {
    console.error('[panel/mensajes] GET error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo los mensajes' }, { status: 500 });
  }
}

/** Marca un hilo como leído por quien lo abre. */
export async function POST(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor) return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    const { caseId, audience } = await request.json() as { caseId?: string; audience?: string };
    if (!caseId || !['juridico_perito', 'juridico_cliente'].includes(audience ?? '')) {
      return NextResponse.json({ success: false, error: 'Hilo no válido' }, { status: 400 });
    }
    const access = await requireCaseAccess(request, caseId);
    if (access.response) return access.response;
    if (!canUseMessageAudience(access.actor, audience as CaseMessageAudience)) {
      return NextResponse.json({ success: false, error: 'Hilo no permitido' }, { status: 403 });
    }
    await markRead(access.actor.userId, caseId, audience as CaseMessageAudience);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[panel/mensajes] POST error:', error);
    return NextResponse.json({ success: false, error: 'Error marcando como leído' }, { status: 500 });
  }
}
