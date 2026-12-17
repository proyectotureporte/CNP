import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { actorFromRequest } from '@/lib/auth/caseAccess';

export const RATING_CRITERIA = ['quality', 'deadlines', 'clarity', 'communication'] as const;
type Criterion = (typeof RATING_CRITERIA)[number];

const allowed = (a: { role: string; allRoles: boolean }) => a.allRoles || a.role === 'junta';

/** Ranking de peritos por calificación de Gerencia (calidad, plazos, claridad, comunicación). */
export async function GET(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor || !allowed(actor)) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    const rows = await query<Record<string, unknown>>(
      `SELECT u.id, u.display_name AS name, e.brand::text AS brand,
         count(r.id)::int AS ratings, COALESCE(avg(r.overall),0)::float8 AS overall,
         COALESCE(avg((r.scores->>'quality')::numeric),0)::float8 AS quality,
         COALESCE(avg((r.scores->>'deadlines')::numeric),0)::float8 AS deadlines,
         COALESCE(avg((r.scores->>'clarity')::numeric),0)::float8 AS clarity,
         COALESCE(avg((r.scores->>'communication')::numeric),0)::float8 AS communication,
         (SELECT count(*)::int FROM cases c WHERE c.dictamen_approved_at IS NOT NULL
            AND COALESCE(c.assigned_expert_id, c.assigned_financiero_id) = u.id) AS "casesDelivered",
         (SELECT count(*)::int FROM cases c WHERE c.dictamen_approved_at IS NULL AND c.execution_start_date IS NOT NULL
            AND COALESCE(c.assigned_expert_id, c.assigned_financiero_id) = u.id) AS "casesActive",
         COALESCE(json_agg(json_build_object('caseId', r.case_id, 'overall', r.overall, 'comment', r.comment, 'createdAt', r.created_at)
            ORDER BY r.created_at DESC) FILTER (WHERE r.id IS NOT NULL), '[]') AS history
       FROM crm_user u LEFT JOIN expert e ON e.user_id = u.id LEFT JOIN expert_rating r ON r.expert_user_id = u.id
       WHERE u.role::text = ANY($1::text[]) AND u.active
       GROUP BY u.id, u.display_name, e.brand
       ORDER BY overall DESC, ratings DESC, name ASC`,
      [['perito', 'perito_interno', 'financiero', 'tecnico']],
    );
    const delivered = await query<{ id: string; caseCode: string; title: string; expertId: string }>(
      `SELECT c.id, c.case_code AS "caseCode", c.title, COALESCE(c.assigned_expert_id, c.assigned_financiero_id) AS "expertId"
       FROM cases c WHERE c.dictamen_approved_at IS NOT NULL AND COALESCE(c.assigned_expert_id, c.assigned_financiero_id) IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM expert_rating r WHERE r.case_id = c.id)
       ORDER BY c.dictamen_approved_at DESC LIMIT 100`);
    const recent = await query<{ expertId: string; expertName: string; caseCode: string | null; overall: number; comment: string | null; createdAt: string }>(
      `SELECT r.expert_user_id AS "expertId", u.display_name AS "expertName", c.case_code AS "caseCode", r.overall::float8 AS overall, r.comment, r.created_at AS "createdAt"
       FROM expert_rating r JOIN crm_user u ON u.id = r.expert_user_id LEFT JOIN cases c ON c.id = r.case_id
       ORDER BY r.created_at DESC LIMIT 8`);
    return NextResponse.json({ success: true, data: { experts: rows, unrated: delivered, recent, criteria: RATING_CRITERIA } });
  } catch (error) {
    console.error('[gerencia/ranking] GET error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo el ranking' }, { status: 500 });
  }
}

/** Gerencia califica al perito de un dictamen entregado. */
export async function POST(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor || !allowed(actor)) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    const body = await request.json().catch(() => ({})) as { expertUserId?: string; caseId?: string; scores?: Record<string, number>; comment?: string };
    const scores = {} as Record<Criterion, number>;
    for (const key of RATING_CRITERIA) {
      const v = Number(body.scores?.[key]);
      if (!Number.isFinite(v) || v < 1 || v > 5) return NextResponse.json({ success: false, error: 'Califique cada criterio de 1 a 5' }, { status: 400 });
      scores[key] = Math.round(v);
    }
    if (!body.expertUserId) return NextResponse.json({ success: false, error: 'Perito requerido' }, { status: 400 });
    if (body.caseId) {
      const owned = await query(
        `SELECT 1 FROM cases WHERE id = $1 AND COALESCE(assigned_expert_id, assigned_financiero_id) = $2`, [body.caseId, body.expertUserId]);
      if (owned.length === 0) return NextResponse.json({ success: false, error: 'El perito no corresponde a ese caso' }, { status: 400 });
      const dup = await query(`SELECT 1 FROM expert_rating WHERE case_id = $1 AND expert_user_id = $2`, [body.caseId, body.expertUserId]);
      if (dup.length > 0) return NextResponse.json({ success: false, error: 'Ese caso ya fue calificado' }, { status: 409 });
    }
    const overall = RATING_CRITERIA.reduce((n, k) => n + scores[k], 0) / RATING_CRITERIA.length;
    await query(
      `INSERT INTO expert_rating (expert_user_id, case_id, scores, overall, comment, rated_by_id) VALUES ($1,$2,$3::jsonb,$4,$5,$6)`,
      [body.expertUserId, body.caseId ?? null, JSON.stringify(scores), overall.toFixed(2), String(body.comment ?? '').slice(0, 2000) || null, actor.userId === 'admin' ? null : actor.userId]);
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error('[gerencia/ranking] POST error:', error);
    return NextResponse.json({ success: false, error: 'Error guardando la calificación' }, { status: 500 });
  }
}
