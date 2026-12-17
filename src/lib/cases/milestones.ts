import { query, queryOne, newId } from '@/lib/db/pool';
import { MILESTONE_STEPS } from './milestoneSteps';
import { crmUser } from '@/lib/db';
import { notifyUsers } from '@/lib/notify';
import { triggerEvent } from '@/lib/realtime/server';
import { logCaseEvent } from '@/lib/sanity/logEvent';
import type { UserRole } from '@/lib/types';

/**
 * Cronograma del dictamen: Revisión del caso → Periferia del dictamen (reunión con gerencia) →
 * Entrega parcial 1 (25 %) → parcial 2 (40 %) → parcial 3 (100 %, dictamen final).
 * Máquina de estados portada del prototipo; cada transición deja evento en el historial y notifica.
 */
export { MILESTONE_STEPS } from './milestoneSteps';

export type MilestoneStep = (typeof MILESTONE_STEPS)[number]['step'];
export type MilestoneStatus = 'locked' | 'ready' | 'in_review' | 'changes' | 'counter' | 'manager_review' | 'done';
export type MilestoneAction =
  | 'complete_review'   // perito: cierra la revisión del caso
  | 'request_meeting'   // perito: pide la reunión de Periferia con gerencia
  | 'submit'            // perito: envía la entrega (o la versión corregida)
  | 'approve'           // auditor (parciales) · gerencia (periferia)
  | 'counter'           // auditor: hace el contradictamen del dictamen final y avisa a gerencia
  | 'release'           // gerencia: aprueba y libera el dictamen final
  | 'return';           // auditor/gerencia: devuelve al perito con comentarios

export interface MilestoneEvent {
  id: string; title: string; detail: string | null; actorLabel: string | null;
  tone: 'neutral' | 'blue' | 'green' | 'amber' | 'orange'; createdAt: string;
}
export interface MilestoneRow {
  id: string; caseId: string; step: MilestoneStep; status: MilestoneStatus; version: number;
  comment: string | null; updatedAt: string; events: MilestoneEvent[];
}

const STEP_INDEX = Object.fromEntries(MILESTONE_STEPS.map((s, i) => [s.step, i])) as Record<MilestoneStep, number>;

/** Crea los 5 hitos de un caso si aún no existen (idempotente). */
export async function ensureMilestones(caseId: string): Promise<void> {
  for (const [i, def] of MILESTONE_STEPS.entries()) {
    await query(
      `INSERT INTO case_milestone (id, case_id, step, status) VALUES ($1, $2, $3, $4)
       ON CONFLICT (case_id, step) DO NOTHING`,
      [newId(), caseId, def.step, i === 0 ? 'ready' : 'locked'],
    );
  }
}

export async function listMilestones(caseId: string): Promise<MilestoneRow[]> {
  await ensureMilestones(caseId);
  const rows = await query<Omit<MilestoneRow, 'events'>>(
    `SELECT id, case_id AS "caseId", step, status, version, comment, updated_at AS "updatedAt"
     FROM case_milestone WHERE case_id = $1`,
    [caseId],
  );
  const events = await query<MilestoneEvent & { milestoneId: string }>(
    `SELECT id, milestone_id AS "milestoneId", title, detail, actor_label AS "actorLabel", tone, created_at AS "createdAt"
     FROM case_milestone_event WHERE case_id = $1 ORDER BY created_at ASC`,
    [caseId],
  );
  return rows
    .sort((a, b) => STEP_INDEX[a.step] - STEP_INDEX[b.step])
    .map((row) => ({ ...row, events: events.filter((e) => e.milestoneId === row.id).map((e) => ({ id: e.id, title: e.title, detail: e.detail, actorLabel: e.actorLabel, tone: e.tone, createdAt: e.createdAt })) }));
}

interface Actor { userId: string; role: UserRole; displayName: string; allRoles: boolean }

interface Transition {
  /** Roles que pueden ejecutarla. */
  roles: UserRole[];
  from: MilestoneStatus[];
  steps: MilestoneStep[];
  to: MilestoneStatus;
  event: (ctx: { version: number; comment?: string }) => { title: string; detail?: string; tone: MilestoneEvent['tone'] };
  needsComment?: boolean;
}

const PARCIALES: MilestoneStep[] = ['parcial_1', 'parcial_2', 'parcial_3'];

const TRANSITIONS: Record<MilestoneAction, Transition[]> = {
  complete_review: [{
    roles: ['perito'], from: ['ready'], steps: ['review'], to: 'done',
    event: () => ({ title: 'Revisión del caso completada', tone: 'green' }),
  }],
  request_meeting: [
    { roles: ['perito'], from: ['ready'], steps: ['periferia'], to: 'in_review', event: () => ({ title: 'Reunión con gerencia solicitada', tone: 'blue' }) },
    { roles: ['perito'], from: ['changes'], steps: ['periferia'], to: 'in_review', event: () => ({ title: 'Nueva reunión con gerencia solicitada', tone: 'blue' }) },
  ],
  submit: [
    { roles: ['perito'], from: ['ready'], steps: PARCIALES, to: 'in_review', event: () => ({ title: 'Entrega v1 enviada a revisión', tone: 'blue' }) },
    { roles: ['perito'], from: ['changes'], steps: PARCIALES, to: 'in_review',
      event: ({ version }) => ({ title: `Entrega v${version} enviada a revisión`, detail: 'Versión corregida según comentarios.', tone: 'blue' }) },
  ],
  approve: [
    { roles: ['auditor'], from: ['in_review'], steps: ['parcial_1', 'parcial_2'], to: 'done',
      event: () => ({ title: 'Entrega aceptada por el auditor (check)', tone: 'green' }) },
    { roles: ['auditor'], from: ['in_review'], steps: ['parcial_3'], to: 'counter',
      event: () => ({ title: 'Auditoría con IA aprobada (check)', tone: 'green' }) },
    { roles: ['junta'], from: ['in_review'], steps: ['periferia'], to: 'done',
      event: () => ({ title: 'Avances validados por gerencia', tone: 'green' }) },
  ],
  counter: [{
    roles: ['auditor'], from: ['counter'], steps: ['parcial_3'], to: 'manager_review',
    event: () => ({ title: 'Contradictamen realizado · gerencia notificada', detail: 'Se avisó a gerencia que el dictamen está aprobado para su revisión y liberación.', tone: 'green' }),
  }],
  release: [{
    roles: ['junta'], from: ['manager_review'], steps: ['parcial_3'], to: 'done',
    event: () => ({ title: 'Dictamen aprobado y liberado por gerencia', detail: 'Se notificó al cliente en el Panel Abogado.', tone: 'green' }),
  }],
  return: [
    { roles: ['auditor'], from: ['in_review', 'counter'], steps: PARCIALES, to: 'changes', needsComment: true,
      event: ({ comment }) => ({ title: 'Comentarios del auditor', detail: comment, tone: 'orange' }) },
    { roles: ['junta'], from: ['in_review'], steps: ['periferia'], to: 'changes', needsComment: true,
      event: ({ comment }) => ({ title: 'Observaciones de gerencia', detail: comment, tone: 'orange' }) },
    { roles: ['junta'], from: ['manager_review'], steps: ['parcial_3'], to: 'changes', needsComment: true,
      event: ({ comment }) => ({ title: 'Devuelto por gerencia', detail: comment, tone: 'orange' }) },
  ],
};

export class MilestoneError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

const ACTOR_LABEL: Partial<Record<UserRole, string>> = { perito: 'Perito', auditor: 'Auditor CNP', junta: 'Gerencia CNP', admin: 'Administración' };

/** Usuarios del caso a quienes avisar según el destinatario. */
async function recipients(caseId: string, to: 'perito' | 'auditor' | 'junta' | 'cliente'): Promise<string[]> {
  if (to === 'auditor' || to === 'junta') {
    return (await crmUser.listUsersByRole(to)).map((u) => u._id);
  }
  if (to === 'perito') {
    const rows = await query<{ id: string }>(
      `SELECT assigned_expert_id AS id FROM cases WHERE id = $1 AND assigned_expert_id IS NOT NULL
       UNION SELECT assigned_financiero_id FROM cases WHERE id = $1 AND assigned_financiero_id IS NOT NULL
       UNION SELECT user_id FROM case_associated_expert WHERE case_id = $1`,
      [caseId],
    );
    return rows.map((r) => r.id);
  }
  const rows = await query<{ id: string }>(
    `SELECT u.id FROM crm_user u JOIN cases c ON c.client_id = u.client_id WHERE c.id = $1 AND u.active
     UNION SELECT user_id FROM case_lawyer WHERE case_id = $1`,
    [caseId],
  );
  return rows.map((r) => r.id);
}

const PANEL_LINK: Record<'perito' | 'auditor' | 'junta' | 'cliente', (caseId: string) => string> = {
  perito: (id) => `/panel/perito?caso=${id}`,
  auditor: (id) => `/panel/auditor?caso=${id}`,
  junta: (id) => `/panel/gerencia?caso=${id}`,
  cliente: (id) => `/panel/abogado?caso=${id}`,
};

async function notifyAfter(
  caseId: string, caseCode: string, action: MilestoneAction, step: MilestoneStep, comment?: string,
): Promise<void> {
  const label = MILESTONE_STEPS[STEP_INDEX[step]].title;
  const send = async (to: 'perito' | 'auditor' | 'junta' | 'cliente', title: string, message: string, type: 'info' | 'success' | 'warning' = 'info') =>
    notifyUsers({ userIds: await recipients(caseId, to), title, message, type, linkUrl: PANEL_LINK[to](caseId) });

  switch (action) {
    case 'complete_review':
      return;
    case 'request_meeting':
      return send('junta', `Reunión de Periferia solicitada · ${caseCode}`, 'El perito pide validar con gerencia la periferia del dictamen.', 'warning');
    case 'submit':
      return send('auditor', `${label} lista para auditar · ${caseCode}`, 'El perito envió una entrega a revisión.', 'info');
    case 'approve':
      if (step === 'periferia') return send('perito', `Periferia validada · ${caseCode}`, 'Gerencia validó los avances. Ya puede continuar con la entrega parcial 1.', 'success');
      if (step === 'parcial_3') return;
      return send('perito', `${label} aceptada · ${caseCode}`, 'El auditor aprobó la entrega. Se habilita la siguiente.', 'success');
    case 'counter':
      return send('junta', `Dictamen aprobado por auditoría · ${caseCode}`, 'El auditor completó la auditoría y el contradictamen. Pendiente de su aprobación para liberar el dictamen.', 'warning');
    case 'release':
      await send('perito', `Dictamen liberado · ${caseCode}`, 'Gerencia aprobó y liberó el dictamen final.', 'success');
      return send('cliente', `Su dictamen está listo · ${caseCode}`, 'Ya puede descargar el dictamen y consultar los anexos desde su panel.', 'success');
    case 'return':
      return send('perito', `Cambios solicitados en ${label} · ${caseCode}`, comment ?? 'Revise los comentarios y envíe una nueva versión.', 'warning');
  }
}

/**
 * Aplica una acción al hito de un caso validando rol, estado y orden del cronograma.
 * Un hito solo se abre cuando el anterior está terminado.
 */
export async function applyMilestoneAction(
  caseId: string, step: MilestoneStep, action: MilestoneAction, actor: Actor, comment?: string,
): Promise<MilestoneRow[]> {
  const rows = await listMilestones(caseId);
  const idx = STEP_INDEX[step];
  const current = rows[idx];
  if (!current) throw new MilestoneError('Hito no encontrado', 404);

  const effectiveRole = actor.allRoles ? null : actor.role;
  const transition = TRANSITIONS[action]?.find((t) =>
    t.steps.includes(step) && t.from.includes(current.status) && (effectiveRole === null || t.roles.includes(effectiveRole)));
  if (!transition) throw new MilestoneError('Esta acción no está disponible en el estado actual del hito.', 409);
  if (idx > 0 && rows[idx - 1].status !== 'done') throw new MilestoneError('El hito anterior aún no está terminado.', 409);

  const trimmed = comment?.trim();
  if (transition.needsComment && !trimmed) throw new MilestoneError('Debe indicar los comentarios.', 400);

  if (action === 'submit') {
    // No se envía a revisión una entrega sin archivo (ni la versión corregida sin su archivo nuevo).
    const needed = current.status === 'changes' ? current.version + 1 : 1;
    const doc = await queryOne<{ id: string }>(
      `SELECT id FROM case_document WHERE milestone_id = $1 AND file_url IS NOT NULL AND version >= $2 LIMIT 1`,
      [current.id, needed],
    );
    if (!doc) throw new MilestoneError('Suba primero el archivo de la entrega.', 400);
  }

  const nextVersion = action === 'submit' ? (current.status === 'changes' ? current.version + 1 : 1) : current.version;
  const ev = transition.event({ version: nextVersion, comment: trimmed });
  const actorLabel = ACTOR_LABEL[actor.role] ?? actor.displayName;

  await query(
    `UPDATE case_milestone SET status = $1, version = $2, comment = $3, updated_at = now() WHERE id = $4`,
    [transition.to, nextVersion, transition.to === 'changes' ? trimmed ?? null : null, current.id],
  );
  await query(
    `INSERT INTO case_milestone_event (id, milestone_id, case_id, title, detail, actor_id, actor_label, tone)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [newId(), current.id, caseId, ev.title, ev.detail ?? null, actor.userId === 'admin' ? null : actor.userId, actorLabel, ev.tone],
  );

  // Al terminar un hito se abre el siguiente.
  if (transition.to === 'done' && idx + 1 < rows.length && rows[idx + 1].status === 'locked') {
    await query(`UPDATE case_milestone SET status = 'ready', updated_at = now() WHERE id = $1`, [rows[idx + 1].id]);
  }
  if (action === 'release') {
    // El dictamen final aprobado pasa a ser visible para el cliente (descarga desde su panel).
    await query(
      `UPDATE case_document SET is_visible_to_client = TRUE
       WHERE milestone_id = $1 AND superseded_at IS NULL`,
      [current.id],
    );
    await query(
      `UPDATE cases SET dictamen_approved_at = now(), dictamen_approved_by_id = $2 WHERE id = $1`,
      [caseId, actor.userId === 'admin' ? null : actor.userId],
    );
  }

  const caseRow = await queryOne<{ caseCode: string; title: string }>(
    `SELECT case_code AS "caseCode", title FROM cases WHERE id = $1`, [caseId]);
  logCaseEvent({
    caseId, eventType: 'other', title: ev.title, description: `${MILESTONE_STEPS[idx].title}: ${ev.title}`,
    isVisibleToClient: action === 'release', userId: actorUserId(actor), userName: actor.displayName,
  });
  notifyAfter(caseId, caseRow?.caseCode ?? caseId, action, step, trimmed)
    .catch((err) => console.error('[milestones] Error notificando:', err));
  triggerEvent('case:updated', { id: caseId, milestone: step });

  return listMilestones(caseId);
}

const actorUserId = (a: Actor) => (a.userId === 'admin' ? null : a.userId);

/** Resumen para listas: cuántos hitos esperan al auditor / gerencia en el caso. */
export function summarize(rows: MilestoneRow[]) {
  const done = rows.filter((r) => r.status === 'done').length;
  const maxPercent = MILESTONE_STEPS.reduce((m, s, i) => (rows[i]?.status === 'done' && s.percent ? Math.max(m, s.percent) : m), 0);
  return {
    done,
    total: rows.length,
    approvedPercent: maxPercent,
    forAuditor: rows.filter((r, i) => MILESTONE_STEPS[i].kind !== 'self' && MILESTONE_STEPS[i].kind !== 'meeting' && (r.status === 'in_review' || r.status === 'counter')).length,
    forManager: rows.filter((r, i) => (MILESTONE_STEPS[i].kind === 'meeting' && r.status === 'in_review') || r.status === 'manager_review').length,
    returned: rows.filter((r) => r.status === 'changes').length,
  };
}
