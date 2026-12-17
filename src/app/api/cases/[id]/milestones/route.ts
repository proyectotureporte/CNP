import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { requireCaseAccess } from '@/lib/auth/caseAccess';
import {
  MILESTONE_STEPS, MilestoneError, applyMilestoneAction, listMilestones, summarize,
  type MilestoneAction, type MilestoneStep,
} from '@/lib/cases/milestones';
import { businessDaysBetween } from '@/lib/dates/businessDays';

const ACTIONS: MilestoneAction[] = ['complete_review', 'request_meeting', 'submit', 'approve', 'counter', 'release', 'return'];

/** Cronograma del dictamen de un caso: hitos, historial, entregas y contador de días hábiles. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const access = await requireCaseAccess(request, id);
    if (access.response) return access.response;
    if (access.actor.role === 'cliente' || access.actor.role === 'abogado') {
      return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    }

    const [milestones, caseRow, documents, reviews] = await Promise.all([
      listMilestones(id),
      queryOne<{
        caseCode: string; title: string; executionStartDate: string | null; executionDeadline: string | null;
        executionBusinessDays: number | null; dictamenApprovedAt: string | null;
      }>(
        `SELECT case_code AS "caseCode", title, execution_start_date AS "executionStartDate",
           execution_deadline AS "executionDeadline", execution_business_days AS "executionBusinessDays",
           dictamen_approved_at AS "dictamenApprovedAt"
         FROM cases WHERE id = $1`, [id]),
      query<{ id: string; milestoneId: string; fileName: string; version: number; fileSize: number | null; createdAt: string; uploadedByName: string | null }>(
        `SELECT id, milestone_id AS "milestoneId", file_name AS "fileName", version, file_size AS "fileSize",
           created_at AS "createdAt", uploaded_by_name AS "uploadedByName"
         FROM case_document WHERE case_id = $1 AND milestone_id IS NOT NULL AND file_url IS NOT NULL
         ORDER BY created_at ASC`, [id]),
      query<Record<string, unknown>>(
        `SELECT id, milestone_id AS "milestoneId", kind, version, status, verdict, summary, findings, error, created_at AS "createdAt"
         FROM milestone_ai_review WHERE case_id = $1 ORDER BY created_at DESC`, [id]),
    ]);

    let remaining: number | null = null;
    let total: number | null = null;
    if (caseRow?.executionDeadline) {
      remaining = Math.max(0, businessDaysBetween(new Date(), new Date(caseRow.executionDeadline)));
      total = caseRow.executionBusinessDays;
    }

    return NextResponse.json({
      success: true,
      data: {
        steps: MILESTONE_STEPS,
        milestones: milestones.map((m) => ({
          ...m,
          documents: documents.filter((d) => d.milestoneId === m.id),
          aiReviews: reviews.filter((r) => r.milestoneId === m.id),
        })),
        summary: summarize(milestones),
        deadline: { start: caseRow?.executionStartDate ?? null, end: caseRow?.executionDeadline ?? null, remaining, total },
        case: { code: caseRow?.caseCode, title: caseRow?.title, dictamenApprovedAt: caseRow?.dictamenApprovedAt },
      },
    });
  } catch (error) {
    console.error('[milestones] GET error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo el cronograma' }, { status: 500 });
  }
}

/** Ejecuta una acción sobre un hito (la máquina de estados valida rol, estado y orden). */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const access = await requireCaseAccess(request, id);
    if (access.response) return access.response;
    const body = await request.json().catch(() => ({}));
    const step = String(body.step ?? '') as MilestoneStep;
    const action = String(body.action ?? '') as MilestoneAction;
    if (!MILESTONE_STEPS.some((s) => s.step === step) || !ACTIONS.includes(action)) {
      return NextResponse.json({ success: false, error: 'Solicitud no válida' }, { status: 400 });
    }
    const milestones = await applyMilestoneAction(id, step, action, access.actor, body.comment);
    return NextResponse.json({ success: true, data: { milestones, summary: summarize(milestones) } });
  } catch (error) {
    if (error instanceof MilestoneError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    console.error('[milestones] POST error:', error);
    return NextResponse.json({ success: false, error: 'Error aplicando la acción' }, { status: 500 });
  }
}
