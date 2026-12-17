import { NextRequest, NextResponse } from 'next/server';
import { crmUser, query } from '@/lib/db';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { hashPassword } from '@/lib/auth/passwords';
import { sendCredentialsEmail } from '@/lib/email';
import { getTeam } from '@/lib/panel/empresa';
import { tempPassword } from '@/lib/auth/tempPassword';
import { auditEntityChange } from '@/lib/audit';

function client(request: NextRequest) {
  const actor = actorFromRequest(request);
  return actor && actor.role === 'cliente' && !actor.allRoles ? actor : null;
}
const denied = () => NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });

export async function GET(request: NextRequest) {
  try {
    const actor = client(request); if (!actor) return denied();
    const team = await getTeam(actor.userId);
    if (!team) return NextResponse.json({ success: false, error: 'Su cuenta no está vinculada a una empresa' }, { status: 409 });
    return NextResponse.json({ success: true, data: team });
  } catch (error) {
    console.error('[panel/empresa] GET error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo los usuarios' }, { status: 500 });
  }
}

/** El administrador de la cuenta crea un usuario de la empresa y le envía sus credenciales. */
export async function POST(request: NextRequest) {
  try {
    const actor = client(request); if (!actor) return denied();
    const team = await getTeam(actor.userId);
    if (!team?.isAdmin) return NextResponse.json({ success: false, error: 'Solo el administrador de la cuenta crea usuarios' }, { status: 403 });
    const { name, email } = await request.json() as { name?: string; email?: string };
    const displayName = String(name ?? '').trim(); const mail = String(email ?? '').trim().toLowerCase();
    if (displayName.length < 2 || !/^\S+@\S+\.\S+$/.test(mail)) return NextResponse.json({ success: false, error: 'Indique un nombre y un correo válidos' }, { status: 400 });
    if (await crmUser.getAnyUserByEmail(mail)) return NextResponse.json({ success: false, error: 'Ese correo ya tiene una cuenta' }, { status: 409 });
    const password = tempPassword();
    const user = await crmUser.createUser({ username: mail, email: mail, displayName, passwordHash: await hashPassword(password), role: 'cliente', active: true, mustChangePassword: true, clientId: team.clientId });
    if (!user) throw new Error('No fue posible crear la cuenta');
    const emailSent = await sendCredentialsEmail({ to: mail, clientName: displayName, username: mail, password }).then(Boolean).catch(() => false);
    auditEntityChange({ request, action: 'create', entityType: 'company_user', entityId: user._id, after: { correo: mail, empresa: team.clientName, correoEnviado: emailSent } });
    return NextResponse.json({ success: true, emailSent, data: await getTeam(actor.userId) }, { status: 201 });
  } catch (error) {
    console.error('[panel/empresa] POST error:', error);
    return NextResponse.json({ success: false, error: 'Error creando el usuario' }, { status: 500 });
  }
}

/** Reenviar invitación, suspender o reactivar el acceso, o definir el responsable de un caso. */
export async function PATCH(request: NextRequest) {
  try {
    const actor = client(request); if (!actor) return denied();
    const team = await getTeam(actor.userId);
    if (!team?.isAdmin) return NextResponse.json({ success: false, error: 'Solo el administrador de la cuenta gestiona los accesos' }, { status: 403 });
    const b = await request.json() as { action?: string; userId?: string; caseId?: string };
    if (b.action === 'responsible') {
      if (!b.caseId || !team.cases.some((c) => c.id === b.caseId)) return NextResponse.json({ success: false, error: 'Caso no encontrado' }, { status: 404 });
      if (b.userId && !team.users.some((u) => u.id === b.userId && u.status !== 'Acceso suspendido')) return NextResponse.json({ success: false, error: 'Usuario no válido' }, { status: 400 });
      await query(`UPDATE cases SET responsible_user_id = $2 WHERE id = $1`, [b.caseId, b.userId || null]);
      return NextResponse.json({ success: true, data: await getTeam(actor.userId) });
    }
    const target = team.users.find((u) => u.id === b.userId);
    if (!target || target.isMe) return NextResponse.json({ success: false, error: 'Usuario no válido' }, { status: 400 });
    let emailSent: boolean | undefined;
    if (b.action === 'resend') {
      if (target.status === 'Acceso suspendido') return NextResponse.json({ success: false, error: 'Restablezca primero el acceso de este usuario' }, { status: 409 });
      const password = tempPassword();
      await crmUser.setUserPassword(target.id, await hashPassword(password), true);
      emailSent = await sendCredentialsEmail({ to: target.email, clientName: target.name, username: target.email, password }).then(Boolean).catch(() => false);
      auditEntityChange({ request, action: 'update', entityType: 'company_user', entityId: target.id, after: { acceso: 'nuevo acceso enviado', correoEnviado: emailSent } });
    } else if (b.action === 'suspend' || b.action === 'restore') {
      await crmUser.updateUser(target.id, { active: b.action === 'restore' });
      if (b.action === 'suspend') await query(`UPDATE cases SET responsible_user_id = NULL WHERE responsible_user_id = $1`, [target.id]);
      auditEntityChange({ request, action: 'update', entityType: 'company_user', entityId: target.id, after: { acceso: b.action === 'suspend' ? 'suspendido' : 'restablecido' } });
    } else return NextResponse.json({ success: false, error: 'Acción no válida' }, { status: 400 });
    return NextResponse.json({ success: true, emailSent, data: await getTeam(actor.userId) });
  } catch (error) {
    console.error('[panel/empresa] PATCH error:', error);
    return NextResponse.json({ success: false, error: 'Error actualizando el usuario' }, { status: 500 });
  }
}
