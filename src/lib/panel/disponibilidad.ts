import { query, queryOne } from '@/lib/db';
import { validSlots } from './constants';

// Disponibilidad del perito (prototipo «Mi Disponibilidad»): estado, tope de encargos y horario semanal.
// El estado reutiliza expert.availability, que ya alimenta la sugerencia y la asignación de peritos.

export type PanelAvailability = 'available' | 'busy' | 'unavailable';
const TO_DB: Record<PanelAvailability, string> = { available: 'disponible', busy: 'ocupado', unavailable: 'no_disponible' };
const FROM_DB: Record<string, PanelAvailability> = { disponible: 'available', ocupado: 'busy', no_disponible: 'unavailable' };

export interface Availability { status: PanelAvailability; maxActive: number; active: number; blocked: string[] }

export async function getAvailability(userId: string): Promise<Availability | null> {
  const row = await queryOne<{ availability: string; maxActive: number; blocked: unknown; active: number }>(
    `SELECT e.availability::text AS availability, e.max_active_cases AS "maxActive", e.blocked_slots AS blocked,
       (SELECT count(*)::int FROM cases c WHERE c.dictamen_approved_at IS NULL AND c.status::text NOT IN ('cancelado','archivado')
          AND (c.assigned_expert_id = e.user_id OR c.assigned_financiero_id = e.user_id
            OR EXISTS (SELECT 1 FROM case_associated_expert a WHERE a.case_id = c.id AND a.user_id = e.user_id))) AS active
     FROM expert e WHERE e.user_id = $1`,
    [userId],
  );
  if (!row) return null;
  return { status: FROM_DB[row.availability] ?? 'available', maxActive: row.maxActive, active: row.active, blocked: validSlots(row.blocked) };
}

export async function saveAvailability(userId: string, patch: { status?: PanelAvailability; maxActive?: number; blocked?: unknown }): Promise<Availability | null> {
  const sets: string[] = []; const values: unknown[] = [userId];
  if (patch.status && TO_DB[patch.status]) { values.push(TO_DB[patch.status]); sets.push(`availability = $${values.length}::expert_availability`); }
  if (typeof patch.maxActive === 'number' && patch.maxActive >= 1 && patch.maxActive <= 20) { values.push(Math.round(patch.maxActive)); sets.push(`max_active_cases = $${values.length}`); }
  if (patch.blocked !== undefined) { values.push(JSON.stringify(validSlots(patch.blocked))); sets.push(`blocked_slots = $${values.length}::jsonb`); }
  if (sets.length) await query(`UPDATE expert SET ${sets.join(', ')}, updated_at = now() WHERE user_id = $1`, values);
  return getAvailability(userId);
}
