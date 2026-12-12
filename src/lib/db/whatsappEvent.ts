import { query, buildInsert, newId } from './pool';
import type { WhatsappLeadEvent, WhatsappLeadEventKind } from '@/lib/types';

const COLS = `id AS "_id", created_at AS "_createdAt", lead_id AS "leadId", kind,
  actor_id AS "actorId", actor_name AS "actorName", detail`;

export async function listLeadEvents(leadId: string): Promise<WhatsappLeadEvent[]> {
  return query<WhatsappLeadEvent>(
    `SELECT ${COLS} FROM whatsapp_lead_event WHERE lead_id = $1 ORDER BY created_at ASC`,
    [leadId],
  );
}

/** Registra un evento de la conversación. Nunca rompe la operación que lo invoca. */
export async function createLeadEvent(input: {
  leadId: string;
  kind: WhatsappLeadEventKind;
  actorId?: string | null;
  actorName?: string | null;
  detail?: string | null;
}): Promise<void> {
  try {
    const { text, values } = buildInsert('whatsapp_lead_event', {
      id: newId(),
      lead_id: input.leadId,
      kind: input.kind,
      actor_id: input.actorId ?? null,
      actor_name: input.actorName ?? null,
      detail: input.detail ?? null,
    });
    await query(text, values);
  } catch (err) {
    console.error('[whatsappEvent] no se pudo registrar el evento:', err);
  }
}
