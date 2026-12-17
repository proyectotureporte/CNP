import { query, queryOne } from '@/lib/db';
import { CONSULT_TIERS } from './constants';

// «Servicios CNP» (abogado y cliente): contactar a CNP y pedir una consulta con un experto.
// Cada solicitud llega al equipo de CNP (Gerencia, Administrativo, maestro) y se responde en la plataforma y por correo.

export type RequestKind = 'contacto' | 'consulta';
export type RequestStatus = 'nueva' | 'en_gestion' | 'respondida';

export interface CnpRequest {
  id: string; code: string; kind: RequestKind; userName: string; userRole: string; topic: string;
  tier: string | null; urgency: string | null; price: number | null; subject: string | null; body: string;
  status: RequestStatus; response: string | null; respondedByName: string | null; respondedAt: string | null; createdAt: string;
}

const SELECT = `id, code, kind, user_name AS "userName", user_role AS "userRole", topic, tier, urgency, price, subject, body,
  status, response, responded_by_name AS "respondedByName", responded_at AS "respondedAt", created_at AS "createdAt"`;

export const STAFF_ROLES = ['junta', 'administrativo', 'comercial_juridico', 'admin'];
export function canManageRequests(role: string, allRoles: boolean): boolean {
  return allRoles || ['junta', 'administrativo', 'comercial_juridico'].includes(role);
}

export async function createRequest(input: {
  kind: RequestKind; userId: string; userName: string; userRole: string; topic: string;
  tier?: keyof typeof CONSULT_TIERS | null; urgency?: string | null; subject?: string | null; body: string;
}): Promise<CnpRequest> {
  const seq = await queryOne<{ n: string }>(`SELECT nextval('cnp_request_seq')::text AS n`);
  const year = new Date().getFullYear();
  const code = `${input.kind === 'consulta' ? 'CON' : 'MSG'}-${year}-${String(seq?.n ?? '0').padStart(4, '0')}`;
  const tier = input.kind === 'consulta' ? input.tier ?? 'express' : null;
  const rows = await query<CnpRequest>(
    `INSERT INTO cnp_request (code, kind, user_id, user_name, user_role, topic, tier, urgency, price, subject, body)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING ${SELECT}`,
    [code, input.kind, input.userId === 'admin' ? null : input.userId, input.userName, input.userRole, input.topic,
      tier, input.urgency ?? null, tier ? CONSULT_TIERS[tier].price : null, input.subject ?? null, input.body],
  );
  return rows[0];
}

export async function listMine(userId: string): Promise<CnpRequest[]> {
  return query<CnpRequest>(`SELECT ${SELECT} FROM cnp_request WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`, [userId]);
}

export async function listAll(status = ''): Promise<CnpRequest[]> {
  return query<CnpRequest>(
    `SELECT ${SELECT} FROM cnp_request WHERE ($1 = '' OR status = $1) ORDER BY (status = 'respondida'), created_at DESC LIMIT 200`, [status]);
}

export async function getRequest(id: string): Promise<(CnpRequest & { userId: string | null; userEmail: string | null }) | null> {
  return queryOne(
    `SELECT r.id, r.code, r.kind, r.user_name AS "userName", r.user_role AS "userRole", r.topic, r.tier, r.urgency, r.price,
       r.subject, r.body, r.status, r.response, r.responded_by_name AS "respondedByName", r.responded_at AS "respondedAt",
       r.created_at AS "createdAt", r.user_id AS "userId", u.email AS "userEmail"
     FROM cnp_request r LEFT JOIN crm_user u ON u.id = r.user_id WHERE r.id = $1`,
    [id],
  );
}

export async function respond(id: string, input: { status: RequestStatus; response?: string; byName: string }): Promise<void> {
  await query(
    `UPDATE cnp_request SET status = $2, response = COALESCE($3, response),
       responded_by_name = CASE WHEN $3 IS NULL THEN responded_by_name ELSE $4 END,
       responded_at = CASE WHEN $3 IS NULL THEN responded_at ELSE now() END
     WHERE id = $1`,
    [id, input.status, input.response?.trim() || null, input.byName],
  );
}
