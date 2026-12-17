import { NextRequest, NextResponse } from 'next/server';
import { crmUser } from '@/lib/db';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { notifyUsers } from '@/lib/notify';
import { CONSULT_SPECIALTIES, CONSULT_TIERS, CONSULT_URGENCIES, CONTACT_REASONS } from '@/lib/panel/constants';
import { canManageRequests, createRequest, listAll, listMine } from '@/lib/panel/solicitudes';

const EXTERNAL = ['cliente', 'abogado'];

/** Cliente/abogado: sus solicitudes. Equipo CNP: todas (opcional ?status=). */
export async function GET(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor) return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    if (canManageRequests(actor.role, actor.allRoles)) {
      return NextResponse.json({ success: true, data: await listAll(request.nextUrl.searchParams.get('status') ?? ''), staff: true });
    }
    if (!EXTERNAL.includes(actor.role)) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    return NextResponse.json({ success: true, data: await listMine(actor.userId), staff: false });
  } catch (error) {
    console.error('[panel/solicitudes] GET error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo las solicitudes' }, { status: 500 });
  }
}

/** Nueva solicitud de contacto o de consulta con un experto (cliente y abogado). */
export async function POST(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor) return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    if (!EXTERNAL.includes(actor.role)) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    const b = await request.json() as Record<string, string>;
    const body = String(b.body ?? '').trim();
    const kind = b.kind === 'consulta' ? 'consulta' : 'contacto';
    if (body.length < 5 || body.length > 5000) return NextResponse.json({ success: false, error: 'Describa su solicitud (hasta 5000 caracteres)' }, { status: 400 });

    let created;
    if (kind === 'contacto') {
      if (!(CONTACT_REASONS as readonly string[]).includes(b.topic)) return NextResponse.json({ success: false, error: 'Seleccione un motivo' }, { status: 400 });
      created = await createRequest({ kind, userId: actor.userId, userName: actor.displayName, userRole: actor.role, topic: b.topic, body });
    } else {
      const subject = String(b.subject ?? '').trim();
      if (!(CONSULT_SPECIALTIES as readonly string[]).includes(b.topic) || !(CONSULT_URGENCIES as readonly string[]).includes(b.urgency) || !subject) {
        return NextResponse.json({ success: false, error: 'Complete la especialidad, la urgencia y la pregunta principal' }, { status: 400 });
      }
      const tier = b.tier in CONSULT_TIERS ? b.tier as keyof typeof CONSULT_TIERS : 'express';
      created = await createRequest({ kind, userId: actor.userId, userName: actor.displayName, userRole: actor.role, topic: b.topic, tier, urgency: b.urgency, subject, body });
    }

    const staff = await Promise.all(['junta', 'administrativo', 'comercial_juridico'].map((r) => crmUser.listUsersByRole(r as never)));
    const adminIds = await crmUser.listAdminUserIds();
    await notifyUsers({
      userIds: [...staff.flat().filter((u) => u.active).map((u) => u._id), ...adminIds],
      title: kind === 'consulta' ? 'Nueva consulta con un experto' : 'Nuevo mensaje de un cliente',
      message: `${created.code} · ${actor.displayName}: ${(created.subject || created.topic).slice(0, 140)}`,
      linkUrl: '/panel/solicitudes', priority: kind === 'consulta' && b.urgency === 'Prioritaria' ? 'alta' : 'normal',
    });
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    console.error('[panel/solicitudes] POST error:', error);
    return NextResponse.json({ success: false, error: 'Error enviando la solicitud' }, { status: 500 });
  }
}
