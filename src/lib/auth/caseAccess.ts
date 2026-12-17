import { NextResponse } from 'next/server';
import { getClientIdForUser } from '@/lib/auth/clientAccess';
import { queryOne } from '@/lib/db';
import type {
  CaseExpanded,
  CaseMessageAudience,
  UserRole,
  WorkPlanActivity,
} from '@/lib/types';

export interface RequestActor {
  userId: string;
  role: UserRole;
  displayName: string;
  allRoles: boolean;
}

export interface CaseAccessRow {
  caseId: string;
  clientId: string | null;
  assignedExpertId: string | null;
  associatedExpertIds: string[];
  assignedFinancieroId: string | null;
  assignedJuridicoId: string | null;
  /** Abogados con acceso de supervisión (case_lawyer). */
  lawyerIds: string[];
  brand: 'CNP' | 'Peritus';
}

/** Cliente final y abogado comparten la vista "exterior" del caso. */
export function isExternalViewer(role: UserRole): boolean {
  return role === 'cliente' || role === 'abogado';
}

export function actorFromRequest(request: Request): RequestActor | null {
  const userId = request.headers.get('x-user-id');
  const role = request.headers.get('x-user-role') as UserRole | null;
  if (!userId || !role) return null;
  return {
    userId,
    role,
    displayName: request.headers.get('x-user-name') || 'Usuario',
    allRoles: request.headers.get('x-user-all-roles') === 'true',
  };
}

/** El acceso maestro usa `admin` como sujeto JWT, no como FK de crm_user. */
export function actorUserReference(actor: RequestActor): string | null {
  return actor.userId === 'admin' ? null : actor.userId;
}

export async function getCaseAccessRow(caseId: string): Promise<CaseAccessRow | null> {
  return queryOne<CaseAccessRow>(
    `SELECT id AS "caseId", client_id AS "clientId",
       assigned_expert_id AS "assignedExpertId",
       ARRAY(SELECT cae.user_id FROM case_associated_expert cae WHERE cae.case_id = cases.id) AS "associatedExpertIds",
       assigned_financiero_id AS "assignedFinancieroId",
       assigned_juridico_id AS "assignedJuridicoId",
       ARRAY(SELECT cl.user_id FROM case_lawyer cl WHERE cl.case_id = cases.id) AS "lawyerIds",
       brand
     FROM cases WHERE id = $1`,
    [caseId],
  );
}

// Auditor (revisa los hitos de todos los casos en curso) y administrativo (pagos) ven el expediente
// completo en lectura; lo que pueden hacer sobre él lo limitan las rutas propias de cada panel.
const INTERNAL_CASE_ROLES: UserRole[] = [
  'admin', 'administrativo', 'comercial_juridico', 'junta', 'auditor',
];

export async function canActorAccessCase(
  actor: RequestActor,
  row: CaseAccessRow,
): Promise<boolean> {
  if (INTERNAL_CASE_ROLES.includes(actor.role)) return true;
  if (actor.role === 'perito') {
    // Un solo perito asignado por caso (más sus asociados). assignedFinancieroId se conserva por datos históricos.
    return row.assignedExpertId === actor.userId
      || row.assignedFinancieroId === actor.userId
      || row.associatedExpertIds.includes(actor.userId);
  }
  if (actor.role === 'cliente') {
    const clientId = await getClientIdForUser(actor.userId);
    return Boolean(clientId && row.clientId === clientId);
  }
  if (actor.role === 'abogado') return row.lawyerIds.includes(actor.userId);
  return false;
}

export type CaseAccessResult =
  | { actor: RequestActor; row: CaseAccessRow; response: null }
  | { actor: null; row: null; response: NextResponse };

/**
 * Comprobación central de pertenencia a un caso. Devuelve 404 cuando el caso no
 * pertenece al actor para no confirmar la existencia de identificadores ajenos.
 */
export async function requireCaseAccess(
  request: Request,
  caseId: string,
): Promise<CaseAccessResult> {
  const actor = actorFromRequest(request);
  if (!actor) {
    return {
      actor: null,
      row: null,
      response: NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 }),
    };
  }
  const row = await getCaseAccessRow(caseId);
  if (!row || !(await canActorAccessCase(actor, row))) {
    return {
      actor: null,
      row: null,
      response: NextResponse.json({ success: false, error: 'Caso no encontrado' }, { status: 404 }),
    };
  }
  return { actor, row, response: null };
}

export function canUseMessageAudience(
  actor: RequestActor,
  audience: CaseMessageAudience,
): boolean {
  if (actor.allRoles) return true;
  if (actor.role === 'comercial_juridico') return true;
  if (actor.role === 'perito') return audience === 'juridico_perito';
  if (actor.role === 'cliente') return audience === 'juridico_cliente';
  return false;
}

/**
 * Defensa en profundidad del contrato de salida: aunque una consulta interna
 * cargue relaciones de más, nunca se serializan a la contraparte aislada.
 */
export function sanitizeCaseForRole(
  caseItem: CaseExpanded,
  role: UserRole,
): CaseExpanded {
  const safe = { ...caseItem } as CaseExpanded & Record<string, unknown>;

  if (role === 'perito') {
    delete safe.client;
    delete safe.commercial;
    delete safe.technicalAnalyst;
    delete safe.assignedFinanciero;
    delete safe.createdBy;
  }

  if (role === 'cliente') {
    delete safe.assignedExpert;
    delete safe.associatedExperts;
    delete safe.assignedFinanciero;
    delete safe.technicalAnalyst;
    delete safe.commercial;
    delete safe.createdBy;
  }

  if (role === 'abogado') {
    // Visibilidad sin intervención: ni perito, ni equipo interno, ni cifras.
    delete safe.assignedExpert;
    delete safe.associatedExperts;
    delete safe.assignedFinanciero;
    delete safe.technicalAnalyst;
    delete safe.commercial;
    delete safe.createdBy;
    delete safe.estimatedAmount;
    delete safe.commercialStatus;
    delete safe.lossReason;
  }

  return safe;
}

/** Evita que una asignación histórica mal configurada revele un cliente. */
export function sanitizeActivityForRole(
  activity: WorkPlanActivity,
  role: UserRole,
): WorkPlanActivity {
  const safe = { ...activity };
  delete safe.fileUrl;
  if (activity.fileName) safe.downloadUrl = `/api/activities/${activity._id}/download`;
  if (role === 'perito' && activity.assignedTo?.role === 'cliente') {
    delete safe.assignedTo;
  }
  return safe;
}
