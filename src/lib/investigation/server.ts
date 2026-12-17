import { query, systemSetting } from '@/lib/db';
import { DEFAULT_TARIFFS, expertTypeOfYears, normalizeParty, sanitizeTariffs, type Tariffs } from './calc';

const TARIFF_KEY = 'calc_tarifas';

export async function getTariffs(): Promise<Tariffs> {
  const row = await systemSetting.getSystemSetting(TARIFF_KEY);
  if (!row?.value) return DEFAULT_TARIFFS;
  try { return sanitizeTariffs(JSON.parse(row.value)); } catch { return DEFAULT_TARIFFS; }
}

export async function saveTariffs(raw: unknown): Promise<Tariffs> {
  const clean = sanitizeTariffs(raw);
  await systemSetting.upsertSystemSetting({ key: TARIFF_KEY, value: JSON.stringify(clean), dataType: 'json', description: 'Tarifas de la calculadora del Panel de investigación' });
  return clean;
}

export interface Conflict { party: string; caseId: string | null; caseCode: string | null; role: 'Cliente' | 'Contraparte'; year: number | null }

/**
 * Alerta de conflicto de intereses: cruza la contraparte (por NIT exacto o nombre normalizado) con los
 * clientes de CNP/PERITUS y con las contrapartes de casos anteriores. Solo ve los casos que tienen
 * contraparte registrada (campo nuevo), por lo que cubre los casos creados desde este rediseño.
 */
export async function findConflicts(counterparty: string, taxId: string | null, currentCaseId: string | null): Promise<Conflict[]> {
  const target = normalizeParty(counterparty);
  const nit = (taxId ?? '').replace(/\D/g, '');
  if (target.length < 3 && nit.length < 5) return [];
  const matches = (name: string | null) => {
    const known = normalizeParty(name ?? '');
    return known.length >= 3 && target.length >= 3 && (known === target || known.includes(target) || target.includes(known));
  };

  const [clients, previous] = await Promise.all([
    query<{ name: string; company: string | null; nit: string | null; caseId: string | null; caseCode: string | null; year: number | null }>(
      `SELECT cl.name, cl.company, co.nit, c.id AS "caseId", c.case_code AS "caseCode", extract(year FROM c.created_at)::int AS year
       FROM crm_client cl LEFT JOIN company co ON lower(co.name) = lower(cl.company)
       LEFT JOIN cases c ON c.client_id = cl.id AND c.id IS DISTINCT FROM $1`, [currentCaseId]),
    query<{ party: string; taxId: string | null; caseId: string; caseCode: string; year: number }>(
      `SELECT counterparty_name AS party, counterparty_tax_id AS "taxId", id AS "caseId", case_code AS "caseCode", extract(year FROM created_at)::int AS year
       FROM cases WHERE counterparty_name IS NOT NULL AND id IS DISTINCT FROM $1`, [currentCaseId]),
  ]);

  const out: Conflict[] = [];
  const seen = new Set<string>();
  const push = (c: Conflict) => { const k = `${c.role}|${c.caseId}|${normalizeParty(c.party)}`; if (!seen.has(k)) { seen.add(k); out.push(c); } };
  for (const c of clients) {
    const sameNit = nit.length >= 5 && (c.nit ?? '').replace(/\D/g, '') === nit;
    if (sameNit || matches(c.name) || matches(c.company)) {
      push({ party: c.company || c.name, caseId: c.caseId, caseCode: c.caseCode, role: 'Cliente', year: c.year });
    }
  }
  for (const p of previous) {
    const sameNit = nit.length >= 5 && (p.taxId ?? '').replace(/\D/g, '') === nit;
    if (sameNit || matches(p.party)) push({ party: p.party, caseId: p.caseId, caseCode: p.caseCode, role: 'Contraparte', year: p.year });
  }
  return out.slice(0, 20);
}

export interface ExpertMatch { userId: string; name: string; brand: string; score: number; reasons: string[]; concerns: string[] }

const TYPE_ORDER = ['junior', 'senior', 'especialista', 'lider'];

/** Perito idóneo: disciplina (40 %), perfil requerido (20 %), disponibilidad (20 %) y calificación de Gerencia (20 %). */
export async function recommendExperts(discipline: string | null, requiredType: string, requiredLabel: string): Promise<ExpertMatch[]> {
  const rows = await query<{
    userId: string; name: string; brand: string; disciplines: string[] | null; years: number | null;
    availability: string; rating: number | null; active: number;
  }>(
    `SELECT u.id AS "userId", u.display_name AS name, e.brand::text AS brand, e.disciplines, e.experience_years AS years,
       e.availability::text AS availability,
       (SELECT avg(r.overall)::float8 FROM expert_rating r WHERE r.expert_user_id = u.id) AS rating,
       (SELECT count(*)::int FROM cases c WHERE c.dictamen_approved_at IS NULL AND c.execution_start_date IS NOT NULL
          AND COALESCE(c.assigned_expert_id, c.assigned_financiero_id) = u.id) AS active
     FROM expert e JOIN crm_user u ON u.id = e.user_id
     WHERE u.active AND e.validation_status::text = 'activado'`);
  const out = rows.map((r) => {
    const sameDiscipline = !discipline || (r.disciplines ?? []).includes(discipline);
    const type = expertTypeOfYears(r.years ?? 0);
    const gap = Math.abs(TYPE_ORDER.indexOf(type) - TYPE_ORDER.indexOf(requiredType));
    const typeFit = [1, 0.6, 0.25, 0][Math.min(3, gap)];
    const free = r.availability === 'disponible' && r.active < 3;
    const availability = r.availability === 'no_disponible' ? 0 : free ? 1 : 0.55;
    const quality = (r.rating ?? 3.5) / 5;
    const score = 0.4 * (sameDiscipline ? 1 : 0.2) + 0.2 * typeFit + 0.2 * availability + 0.2 * quality;
    const reasons: string[] = []; const concerns: string[] = [];
    if (sameDiscipline) reasons.push(discipline ? `Trabaja la disciplina ${discipline}` : 'Perito activado'); else concerns.push(`Su disciplina no incluye ${discipline}`);
    if (gap === 0) reasons.push('Perfil igual al requerido'); else concerns.push(`Perfil ${type}; el caso pide ${requiredLabel}`);
    if (free) reasons.push('Disponible para iniciar'); else if (r.availability === 'no_disponible') concerns.push('Marcado como no disponible'); else concerns.push(`${r.active} caso(s) activo(s)`);
    reasons.push(r.rating ? `Calificación ${r.rating.toFixed(2)} de Gerencia` : 'Sin calificaciones todavía');
    return { userId: r.userId, name: r.name, brand: r.brand === 'Peritus' ? 'PERITUS' : 'CNP', score: Math.round(score * 100), reasons, concerns };
  });
  return out.sort((a, b) => b.score - a.score).slice(0, 5);
}
