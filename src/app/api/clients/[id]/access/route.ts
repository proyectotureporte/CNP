import { NextRequest, NextResponse } from 'next/server';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { canManageClients } from '@/lib/auth/permissions';
import { auditEntityChange } from '@/lib/audit';
import { getClientAccess, grantClientAccess } from '@/lib/panel/clienteAcceso';

/** Acceso del cliente al portal: lo gestiona quien capta al cliente (Comercial Jurídico) y el maestro. */
function allowed(request: NextRequest) {
  const actor = actorFromRequest(request);
  return actor && canManageClients(actor.role, actor.allRoles) ? actor : null;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!allowed(request)) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    const { id } = await params;
    const data = await getClientAccess(id);
    if (!data) return NextResponse.json({ success: false, error: 'Cliente no encontrado' }, { status: 404 });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('[client-access] GET error:', error);
    return NextResponse.json({ success: false, error: 'Error consultando el acceso' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!allowed(request)) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    const { id } = await params;
    const body = await request.json().catch(() => ({})) as { email?: string };
    const result = await grantClientAccess(id, String(body.email ?? ''));
    if (!result.ok) return NextResponse.json({ success: false, error: result.error }, { status: result.code });
    auditEntityChange({ request, action: 'update', entityType: 'client_access', entityId: id, after: { acceso: 'invitación enviada', correoEnviado: result.emailSent, cuentaCreada: result.created } });
    return NextResponse.json({ success: true, data: { status: result.status, emailSent: result.emailSent, created: result.created } });
  } catch (error) {
    console.error('[client-access] POST error:', error);
    return NextResponse.json({ success: false, error: 'Error otorgando el acceso' }, { status: 500 });
  }
}
