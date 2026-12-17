import { query, queryOne, crmUser } from '@/lib/db';
import { hashPassword } from '@/lib/auth/passwords';
import { sendCredentialsEmail } from '@/lib/email';
import { tempPassword } from '@/lib/auth/tempPassword';

// Acceso de un cliente al portal (prototipo: ClientAccessBadge / ClientAccessPanel).
//   active  = tiene usuario activo que ya entró y cambió su contraseña temporal
//   pending = tiene usuario con invitación enviada, aún sin primer ingreso
//   none    = no tiene usuario activo

export type PortalAccess = 'active' | 'pending' | 'none';

const LINKED = `u.role::text = 'cliente' AND u.active = TRUE AND (u.client_id = c.id OR (u.client_id IS NULL AND c.email IS NOT NULL AND lower(u.email) = lower(c.email)))`;

export async function accessForClients(ids: string[]): Promise<Map<string, PortalAccess>> {
  const map = new Map<string, PortalAccess>();
  if (ids.length === 0) return map;
  const rows = await query<{ id: string; status: PortalAccess }>(
    `SELECT c.id, CASE WHEN count(u.id) = 0 THEN 'none' WHEN bool_or(NOT u.must_change_password) THEN 'active' ELSE 'pending' END AS status
     FROM crm_client c LEFT JOIN crm_user u ON ${LINKED}
     WHERE c.id = ANY($1::text[]) GROUP BY c.id`, [ids]);
  for (const r of rows) map.set(r.id, r.status);
  return map;
}

export async function getClientAccess(clientId: string): Promise<{ name: string; email: string; status: PortalAccess } | null> {
  const c = await queryOne<{ name: string; email: string | null }>(`SELECT name, email FROM crm_client WHERE id = $1`, [clientId]);
  if (!c) return null;
  return { name: c.name, email: c.email ?? '', status: (await accessForClients([clientId])).get(clientId) ?? 'none' };
}

export type GrantResult =
  | { ok: true; status: PortalAccess; emailSent: boolean; created: boolean }
  | { ok: false; error: string; code: number };

/** Crea el acceso (o emite uno nuevo), lo deja como «invitación pendiente» y envía las credenciales al correo. */
export async function grantClientAccess(clientId: string, rawEmail: string): Promise<GrantResult> {
  const email = rawEmail.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: 'El correo es obligatorio antes de otorgar acceso', code: 400 };
  const client = await queryOne<{ id: string; name: string; email: string | null; phone: string | null }>(`SELECT id, name, email, phone FROM crm_client WHERE id = $1`, [clientId]);
  if (!client) return { ok: false, error: 'Cliente no encontrado', code: 404 };

  // Usuario ya vinculado a la ficha (por client_id o por el correo de la ficha).
  const linked = await queryOne<{ id: string }>(
    `SELECT u.id FROM crm_user u JOIN crm_client c ON c.id = $1
     WHERE u.role::text = 'cliente' AND (u.client_id = c.id OR (u.client_id IS NULL AND c.email IS NOT NULL AND lower(u.email) = lower(c.email)))
     ORDER BY u.created_at ASC LIMIT 1`, [clientId]);
  const byEmail = await crmUser.getAnyUserByEmail(email);
  if (byEmail && byEmail.role !== 'cliente') return { ok: false, error: 'Ese correo pertenece a un usuario interno y no puede usarse como cliente', code: 409 };
  const other = byEmail && await queryOne<{ clientId: string | null }>(`SELECT client_id AS "clientId" FROM crm_user WHERE id = $1`, [byEmail._id]);
  if (other?.clientId && other.clientId !== clientId) return { ok: false, error: 'Ese correo ya tiene acceso como cliente de otra ficha', code: 409 };

  const password = tempPassword();
  const passwordHash = await hashPassword(password);
  let userId: string; let created = false;
  const target = byEmail?._id ?? linked?.id ?? null;
  if (target) {
    userId = target;
    await crmUser.updateUser(userId, { email, username: email, active: true, clientId });
    await crmUser.setUserPassword(userId, passwordHash, true);
  } else {
    const user = await crmUser.createUser({ username: email, email, displayName: client.name, phone: client.phone ?? '', passwordHash, role: 'cliente', active: true, mustChangePassword: true, clientId });
    if (!user) return { ok: false, error: 'No fue posible crear el acceso', code: 500 };
    userId = user._id; created = true;
  }
  if ((client.email ?? '').toLowerCase() !== email) await query(`UPDATE crm_client SET email = $2 WHERE id = $1`, [clientId, email]);

  let emailSent = false;
  try { emailSent = Boolean(await sendCredentialsEmail({ to: email, clientName: client.name, username: email, password })); }
  catch (e) { console.error('[cliente-acceso] correo:', e); }
  return { ok: true, status: 'pending', emailSent, created };
}
