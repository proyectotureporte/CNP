import { NextRequest, NextResponse } from 'next/server';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { listOpportunities, setInterest } from '@/lib/panel/oportunidades';
import { notifyUsers } from '@/lib/notify';
import { crmUser } from '@/lib/db';

function perito(request: NextRequest) {
  const actor = actorFromRequest(request);
  return actor && actor.role === 'perito' ? actor : null;
}

/** Casos sin perito que coinciden con la especialidad del perito. */
export async function GET(request: NextRequest) {
  try {
    const actor = perito(request);
    if (!actor) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    return NextResponse.json({ success: true, data: await listOpportunities(actor.userId) });
  } catch (error) {
    console.error('[panel/oportunidades] GET error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo las oportunidades' }, { status: 500 });
  }
}

/** «Mostrar interés» (o retirarlo): avisa al Comercial Jurídico del caso o, si no hay, a Gerencia. */
export async function POST(request: NextRequest) {
  try {
    const actor = perito(request);
    if (!actor) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    const { caseId, interested } = await request.json() as { caseId?: string; interested?: boolean };
    if (!caseId) return NextResponse.json({ success: false, error: 'Falta el caso' }, { status: 400 });
    const result = await setInterest(actor.userId, caseId, interested !== false);
    if (!result.ok) return NextResponse.json({ success: false, error: 'Este caso ya no está disponible para su perfil' }, { status: 404 });
    if (interested !== false) {
      const managers = result.juridicoId ? [result.juridicoId] : (await crmUser.listUsersByRole('junta')).map((u) => u._id);
      await notifyUsers({
        userIds: managers, title: 'Un perito mostró interés en un caso',
        message: `${actor.displayName} quiere tomar el caso ${result.caseCode ?? ''} · ${result.title ?? ''}`.trim(),
        linkUrl: '/panel/matching', priority: 'normal',
      });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[panel/oportunidades] POST error:', error);
    return NextResponse.json({ success: false, error: 'Error registrando el interés' }, { status: 500 });
  }
}
