import { query } from '@/lib/db';
import { getClientIdForUser } from '@/lib/auth/clientAccess';
import type { RequestActor } from '@/lib/auth/caseAccess';
import { DOCUMENT_CATEGORY_LABELS, type DocumentCategory } from '@/lib/types';

// «Documentos» del panel: banco de documentos de los casos del usuario, con las mismas reglas de
// visibilidad que el expediente (el cliente solo ve lo marcado como visible y nunca el dictamen,
// que se entrega únicamente tras la aprobación; el perito nunca ve comprobantes de pago).

export type PanelDocStatus = 'received' | 'review' | 'approved' | 'pending' | 'final';

export interface PanelDocument {
  id: string; name: string; type: string; caseId: string; caseCode: string | null; caseTitle: string;
  category: string; categoryLabel: string; date: string; size: number | null; status: PanelDocStatus;
  downloadUrl: string | null; responsible: string | null;
}

export function canUseDocuments(actor: RequestActor): boolean {
  return ['perito', 'cliente', 'abogado'].includes(actor.role);
}

function typeOf(name: string | null): string {
  const ext = (name ?? '').split('.').pop()?.toUpperCase() ?? '';
  return ext && ext.length <= 4 && name?.includes('.') ? ext : 'PDF';
}

export async function listDocuments(actor: RequestActor): Promise<PanelDocument[]> {
  const values: unknown[] = [actor.userId];
  let scope: string;
  if (actor.role === 'perito') {
    scope = `(c.assigned_expert_id = $1 OR c.assigned_financiero_id = $1
      OR EXISTS (SELECT 1 FROM case_associated_expert cae WHERE cae.case_id = c.id AND cae.user_id = $1))
      AND d.category::text <> 'comprobantes_pago' AND d.file_name IS NOT NULL`;
  } else {
    if (actor.role === 'cliente') {
      const clientId = await getClientIdForUser(actor.userId);
      if (!clientId) return [];
      values.push(clientId);
      scope = '$1::text IS NOT NULL AND c.client_id = $2';
    } else {
      scope = 'EXISTS (SELECT 1 FROM case_lawyer cl WHERE cl.case_id = c.id AND cl.user_id = $1)';
    }
    scope += ` AND d.is_visible_to_client = TRUE AND d.category::text NOT IN ('dictamen','comprobantes_pago')`;
  }
  const rows = await query<{
    id: string; fileName: string | null; description: string | null; category: string; size: number | null;
    date: string; status: string; reviewStatus: string | null; caseId: string; caseCode: string | null; caseTitle: string; responsible: string | null;
  }>(
    `SELECT d.id, d.file_name AS "fileName", d.description, d.category::text AS category, d.file_size::float8 AS size,
       COALESCE(d.uploaded_at, d.created_at) AS date, d.status::text AS status, d.review_status::text AS "reviewStatus",
       c.id AS "caseId", c.case_code AS "caseCode", c.title AS "caseTitle", ru.display_name AS responsible
     FROM case_document d JOIN cases c ON c.id = d.case_id LEFT JOIN crm_user ru ON ru.id = c.responsible_user_id
     WHERE d.superseded_at IS NULL AND (${scope})
       AND (d.file_name IS NOT NULL OR (d.is_required AND d.status::text = 'no_recibido'))
     ORDER BY COALESCE(d.uploaded_at, d.created_at) DESC
     LIMIT 500`,
    values,
  );
  return rows.map((r) => {
    const hasFile = Boolean(r.fileName);
    const status: PanelDocStatus = !hasFile ? 'pending'
      : r.category === 'dictamen' ? 'final'
      : r.reviewStatus === 'aprobado' ? 'approved'
      : r.reviewStatus === 'pendiente_revision' ? 'review'
      : r.reviewStatus === 'requiere_correccion' ? 'pending'
      : 'received';
    const label = DOCUMENT_CATEGORY_LABELS[r.category as DocumentCategory] ?? r.category;
    return {
      id: r.id, name: r.fileName ?? (r.description || label), type: typeOf(r.fileName), caseId: r.caseId, caseCode: r.caseCode,
      caseTitle: r.caseTitle, category: r.category, categoryLabel: label, date: r.date, size: r.size, status,
      downloadUrl: hasFile ? `/api/documents/${r.id}/download` : null, responsible: r.responsible,
    };
  });
}
