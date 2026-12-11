import { query, queryOne, buildInsert, newId } from './pool';
import type { WhatsappLeadNote } from '@/lib/types';

const COLS = `id AS "_id", created_at AS "_createdAt", lead_id AS "leadId",
  author_id AS "authorId", author_name AS "authorName", content`;

export async function listLeadNotes(leadId: string): Promise<WhatsappLeadNote[]> {
  return query<WhatsappLeadNote>(
    `SELECT ${COLS} FROM whatsapp_lead_note WHERE lead_id = $1 ORDER BY created_at DESC`,
    [leadId],
  );
}

export async function createLeadNote(input: {
  leadId: string;
  authorId?: string | null;
  authorName?: string | null;
  content: string;
}): Promise<WhatsappLeadNote | null> {
  const id = newId();
  const { text, values } = buildInsert('whatsapp_lead_note', {
    id,
    lead_id: input.leadId,
    author_id: input.authorId ?? null,
    author_name: input.authorName ?? null,
    content: input.content,
  });
  await query(text, values);
  return queryOne<WhatsappLeadNote>(`SELECT ${COLS} FROM whatsapp_lead_note WHERE id = $1`, [id]);
}
