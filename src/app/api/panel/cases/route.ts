import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { businessDaysBetween } from '@/lib/dates/businessDays';
import { DISCIPLINE_LABELS, type CaseDiscipline } from '@/lib/types';
import { MILESTONE_STEPS, summarize, type MilestoneRow, type MilestoneStatus, type MilestoneStep } from '@/lib/cases/milestones';

interface Row {
  id: string; caseCode: string; title: string; caseType: string | null; brand: string;
  expertId: string | null; expertName: string | null; expertBrand: string | null; clientName: string | null;
  executionStart: string | null; executionDeadline: string | null; executionBusinessDays: number | null;
  executionState: string | null; dictamenApprovedAt: string | null;
  steps: Array<{ step: MilestoneStep; status: MilestoneStatus; version: number }> | null;
}

/**
 * Casos en curso con el resumen de su cronograma, según el perfil:
 *  · perito → solo los casos que tiene asignados;
 *  · auditor / gerencia / administrativo / maestro → todos los casos con ejecución iniciada.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor) return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    const allowed = ['perito', 'auditor', 'junta', 'administrativo', 'admin', 'comercial_juridico'];
    if (!actor.allRoles && !allowed.includes(actor.role)) {
      return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    }

    const onlyMine = actor.role === 'perito' && !actor.allRoles;
    const rows = await query<Row>(
      `SELECT c.id, c.case_code AS "caseCode", c.title, c.discipline::text AS "caseType", c.brand::text AS brand,
         ex.id AS "expertId", ex.display_name AS "expertName", e.brand::text AS "expertBrand", cc.name AS "clientName",
         c.execution_start_date AS "executionStart", c.execution_deadline AS "executionDeadline",
         c.execution_business_days AS "executionBusinessDays", c.execution_state::text AS "executionState",
         c.dictamen_approved_at AS "dictamenApprovedAt",
         (SELECT json_agg(json_build_object('step', m.step, 'status', m.status, 'version', m.version))
            FROM case_milestone m WHERE m.case_id = c.id) AS steps
       FROM cases c
       LEFT JOIN crm_user ex ON ex.id = COALESCE(c.assigned_expert_id, c.assigned_financiero_id)
       LEFT JOIN expert e ON e.user_id = ex.id
       LEFT JOIN crm_client cc ON cc.id = c.client_id
       WHERE ${onlyMine
         ? `(c.assigned_expert_id = $1 OR c.assigned_financiero_id = $1
             OR EXISTS (SELECT 1 FROM case_associated_expert a WHERE a.case_id = c.id AND a.user_id = $1))`
         : `$1::text IS NOT NULL AND c.execution_start_date IS NOT NULL`}
         AND c.status::text NOT IN ('cancelado','archivado')
       ORDER BY c.execution_deadline ASC NULLS LAST`,
      [actor.userId],
    );

    const data = rows.map((r) => {
      const byStep = new Map((r.steps ?? []).map((s) => [s.step, s]));
      const milestones = MILESTONE_STEPS.map((def, i) => {
        const s = byStep.get(def.step);
        return { step: def.step, status: s?.status ?? (i === 0 ? 'ready' : 'locked'), version: s?.version ?? 0 } as MilestoneRow;
      });
      const remaining = r.executionDeadline ? Math.max(0, businessDaysBetween(new Date(), new Date(r.executionDeadline))) : null;
      return {
        id: r.id, code: r.caseCode, title: r.title, caseType: r.caseType, brand: r.brand,
        discipline: r.caseType ? DISCIPLINE_LABELS[r.caseType as CaseDiscipline] ?? r.caseType : null,
        clientName: r.clientName,
        expert: r.expertName ? { id: r.expertId, name: r.expertName, brand: r.expertBrand } : null,
        deadline: { start: r.executionStart, end: r.executionDeadline, remaining, total: r.executionBusinessDays },
        finished: Boolean(r.dictamenApprovedAt),
        summary: summarize(milestones),
        milestones: milestones.map((m) => ({ step: m.step, status: m.status })),
      };
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('[panel/cases] error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo los casos' }, { status: 500 });
  }
}
