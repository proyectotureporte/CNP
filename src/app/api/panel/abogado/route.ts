import { NextRequest, NextResponse } from 'next/server';
import { cases, payment, query } from '@/lib/db';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { getClientIdForUser } from '@/lib/auth/clientAccess';

interface QuoteRow {
  id: string; caseId: string; version: number; status: string; finalValue: number | null;
  validUntil: string | null; sentAt: string | null; hasFile: boolean; installments: number;
}

/**
 * Panel del cliente (Cliente empresa / Cliente abogado): sus casos con la propuesta vigente, el plan
 * de pagos 50/50 y el dictamen una vez liberado por Gerencia. El perito y las cifras internas no salen.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor || (actor.role !== 'cliente' && actor.role !== 'abogado' && !actor.allRoles)) {
      return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    }

    let list;
    if (actor.role === 'abogado') list = await cases.listCasesForLawyer(actor.userId);
    else {
      const clientId = await getClientIdForUser(actor.userId);
      if (!clientId) return NextResponse.json({ success: true, data: { canAct: true, cases: [] } });
      list = await cases.listCasesForClient(clientId);
    }
    const ids = list.map((c) => c._id);
    if (ids.length === 0) return NextResponse.json({ success: true, data: { canAct: actor.role === 'cliente', cases: [] } });

    const [quotes, dictamen, owners] = await Promise.all([
      query<QuoteRow>(
        `SELECT DISTINCT ON (q.case_id) q.id, q.case_id AS "caseId", q.version, q.status::text AS status,
           q.final_value AS "finalValue", q.valid_until AS "validUntil", q.sent_at AS "sentAt",
           (q.file_url IS NOT NULL) AS "hasFile",
           (SELECT count(*)::int FROM payment p WHERE p.quote_id = q.id) AS installments
         FROM quote q WHERE q.case_id = ANY($1) AND q.status::text <> 'borrador'
         ORDER BY q.case_id, (q.status = 'aprobada') DESC, q.version DESC`, [ids]),
      query<{ caseId: string; approvedAt: string | null; annexUrl: string | null; documentId: string | null }>(
        `SELECT c.id AS "caseId", c.dictamen_approved_at AS "approvedAt", c.dictamen_annex_url AS "annexUrl",
           (SELECT d.id FROM case_document d JOIN case_milestone m ON m.id = d.milestone_id
             WHERE d.case_id = c.id AND m.step = 'parcial_3' AND d.superseded_at IS NULL AND d.file_url IS NOT NULL
             ORDER BY d.version DESC, d.created_at DESC LIMIT 1) AS "documentId"
         FROM cases c WHERE c.id = ANY($1)`, [ids]),
      query<{ caseId: string; name: string | null }>(
        `SELECT c.id AS "caseId", u.display_name AS name FROM cases c JOIN crm_user u ON u.id = c.responsible_user_id WHERE c.id = ANY($1)`, [ids]),
    ]);

    const data = await Promise.all(list.map(async (c) => {
      const q = quotes.find((x) => x.caseId === c._id) ?? null;
      const d = dictamen.find((x) => x.caseId === c._id);
      const payments = q?.status === 'aprobada'
        ? (await payment.listClientCasePayments(c._id)).map((p) => ({
          id: p._id, number: p.paymentNumber, amount: Number(p.amount), percentage: Number(p.percentage),
          dueDate: p.dueDate, status: p.status, receiptUploaded: Boolean(p.receiptUploadedAt),
        }))
        : [];
      const released = Boolean(d?.approvedAt && d.documentId);
      return {
        id: c._id, code: c.caseCode, title: c.title, status: c.status,
        executionStart: c.executionStartDate ?? null,
        responsible: actor.role === 'cliente' ? owners.find((o) => o.caseId === c._id)?.name ?? null : null,
        quote: q && {
          id: q.id, version: q.version, status: q.status, finalValue: q.finalValue === null ? null : Number(q.finalValue),
          validUntil: q.validUntil, sentAt: q.sentAt,
          pdfUrl: q.hasFile ? `/api/quotes/${q.id}/download?inline=1` : null,
          installments: q.installments,
        },
        payments,
        dictamen: released ? {
          approvedAt: d!.approvedAt,
          downloadUrl: `/api/documents/${d!.documentId}/download`,
          annexUrl: d!.annexUrl,
        } : null,
      };
    }));
    return NextResponse.json({ success: true, data: { canAct: actor.role === 'cliente' || actor.allRoles, cases: data } });
  } catch (error) {
    console.error('[panel/abogado] error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo sus casos' }, { status: 500 });
  }
}
