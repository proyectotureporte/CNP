import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { getClientIdForUser } from '@/lib/auth/clientAccess';

/** Entregables liberados al cliente: entregas aprobadas y el dictamen final una vez aprobado por Gerencia. */
export async function GET(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor || !['cliente', 'abogado'].includes(actor.role)) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    const values: unknown[] = [actor.userId];
    let scope: string;
    if (actor.role === 'cliente') {
      const clientId = await getClientIdForUser(actor.userId);
      if (!clientId) return NextResponse.json({ success: true, data: [] });
      values.push(clientId);
      scope = '$1::text IS NOT NULL AND c.client_id = $2';
    } else scope = 'EXISTS (SELECT 1 FROM case_lawyer cl WHERE cl.case_id = c.id AND cl.user_id = $1)';
    const rows = await query<{ id: string; name: string; caseId: string; caseCode: string | null; caseTitle: string; date: string; responsible: string | null; downloadUrl: string }>(
      `SELECT d.id, COALESCE(d.file_name, 'Entrega') AS name, c.id AS "caseId", c.case_code AS "caseCode", c.title AS "caseTitle", d.created_at AS date,
         ru.display_name AS responsible, '/api/deliverables/' || d.id || '/download' AS "downloadUrl"
       FROM deliverable d JOIN cases c ON c.id = d.case_id LEFT JOIN crm_user ru ON ru.id = c.responsible_user_id
       WHERE d.status::text = 'aprobado' AND d.file_url IS NOT NULL AND (${scope})
       UNION ALL
       SELECT dd.id, COALESCE(dd.file_name, 'Dictamen final') AS name, c.id, c.case_code, c.title, c.dictamen_approved_at, ru.display_name,
         '/api/documents/' || dd.id || '/download' AS "downloadUrl"
       FROM cases c LEFT JOIN crm_user ru ON ru.id = c.responsible_user_id
       JOIN LATERAL (SELECT d.id, d.file_name FROM case_document d JOIN case_milestone m ON m.id = d.milestone_id
         WHERE d.case_id = c.id AND m.step = 'parcial_3' AND d.superseded_at IS NULL AND d.file_url IS NOT NULL ORDER BY d.version DESC, d.created_at DESC LIMIT 1) dd ON TRUE
       WHERE c.dictamen_approved_at IS NOT NULL AND (${scope})
       ORDER BY date DESC LIMIT 200`,
      values,
    );
    return NextResponse.json({ success: true, data: rows });
  } catch (error) {
    console.error('[panel/entregables] GET error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo los entregables' }, { status: 500 });
  }
}
