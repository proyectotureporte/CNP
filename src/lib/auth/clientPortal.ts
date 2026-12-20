import { queryOne } from '@/lib/db';
import { getClientIdForUser } from '@/lib/auth/clientAccess';

/** Los clientes persona natural y empresa ingresan por /portal-cliente; el resto de perfiles por /login. */
export const CLIENT_PORTAL_PATH = '/portal-cliente';
const CLIENT_PORTAL_TYPES = new Set(['persona_natural', 'empresa']);

export function isClientPortalType(clientType: string | null | undefined): boolean {
  return Boolean(clientType && CLIENT_PORTAL_TYPES.has(clientType));
}

/** ¿El usuario (rol cliente) pertenece a una ficha persona natural o empresa? */
export async function isClientPortalUser(userId: string, role: string): Promise<boolean> {
  if (role !== 'cliente') return false;
  const clientId = await getClientIdForUser(userId);
  if (!clientId) return false;
  const row = await queryOne<{ type: string | null }>('SELECT client_type::text AS type FROM crm_client WHERE id = $1', [clientId]);
  return isClientPortalType(row?.type);
}

/** Ruta de acceso que corresponde a un correo: /portal-cliente para clientes natural/empresa, /login para los demás. */
export async function loginPathForEmail(email: string): Promise<string> {
  try {
    const user = await queryOne<{ id: string; role: string }>(
      `SELECT id, role::text AS role FROM crm_user WHERE lower(email) = lower($1) ORDER BY created_at ASC LIMIT 1`,
      [email],
    );
    if (user && await isClientPortalUser(user.id, user.role)) return CLIENT_PORTAL_PATH;
  } catch (error) {
    console.error('[portal-cliente] ruta de acceso:', error);
  }
  return '/login';
}
