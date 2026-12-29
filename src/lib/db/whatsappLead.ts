import { query, queryOne, buildInsert, buildUpdate, newId, pruneUndefined, nestedObj } from './pool';
import type { WhatsappLead, LeadStatus } from '@/lib/types';
import { enlaceFirmado } from '@/lib/archivos/almacen';

const convertedClientObj = nestedObj('cc', { _id: 'cc.id', name: 'cc.name', email: 'cc.email' });
const advisorObj = nestedObj('adv', { _id: 'adv.id', displayName: 'adv.display_name' });

const documentsAgg = `
  COALESCE((
    SELECT json_agg(json_build_object('fileName', d.file_name, 'mimeType', d.mime_type, 'fileUrl', d.file_url) ORDER BY d.sort_order)
    FROM whatsapp_lead_document d WHERE d.lead_id = l.id
  ), '[]'::json) AS "documents"
`;

const lastMessageObj = `
  (SELECT json_build_object('content', m.content, 'direction', m.direction, 'sender', m.sender, 'timestamp', m.ts)
   FROM whatsapp_message m WHERE m.lead_id = l.id ORDER BY m.ts DESC LIMIT 1) AS "lastMessage"
`;

const BASE = `
  l.id AS "_id", l.created_at AS "_createdAt", l.updated_at AS "_updatedAt",
  l.phone, l.name, l.city, l.motive, l.brand, l.status,
  l.ai_completed AS "aiCompleted", l.ai_summary AS "aiSummary", l.notes,
  l.last_message_at AS "lastMessageAt", l.unread_count AS "unreadCount",
  l.service, l.assigned_advisor_id AS "assignedAdvisorId", l.bot_paused AS "botPaused",
  l.tags, l.discard_reason AS "discardReason",
  (SELECT count(*)::int FROM whatsapp_lead_note n WHERE n.lead_id = l.id) AS "notesCount",
  ${advisorObj} AS "assignedAdvisor",
  ${convertedClientObj} AS "convertedClient"
`;

const JOINS = `
  FROM whatsapp_lead l
  LEFT JOIN crm_client cc ON cc.id = l.converted_client_id
  LEFT JOIN crm_user adv ON adv.id = l.assigned_advisor_id
`;

/** Etapas del diseño → estados de la BD. "Calificados" agrupa todo lo activo que aún no se cotiza. */
export type LeadStage = 'calificados' | 'en_cotizacion' | 'descartados';

const STAGE_STATUSES: Record<LeadStage, LeadStatus[]> = {
  calificados: ['nuevo', 'en_conversacion', 'completado', 'convertido'],
  en_cotizacion: ['en_cotizacion'],
  descartados: ['descartado'],
};

export function stageStatuses(stage: LeadStage): LeadStatus[] {
  return STAGE_STATUSES[stage];
}

/** Los adjuntos salen con enlace firmado: es el que abre el navegador. */
function conEnlaces<T extends WhatsappLead | null>(lead: T): T {
  if (!lead?.documents?.length) return lead;
  return { ...lead, documents: lead.documents.map((d) => (d.fileUrl ? { ...d, fileUrl: enlaceFirmado(d.fileUrl) } : d)) };
}

export async function listWhatsappLeads(brand = '', status = '', search = '', stage: LeadStage | '' = ''): Promise<WhatsappLead[]> {
  const statuses = stage ? STAGE_STATUSES[stage] : null;
  const leads = await query<WhatsappLead>(
    `SELECT ${BASE}, ${documentsAgg}, ${lastMessageObj}
     ${JOINS}
     WHERE ($1 = '' OR l.brand = $1::brand)
       AND ($2 = '' OR l.status = $2::lead_status)
       AND ($4::text[] IS NULL OR l.status::text = ANY($4::text[]))
       AND ($3 = '' OR l.name ILIKE '%' || $3 || '%' OR l.phone ILIKE '%' || $3 || '%'
            OR l.city ILIKE '%' || $3 || '%' OR l.service ILIKE '%' || $3 || '%' OR l.motive ILIKE '%' || $3 || '%')
     ORDER BY l.last_message_at DESC NULLS LAST`,
    [brand, status, search, statuses],
  );
  return leads.map(conEnlaces);
}

export async function getWhatsappLeadById(id: string): Promise<WhatsappLead | null> {
  return conEnlaces(await queryOne<WhatsappLead>(
    `SELECT ${BASE}, ${documentsAgg}
     ${JOINS}
     WHERE l.id = $1`,
    [id],
  ));
}

/** Lead activo (no descartado) más reciente para un teléfono (y línea, si se conoce). */
export async function getWhatsappLeadByPhone(phone: string, brand?: 'CNP' | 'Peritus'): Promise<{ _id: string; status: LeadStatus } | null> {
  return queryOne<{ _id: string; status: LeadStatus }>(
    `SELECT id AS "_id", status FROM whatsapp_lead
     WHERE phone = $1 AND status <> 'descartado' AND ($2::text IS NULL OR brand::text = $2)
     ORDER BY created_at DESC LIMIT 1`,
    [phone, brand ?? null],
  );
}

export interface LeadBrandCounts {
  chats: number;
  unread: number;
  calificados: number;
  en_cotizacion: number;
  descartados: number;
}

/** Conteos por marca para las tarjetas CNP / Peritus y las pestañas de etapa. */
export async function countWhatsappLeadsByBrand(): Promise<{ CNP: LeadBrandCounts; Peritus: LeadBrandCounts }> {
  const rows = await query<{ brand: 'CNP' | 'Peritus'; chats: number; unread: number; calificados: number; en_cotizacion: number; descartados: number }>(
    `SELECT brand::text AS brand,
       count(*)::int AS chats,
       coalesce(sum(unread_count), 0)::int AS unread,
       count(*) FILTER (WHERE status IN ('nuevo','en_conversacion','completado','convertido'))::int AS calificados,
       count(*) FILTER (WHERE status = 'en_cotizacion')::int AS en_cotizacion,
       count(*) FILTER (WHERE status = 'descartado')::int AS descartados
     FROM whatsapp_lead GROUP BY brand`,
  );
  const empty = (): LeadBrandCounts => ({ chats: 0, unread: 0, calificados: 0, en_cotizacion: 0, descartados: 0 });
  const out = { CNP: empty(), Peritus: empty() };
  for (const r of rows) out[r.brand] = { chats: r.chats, unread: r.unread, calificados: r.calificados, en_cotizacion: r.en_cotizacion, descartados: r.descartados };
  return out;
}

export interface WhatsappLeadInput {
  phone?: string | null;
  name?: string | null;
  city?: string | null;
  motive?: string | null;
  brand?: 'CNP' | 'Peritus';
  status?: LeadStatus;
  aiCompleted?: boolean;
  aiSummary?: string | null;
  notes?: string | null;
  convertedClientId?: string | null;
  lastMessageAt?: string | null;
  unreadCount?: number;
  service?: string | null;
  assignedAdvisorId?: string | null;
  botPaused?: boolean;
  tags?: string[];
  discardReason?: string | null;
}

function toColumns(input: Partial<WhatsappLeadInput>): Record<string, unknown> {
  return pruneUndefined({
    phone: input.phone,
    name: input.name,
    city: input.city,
    motive: input.motive,
    brand: input.brand,
    status: input.status,
    ai_completed: input.aiCompleted,
    ai_summary: input.aiSummary,
    notes: input.notes,
    converted_client_id: input.convertedClientId,
    last_message_at: input.lastMessageAt,
    unread_count: input.unreadCount,
    service: input.service,
    assigned_advisor_id: input.assignedAdvisorId,
    bot_paused: input.botPaused,
    tags: input.tags,
    discard_reason: input.discardReason,
  });
}

export async function createWhatsappLead(input: WhatsappLeadInput): Promise<string> {
  const id = newId();
  const { text, values } = buildInsert('whatsapp_lead', {
    id,
    phone: input.phone ?? '',
    name: input.name ?? '',
    city: input.city ?? '',
    motive: input.motive ?? '',
    brand: input.brand ?? 'Peritus',
    status: input.status ?? 'nuevo',
    ai_completed: input.aiCompleted ?? false,
    ai_summary: input.aiSummary ?? null,
    notes: input.notes ?? null,
    converted_client_id: input.convertedClientId ?? null,
    last_message_at: input.lastMessageAt ?? new Date().toISOString(),
    unread_count: input.unreadCount ?? 0,
    service: input.service ?? null,
  });
  await query(text, values);
  return id;
}

/** Devuelve el id del lead activo para `phone` (en esa línea), creándolo si no existe. */
export async function findOrCreateLeadByPhone(phone: string, brand?: 'CNP' | 'Peritus'): Promise<string> {
  const existing = await getWhatsappLeadByPhone(phone, brand);
  if (existing) return existing._id;
  return createWhatsappLead({ phone, brand });
}

export async function updateWhatsappLead(id: string, patch: Partial<WhatsappLeadInput>): Promise<WhatsappLead | null> {
  const upd = buildUpdate('whatsapp_lead', id, toColumns(patch));
  if (upd) await query(upd.text, upd.values);
  return getWhatsappLeadById(id);
}

/** Mensaje entrante: sube el contador y, si el lead era nuevo, pasa a "en conversación" (no pisa En cotización/Completado). */
export async function touchLeadIncomingMessage(id: string): Promise<void> {
  await query(
    `UPDATE whatsapp_lead SET last_message_at = now(), unread_count = unread_count + 1,
       status = CASE WHEN status = 'nuevo' THEN 'en_conversacion'::lead_status ELSE status END
     WHERE id = $1`,
    [id],
  );
}

export async function setLeadLastMessageNow(id: string): Promise<void> {
  await query('UPDATE whatsapp_lead SET last_message_at = now() WHERE id = $1', [id]);
}

export async function markLeadRead(id: string): Promise<void> {
  await query('UPDATE whatsapp_lead SET unread_count = 0 WHERE id = $1', [id]);
}

export interface WhatsappLeadDocInput {
  leadId: string;
  fileUrl?: string | null;
  fileAssetId?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  sortOrder?: number;
}

export async function addLeadDocument(input: WhatsappLeadDocInput): Promise<string> {
  const id = newId();
  const { text, values } = buildInsert('whatsapp_lead_document', {
    id,
    lead_id: input.leadId,
    file_url: input.fileUrl ?? null,
    file_asset_id: input.fileAssetId ?? null,
    file_name: input.fileName ?? null,
    mime_type: input.mimeType ?? null,
    file_size: input.fileSize ?? null,
    sort_order: input.sortOrder ?? 0,
  });
  await query(text, values);
  return id;
}
