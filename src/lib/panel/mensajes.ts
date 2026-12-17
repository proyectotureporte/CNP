import { query } from '@/lib/db';
import { getClientIdForUser } from '@/lib/auth/clientAccess';
import type { RequestActor } from '@/lib/auth/caseAccess';
import type { CaseMessageAudience } from '@/lib/types';

// Bandeja de «Mensajes» del panel: reúne los hilos por caso que ya existen (case_message) sin crear otro canal.
//  · perito → hilo Comercial–Perito de sus casos
//  · cliente (abogado/empresa) → hilo Comercial–Cliente de sus casos
//  · comercial jurídico → ambos hilos de los casos que tiene asignados
//  · maestro → todos
// Cliente y perito nunca se comunican entre sí: cada uno solo ve su propio hilo con CNP.

export interface Conversation {
  caseId: string; caseCode: string | null; title: string; audience: CaseMessageAudience;
  /** Nombre que se muestra en la lista: «CNP | Peritus» para clientes y peritos; la contraparte para el equipo. */
  from: string;
  lastBody: string | null; lastAt: string | null; lastSender: string | null;
  unread: number;
  /** Quien escribe necesita un Comercial Jurídico asignado en el caso para poder enviar. */
  canSend: boolean;
}

export const CNP_NAME = 'CNP | Peritus';

export function canUseInbox(actor: RequestActor): boolean {
  return actor.allRoles || ['perito', 'cliente', 'comercial_juridico'].includes(actor.role);
}

export async function listConversations(actor: RequestActor): Promise<Conversation[]> {
  const values: unknown[] = [actor.userId];
  let scope = 'TRUE';
  if (!actor.allRoles) {
    if (actor.role === 'perito') {
      scope = `a.audience = 'juridico_perito' AND (c.assigned_expert_id = $1 OR c.assigned_financiero_id = $1
        OR EXISTS (SELECT 1 FROM case_associated_expert cae WHERE cae.case_id = c.id AND cae.user_id = $1))`;
    } else if (actor.role === 'cliente') {
      const clientId = await getClientIdForUser(actor.userId);
      if (!clientId) return [];
      values.push(clientId);
      scope = `a.audience = 'juridico_cliente' AND c.client_id = $2`;
    } else if (actor.role === 'comercial_juridico') {
      scope = 'c.assigned_juridico_id = $1';
    } else {
      return [];
    }
  }
  const staff = actor.allRoles || actor.role === 'comercial_juridico';
  const rows = await query<{
    caseId: string; caseCode: string | null; title: string; audience: CaseMessageAudience;
    juridicoId: string | null; expertName: string | null; clientName: string | null;
    lastBody: string | null; lastAt: string | null; lastSender: string | null; unread: number;
  }>(
    `SELECT c.id AS "caseId", c.case_code AS "caseCode", c.title, a.audience,
       c.assigned_juridico_id AS "juridicoId", ex.display_name AS "expertName", cl.name AS "clientName",
       lm.body AS "lastBody", lm.created_at AS "lastAt", lm.sender_name AS "lastSender",
       (SELECT count(*)::int FROM case_message m
         WHERE m.case_id = c.id AND m.audience = a.audience AND m.sender_id IS DISTINCT FROM $1
           AND m.created_at > COALESCE(r.read_at, '-infinity'::timestamptz)) AS unread
     FROM cases c
     CROSS JOIN (VALUES ('juridico_perito'::case_message_audience), ('juridico_cliente'::case_message_audience)) a(audience)
     LEFT JOIN crm_user ex ON ex.id = COALESCE(c.assigned_expert_id, c.assigned_financiero_id)
     LEFT JOIN crm_client cl ON cl.id = c.client_id
     LEFT JOIN case_message_read r ON r.user_id = $1 AND r.case_id = c.id AND r.audience = a.audience
     LEFT JOIN LATERAL (
       SELECT m.body, m.created_at, m.sender_name FROM case_message m
       WHERE m.case_id = c.id AND m.audience = a.audience ORDER BY m.created_at DESC LIMIT 1
     ) lm ON TRUE
     WHERE (${scope}) AND (lm.created_at IS NOT NULL OR c.assigned_juridico_id IS NOT NULL)
       AND (a.audience <> 'juridico_perito' OR COALESCE(c.assigned_expert_id, c.assigned_financiero_id) IS NOT NULL OR lm.created_at IS NOT NULL)
     ORDER BY lm.created_at DESC NULLS LAST, c.created_at DESC
     LIMIT 200`,
    values,
  );
  return rows.map((r) => ({
    caseId: r.caseId, caseCode: r.caseCode, title: r.title, audience: r.audience,
    from: staff ? (r.audience === 'juridico_perito' ? r.expertName ?? 'Perito' : r.clientName ?? 'Cliente') : CNP_NAME,
    lastBody: r.lastBody, lastAt: r.lastAt, lastSender: r.lastSender, unread: r.unread,
    canSend: Boolean(r.juridicoId),
  }));
}

export async function markRead(userId: string, caseId: string, audience: CaseMessageAudience): Promise<void> {
  if (userId === 'admin') return;
  await query(
    `INSERT INTO case_message_read (user_id, case_id, audience, read_at) VALUES ($1, $2, $3::case_message_audience, now())
     ON CONFLICT (user_id, case_id, audience) DO UPDATE SET read_at = now()`,
    [userId, caseId, audience],
  );
}
