import { NextRequest, NextResponse } from 'next/server';
import { query, systemSetting } from '@/lib/db';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { canAccessFinances } from '@/lib/auth/permissions';

const DEFAULT_META = 200_000_000;

const isoDay = (v: string | null, fallback: Date) => {
  const d = v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : fallback;
  return d.toISOString().slice(0, 10);
};

/**
 * Panel Administrativo: recaudo (pagos validados) por rango de fechas contra la meta mensual,
 * pagos con comprobante por validar, propuestas recién aprobadas por clientes y dictámenes liberados.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor || !canAccessFinances(actor.role, actor.allRoles)) {
      return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    }
    const now = new Date();
    const from = isoDay(request.nextUrl.searchParams.get('from'), new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)));
    const to = isoDay(request.nextUrl.searchParams.get('to'), now);

    const [meta, totals, months, pending, approvals, dictamenes, payments, current] = await Promise.all([
      systemSetting.getSystemSetting('meta_recaudo_mensual'),
      query<{ collected: string; payments: number }>(
        `SELECT COALESCE(sum(amount),0)::float8 AS collected, count(*)::int AS payments FROM payment
         WHERE status = 'validado' AND payment_date >= $1::date AND payment_date < ($2::date + 1)`, [from, to]),
      query<{ month: string; collected: string }>(
        `SELECT to_char(date_trunc('month', payment_date), 'YYYY-MM') AS month, sum(amount)::float8 AS collected
         FROM payment WHERE status = 'validado' AND payment_date >= $1::date AND payment_date < ($2::date + 1)
         GROUP BY 1 ORDER BY 1`, [from, to]),
      query<Record<string, unknown>>(
        `SELECT p.id, p.payment_number AS number, p.amount::float8 AS amount, p.due_date AS "dueDate",
           p.receipt_uploaded_at AS "receiptUploadedAt", c.id AS "caseId", c.case_code AS "caseCode", c.title,
           cl.name AS "clientName", p.file_url IS NOT NULL AS "hasReceipt"
         FROM payment p JOIN cases c ON c.id = p.case_id LEFT JOIN crm_client cl ON cl.id = c.client_id
         WHERE p.status = 'pendiente' AND p.file_url IS NOT NULL
         ORDER BY p.receipt_uploaded_at ASC NULLS LAST LIMIT 100`),
      query<Record<string, unknown>>(
        `SELECT q.id, q.approved_at AS "approvedAt", q.final_value::float8 AS "finalValue", c.id AS "caseId",
           c.case_code AS "caseCode", c.title, cl.name AS "clientName",
           (SELECT count(*)::int FROM payment p WHERE p.quote_id = q.id AND p.status = 'validado') AS "paid",
           (SELECT count(*)::int FROM payment p WHERE p.quote_id = q.id) AS "installments"
         FROM quote q JOIN cases c ON c.id = q.case_id LEFT JOIN crm_client cl ON cl.id = c.client_id
         WHERE q.status = 'aprobada' AND q.approved_at > now() - interval '60 days'
         ORDER BY q.approved_at DESC LIMIT 50`),
      query<Record<string, unknown>>(
        `SELECT c.id AS "caseId", c.case_code AS "caseCode", c.title, c.dictamen_approved_at AS "approvedAt",
           cl.name AS "clientName", ex.display_name AS "expertName",
           CASE WHEN c.dictamen_approved_at IS NOT NULL THEN 'approved'
                WHEN EXISTS (SELECT 1 FROM case_milestone m WHERE m.case_id = c.id AND m.status = 'manager_review') THEN 'waiting'
                ELSE 'drafting' END AS status,
           (SELECT count(*)::int FROM payment p WHERE p.case_id = c.id AND p.status <> 'validado' AND p.status <> 'anulado') AS "pendingPayments"
         FROM cases c LEFT JOIN crm_client cl ON cl.id = c.client_id
         LEFT JOIN crm_user ex ON ex.id = COALESCE(c.assigned_expert_id, c.assigned_financiero_id)
         WHERE c.dictamen_approved_at IS NOT NULL OR c.execution_start_date IS NOT NULL
         ORDER BY c.dictamen_approved_at DESC NULLS LAST, c.execution_deadline ASC NULLS LAST LIMIT 100`),
      query<Record<string, unknown>>(
        `SELECT p.id, p.payment_number AS number, p.amount::float8 AS amount, p.payment_date AS date,
           CASE WHEN p.status = 'validado' THEN 'confirmado'
                WHEN p.status = 'pendiente' AND p.file_url IS NOT NULL THEN 'por-validar'
                ELSE 'pendiente' END AS status,
           (SELECT max(p2.payment_number) FROM payment p2 WHERE p2.quote_id = p.quote_id) AS "lastNumber",
           c.id AS "caseId", c.case_code AS "caseCode", cl.name AS "clientName", p.file_name AS "fileName"
         FROM payment p JOIN cases c ON c.id = p.case_id LEFT JOIN crm_client cl ON cl.id = c.client_id
         WHERE p.status <> 'anulado'
         ORDER BY (p.status = 'pendiente' AND p.file_url IS NOT NULL) DESC, p.payment_date DESC NULLS LAST, p.created_at DESC LIMIT 300`),
      query<{ collected: string }>(
        `SELECT COALESCE(sum(amount),0)::float8 AS collected FROM payment
         WHERE status = 'validado' AND date_trunc('month', payment_date) = date_trunc('month', now())`),
    ]);

    const monthly = Number(meta?.value ?? DEFAULT_META) || DEFAULT_META;
    // La meta del rango son los meses que toca (completos o parciales) × la meta mensual.
    const start = new Date(`${from}T00:00:00Z`); const end = new Date(`${to}T00:00:00Z`);
    const monthsInRange = Math.max(1, (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth() + 1);
    return NextResponse.json({
      success: true,
      data: {
        range: { from, to },
        monthlyTarget: monthly, target: monthly * monthsInRange, monthsInRange,
        collected: Number(totals[0]?.collected ?? 0), paymentsCount: totals[0]?.payments ?? 0,
        months: months.map((m) => ({ month: m.month, collected: Number(m.collected) })),
        pending, approvals, dictamenes, payments,
        currentMonth: Number(current[0]?.collected ?? 0),
        canEditTarget: actor.allRoles || actor.role === 'administrativo',
      },
    });
  } catch (error) {
    console.error('[panel/administrativo] error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo el panel' }, { status: 500 });
  }
}
