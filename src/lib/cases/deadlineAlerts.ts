import { query } from '@/lib/db/pool';
import { notifyUsers } from '@/lib/notify';
import { businessDaysBetween } from '@/lib/dates/businessDays';
import { crmUser } from '@/lib/db';

/** Días hábiles restantes en los que se avisa al perito (uno por umbral y por caso). */
export const DEADLINE_ALERT_DAYS = [4, 3, 2] as const;

/**
 * Avisa al perito (plataforma + WebSocket; copia a gerencia al llegar a 2 días) cuando faltan
 * 4, 3 o 2 días hábiles para entregar el dictamen. Idempotente: `case_deadline_alert` evita repetir.
 * Se omiten los casos cuyo dictamen final ya fue entregado a revisión.
 */
export async function sendDeadlineAlerts(): Promise<number> {
  const cases = await query<{ id: string; caseCode: string; title: string; deadline: string; expertIds: string[] }>(
    `SELECT c.id, c.case_code AS "caseCode", c.title, c.execution_deadline AS deadline,
       ARRAY(SELECT x FROM unnest(ARRAY[c.assigned_expert_id, c.assigned_financiero_id]) x WHERE x IS NOT NULL
             UNION SELECT user_id FROM case_associated_expert WHERE case_id = c.id) AS "expertIds"
     FROM cases c
     WHERE c.execution_deadline IS NOT NULL AND c.execution_state = 'activa'
       AND NOT EXISTS (SELECT 1 FROM case_milestone m WHERE m.case_id = c.id AND m.step = 'parcial_3'
                       AND m.status IN ('in_review','counter','manager_review','done'))`,
  );

  let sent = 0;
  let managers: string[] | null = null;
  for (const c of cases) {
    const remaining = businessDaysBetween(new Date(), new Date(c.deadline));
    if (!(DEADLINE_ALERT_DAYS as readonly number[]).includes(remaining) || c.expertIds.length === 0) continue;

    // Reserva el umbral antes de notificar: si dos corridas coinciden solo una lo consigue.
    const claimed = await query(
      `INSERT INTO case_deadline_alert (case_id, remaining) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING case_id`,
      [c.id, remaining],
    );
    if (claimed.length === 0) continue;

    const word = remaining === 1 ? 'día hábil' : 'días hábiles';
    await notifyUsers({
      userIds: c.expertIds,
      title: `Quedan ${remaining} ${word} para entregar el dictamen · ${c.caseCode}`,
      message: `"${c.title}" vence el ${new Date(c.deadline).toLocaleDateString('es-CO', { timeZone: 'UTC' })}. Suba el dictamen final antes del plazo.`,
      type: remaining <= 2 ? 'error' : 'warning',
      priority: remaining <= 2 ? 'alta' : 'normal',
      linkUrl: `/panel/perito?caso=${c.id}`,
    });
    if (remaining === 2) {
      managers ??= (await crmUser.listUsersByRole('junta')).map((u) => u._id);
      await notifyUsers({
        userIds: managers,
        title: `Plazo en riesgo (2 días hábiles) · ${c.caseCode}`,
        message: `El perito aún no ha enviado el dictamen final de "${c.title}".`,
        type: 'warning', priority: 'alta', linkUrl: `/panel/gerencia?caso=${c.id}`,
      });
    }
    sent += 1;
  }
  return sent;
}

/**
 * Recordatorio mensual a Gerencia: la Cámara de Comercio vigente debe reemplazarse cada mes y el
 * RUT / certificación bancaria deben estar cargados para que el cliente los vea al pagar.
 */
export async function remindCompanyDocuments(): Promise<number> {
  const month = new Date().toISOString().slice(0, 7);
  const rows = await query<{ kind: string; period: string | null }>(
    `SELECT DISTINCT ON (kind) kind, period FROM company_document WHERE is_current AND file_url IS NOT NULL ORDER BY kind, created_at DESC`);
  const byKind = new Map(rows.map((r) => [r.kind, r.period]));
  const missing: string[] = [];
  if (!byKind.has('rut')) missing.push('RUT');
  if (!byKind.has('cert_bancaria')) missing.push('certificación bancaria');
  if (!byKind.has('camara_comercio')) missing.push('Cámara de Comercio');
  else if ((byKind.get('camara_comercio') ?? '') < month) missing.push(`Cámara de Comercio de ${month} (la vigente es del mes anterior)`);
  if (missing.length === 0) return 0;

  const managers = (await crmUser.listUsersByRole('junta')).map((u) => u._id);
  const title = `Documentos de CNP por actualizar (${month})`;
  const already = await query<{ user_id: string }>(
    `SELECT user_id FROM notification WHERE title = $1 AND user_id = ANY($2)`, [title, managers]);
  const pending = managers.filter((id) => !already.some((a) => a.user_id === id));
  if (pending.length === 0) return 0;
  await notifyUsers({
    userIds: pending, title, type: 'warning',
    message: `Cargue en «Documentos de CNP»: ${missing.join(', ')}. El cliente los descarga al pagar.`,
    linkUrl: '/panel/gerencia/documentos',
  });
  return pending.length;
}
