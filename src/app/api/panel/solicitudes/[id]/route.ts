import { NextRequest, NextResponse } from 'next/server';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { notifyUsers } from '@/lib/notify';
import { sendInternalAlertEmail } from '@/lib/email';
import { canManageRequests, getRequest, respond, type RequestStatus } from '@/lib/panel/solicitudes';

/** El equipo de CNP responde (o cambia el estado de) una solicitud; el solicitante recibe aviso en la plataforma y por correo. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = actorFromRequest(request);
    if (!actor) return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    if (!canManageRequests(actor.role, actor.allRoles)) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    const { id } = await params;
    const current = await getRequest(id);
    if (!current) return NextResponse.json({ success: false, error: 'Solicitud no encontrada' }, { status: 404 });

    const b = await request.json() as { status?: RequestStatus; response?: string };
    const response = typeof b.response === 'string' ? b.response.trim() : '';
    if (response.length > 5000) return NextResponse.json({ success: false, error: 'La respuesta supera 5000 caracteres' }, { status: 400 });
    const status: RequestStatus = response ? 'respondida' : b.status && ['nueva', 'en_gestion', 'respondida'].includes(b.status) ? b.status : current.status;
    await respond(id, { status, response: response || undefined, byName: actor.displayName });

    if (response && current.userId) {
      const link = ['cliente', 'abogado'].includes(current.userRole) ? '/panel/servicios' : '/panel';
      await notifyUsers({ userIds: [current.userId], title: `CNP respondió su solicitud ${current.code}`, message: response.slice(0, 180), linkUrl: link, priority: 'normal' });
      if (current.userEmail) {
        await sendInternalAlertEmail({ to: current.userEmail, subject: `Respuesta a su solicitud ${current.code} — CNP | Peritus`, message: response.slice(0, 1500), linkUrl: link }).catch(() => undefined);
      }
    }
    return NextResponse.json({ success: true, data: await getRequest(id) });
  } catch (error) {
    console.error('[panel/solicitudes] PATCH error:', error);
    return NextResponse.json({ success: false, error: 'Error respondiendo la solicitud' }, { status: 500 });
  }
}
