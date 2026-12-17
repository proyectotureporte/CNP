import { query } from '@/lib/db';
import { DISCIPLINE_LABELS, type CaseDiscipline } from '@/lib/types';
import { DEFAULT_TARIFFS } from '@/lib/investigation/calc';
import { recommendExperts, type ExpertMatch } from '@/lib/investigation/server';

// Oportunidades (perito) y Matching (equipo): casos con propuesta aceptada que aún no tienen perito.

const PENDING_CASE = `c.assigned_expert_id IS NULL AND c.assigned_financiero_id IS NULL
  AND c.commercial_status::text = 'ganado' AND c.status::text IN ('creado','gestionado')`;

export interface Opportunity {
  id: string; code: string | null; title: string; discipline: string | null; disciplineLabel: string | null;
  priority: string; city: string | null; court: string | null; businessDays: number; deadline: string | null; interested: boolean;
}

/** Casos sin perito que coinciden con las disciplinas del perito (nunca se expone el cliente ni la contraparte). */
export async function listOpportunities(userId: string): Promise<Opportunity[]> {
  const rows = await query<{
    id: string; code: string | null; title: string; discipline: string | null; priority: string;
    city: string | null; court: string | null; businessDays: number; deadline: string | null; interested: boolean;
  }>(
    `SELECT c.id, c.case_code AS code, c.title, c.discipline::text AS discipline, c.priority::text AS priority, c.city,
       c.court_name AS court, c.execution_business_days AS "businessDays", c.deadline_date AS deadline,
       EXISTS (SELECT 1 FROM case_expert_interest i WHERE i.case_id = c.id AND i.user_id = $1) AS interested
     FROM cases c JOIN expert e ON e.user_id = $1
     WHERE ${PENDING_CASE} AND e.validation_status::text = 'activado'
       AND (c.discipline IS NULL OR c.discipline::text = ANY(e.disciplines))
     ORDER BY c.created_at DESC LIMIT 100`,
    [userId],
  );
  return rows.map((r) => ({ ...r, disciplineLabel: r.discipline ? DISCIPLINE_LABELS[r.discipline as CaseDiscipline] ?? r.discipline : null }));
}

/** Registra (o retira) el interés del perito; solo sobre casos que realmente están ofertados. */
export async function setInterest(userId: string, caseId: string, interested: boolean): Promise<{ ok: boolean; caseCode: string | null; title: string | null; juridicoId: string | null }> {
  const found = await query<{ id: string; code: string | null; title: string; juridicoId: string | null }>(
    `SELECT c.id, c.case_code AS code, c.title, c.assigned_juridico_id AS "juridicoId"
     FROM cases c JOIN expert e ON e.user_id = $2
     WHERE c.id = $1 AND ${PENDING_CASE} AND e.validation_status::text = 'activado'
       AND (c.discipline IS NULL OR c.discipline::text = ANY(e.disciplines))`,
    [caseId, userId],
  );
  if (!found[0]) return { ok: false, caseCode: null, title: null, juridicoId: null };
  if (interested) {
    await query(`INSERT INTO case_expert_interest (case_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [caseId, userId]);
  } else {
    await query(`DELETE FROM case_expert_interest WHERE case_id = $1 AND user_id = $2`, [caseId, userId]);
  }
  return { ok: true, caseCode: found[0].code, title: found[0].title, juridicoId: found[0].juridicoId };
}

export interface MatchingCase {
  id: string; code: string | null; title: string; discipline: string | null; disciplineLabel: string | null;
  priority: string; businessDays: number;
  experts: Array<ExpertMatch & { interested: boolean; availability: string; experience: number | null; city: string | null; specialization: string | null }>;
}

/** Casos por asignar con los peritos más compatibles (disciplina, perfil, disponibilidad y calificación). */
export async function listMatching(): Promise<MatchingCase[]> {
  const cases = await query<{
    id: string; code: string | null; title: string; discipline: string | null; priority: string; businessDays: number; requiredType: string | null;
  }>(
    `SELECT c.id, c.case_code AS code, c.title, c.discipline::text AS discipline, c.priority::text AS priority,
       c.execution_business_days AS "businessDays", i.calc->>'expertType' AS "requiredType"
     FROM cases c LEFT JOIN case_investigation i ON i.case_id = c.id
     WHERE ${PENDING_CASE} ORDER BY c.created_at DESC LIMIT 12`,
  );
  const out: MatchingCase[] = [];
  for (const c of cases) {
    const type = c.requiredType && DEFAULT_TARIFFS.expertTypes.some((t) => t.id === c.requiredType) ? c.requiredType : 'senior';
    const label = DEFAULT_TARIFFS.expertTypes.find((t) => t.id === type)?.label ?? type;
    const [matches, interest] = await Promise.all([
      recommendExperts(c.discipline, type, label),
      query<{ userId: string }>(`SELECT user_id AS "userId" FROM case_expert_interest WHERE case_id = $1`, [c.id]),
    ]);
    const interestedIds = new Set(interest.map((i) => i.userId));
    const details = matches.length
      ? await query<{ userId: string; availability: string; experience: number | null; city: string | null; specialization: string | null }>(
        `SELECT e.user_id AS "userId", e.availability::text AS availability, e.experience_years AS experience, e.city, e.specialization
         FROM expert e WHERE e.user_id = ANY($1::text[])`, [matches.map((m) => m.userId)])
      : [];
    const byId = new Map(details.map((d) => [d.userId, d]));
    const experts = matches
      .filter((m) => byId.get(m.userId)?.availability !== 'no_disponible')
      .map((m) => ({
        ...m, interested: interestedIds.has(m.userId),
        availability: byId.get(m.userId)?.availability ?? 'disponible', experience: byId.get(m.userId)?.experience ?? null,
        city: byId.get(m.userId)?.city ?? null, specialization: byId.get(m.userId)?.specialization ?? null,
      }));
    // Los 3 mejores y, además, quien manifestó interés aunque quede fuera del podio.
    const shown = experts.filter((e, i) => i < 3 || e.interested);
    out.push({
      id: c.id, code: c.code, title: c.title, discipline: c.discipline,
      disciplineLabel: c.discipline ? DISCIPLINE_LABELS[c.discipline as CaseDiscipline] ?? c.discipline : null,
      priority: c.priority, businessDays: c.businessDays, experts: shown,
    });
  }
  return out;
}
