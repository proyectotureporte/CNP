import { query, queryOne } from '@/lib/db';
import { getClientIdForUser } from '@/lib/auth/clientAccess';

// «Usuarios de empresa»: los usuarios de un mismo cliente (crm_user.client_id) ven todos los casos de la empresa.
// El primero en crearse es el administrador de la cuenta y quien invita a los demás; cada caso puede tener un usuario responsable.

export interface TeamUser { id: string; name: string; email: string; role: 'Administrador' | 'Usuario de empresa'; cases: number; status: 'Activo' | 'Invitación pendiente' | 'Acceso suspendido'; isMe: boolean }
export interface TeamCase { id: string; code: string | null; title: string; responsibleId: string | null }

export async function getTeam(userId: string): Promise<{ clientId: string; clientName: string; isAdmin: boolean; users: TeamUser[]; cases: TeamCase[] } | null> {
  const clientId = await getClientIdForUser(userId);
  if (!clientId) return null;
  const [client, rows, cases] = await Promise.all([
    queryOne<{ name: string; company: string | null }>(`SELECT name, company FROM crm_client WHERE id = $1`, [clientId]),
    query<{ id: string; name: string | null; email: string | null; active: boolean; pending: boolean; cases: number }>(
      `SELECT u.id, u.display_name AS name, u.email, u.active, u.must_change_password AS pending,
         (SELECT count(*)::int FROM cases c WHERE c.responsible_user_id = u.id) AS cases
       FROM crm_user u WHERE u.client_id = $1 AND u.role::text = 'cliente' ORDER BY u.created_at ASC, u.id ASC`, [clientId]),
    query<TeamCase>(`SELECT id, case_code AS code, title, responsible_user_id AS "responsibleId" FROM cases WHERE client_id = $1 AND status::text <> 'archivado' ORDER BY created_at DESC LIMIT 200`, [clientId]),
  ]);
  const users: TeamUser[] = rows.map((r, i) => ({
    id: r.id, name: r.name ?? r.email ?? 'Usuario', email: r.email ?? '', role: i === 0 ? 'Administrador' : 'Usuario de empresa', cases: r.cases,
    status: !r.active ? 'Acceso suspendido' : r.pending ? 'Invitación pendiente' : 'Activo', isMe: r.id === userId,
  }));
  return { clientId, clientName: client?.company || client?.name || 'Su empresa', isAdmin: users[0]?.id === userId, users, cases };
}
