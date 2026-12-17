// ============================================
// ROLES Y PERMISOS
// ============================================

export const USER_ROLES = [
  'admin',
  'administrativo',
  'comercial_juridico',
  'junta',
  'auditor',
  'perito',
  'cliente',
  'abogado',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

const LEGACY_ROLE_MAP: Record<string, UserRole> = {
  juridico: 'comercial_juridico',
  mercadeo: 'comercial_juridico',
  postventa: 'comercial_juridico',
  // Un solo rol «perito» (rediseño V2): el perito interno de CNP es un perito más, con marca CNP.
  perito_interno: 'perito',
  financiero: 'perito',
  tecnico: 'perito',
};

/** Compatibilidad temporal para sesiones y filas creadas antes de la migración RBAC. */
export function normalizeUserRole(role: string | null | undefined): UserRole | null {
  if (!role) return null;
  if ((USER_ROLES as readonly string[]).includes(role)) return role as UserRole;
  return LEGACY_ROLE_MAP[role] ?? null;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Maestro',
  administrativo: 'Administrativo',
  comercial_juridico: 'Comercial',
  junta: 'Gerencia',
  auditor: 'Auditor',
  perito: 'Perito',
  cliente: 'Cliente',
  abogado: 'Abogado',
};

/** Pantalla de inicio de cada rol tras el login único. */
export const ROLE_HOME: Record<UserRole, string> = {
  admin: '/admin',
  administrativo: '/panel/administrativo',
  comercial_juridico: '/crm',
  junta: '/panel/gerencia',
  auditor: '/panel/auditor',
  perito: '/panel/perito',
  cliente: '/panel/abogado',
  abogado: '/panel/abogado',
};

/** Roles que entran por el portal (cliente final y abogado que supervisa). */
export const PORTAL_ROLES: readonly UserRole[] = ['cliente', 'abogado'];
export function isPortalRole(role: string | null | undefined): role is 'cliente' | 'abogado' {
  return role === 'cliente' || role === 'abogado';
}

export const ROLE_COLORS: Record<UserRole, { bg: string; text: string; dot: string }> = {
  admin: { bg: 'bg-purple-50', text: 'text-purple-700', dot: 'bg-purple-500' },
  administrativo: { bg: 'bg-cyan-50', text: 'text-cyan-700', dot: 'bg-cyan-500' },
  auditor: { bg: 'bg-rose-50', text: 'text-rose-700', dot: 'bg-rose-500' },
  comercial_juridico: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  junta: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  perito: { bg: 'bg-indigo-50', text: 'text-indigo-700', dot: 'bg-indigo-500' },
  cliente: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  abogado: { bg: 'bg-slate-100', text: 'text-slate-700', dot: 'bg-slate-500' },
};

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  admin: ['dashboard', 'users', 'clients', 'settings', 'audit-logs', 'reports', 'notifications', 'profile', 'case-support'],
  // Administrativo: pagos, cartera y cuentas. Sin ajustes técnicos, auditoría del sistema ni MCP.
  administrativo: ['users', 'clients', 'payments', 'cartera', 'reports', 'notifications', 'profile'],
  comercial_juridico: ['dashboard', 'cases', 'clients', 'experts', 'quotes', 'work-plans', 'deliverables', 'evaluations', 'formularios', 'notifications', 'profile', 'mensajes'],
  junta: ['dashboard', 'cases', 'experts', 'cartera', 'commissions', 'reports', 'notifications', 'profile'],
  auditor: ['cases', 'notifications', 'profile'],
  perito: ['cases', 'work-plans', 'deliverables', 'notifications', 'profile'],
  cliente: ['cases', 'payments', 'notifications', 'profile', 'mensajes'],
  // Abogado: visibilidad sin intervención (sin cotizaciones, pagos ni mensajería).
  abogado: ['cases', 'notifications', 'profile'],
};

// ============================================
// DISCIPLINAS
// ============================================

export const CASE_DISCIPLINES = [
  'financiero', 'medico', 'grafologia', 'ingenieria',
  'arquitectura', 'contable', 'ambiental', 'informatico',
  'valuacion', 'otro',
] as const;

export type CaseDiscipline = (typeof CASE_DISCIPLINES)[number];

export const DISCIPLINE_LABELS: Record<CaseDiscipline, string> = {
  financiero: 'Financiero', medico: 'Medico', grafologia: 'Grafologia',
  ingenieria: 'Ingenieria', arquitectura: 'Arquitectura', contable: 'Contable',
  ambiental: 'Ambiental', informatico: 'Informatico', valuacion: 'Valuacion', otro: 'Otro',
};

// ============================================
// ESTADOS DE CASO
// ============================================

export const CASE_STATUSES = [
  'creado', 'gestionado', 'cancelado', 'archivado',
] as const;

export type CaseStatus = (typeof CASE_STATUSES)[number];

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  creado: 'Creado',
  gestionado: 'Gestionado',
  cancelado: 'Cancelado',
  archivado: 'Archivado',
};

export const CASE_STATUS_COLORS: Record<CaseStatus, { bg: string; text: string; dot: string }> = {
  creado: { bg: 'bg-gray-50', text: 'text-gray-700', dot: 'bg-gray-500' },
  gestionado: { bg: 'bg-violet-50', text: 'text-violet-700', dot: 'bg-violet-500' },
  cancelado: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
  archivado: { bg: 'bg-slate-100', text: 'text-slate-600', dot: 'bg-slate-400' },
};

// ============================================
// PIPELINE COMERCIAL (separado del estado técnico)
// ============================================

export const COMMERCIAL_STATUSES = [
  'prospecto', 'en_analisis', 'propuesta_enviada', 'negociacion', 'ganado', 'perdido',
] as const;

export type CommercialStatus = (typeof COMMERCIAL_STATUSES)[number];

export const COMMERCIAL_STATUS_LABELS: Record<CommercialStatus, string> = {
  prospecto: 'Prospecto',
  en_analisis: 'En Análisis',
  propuesta_enviada: 'Propuesta Enviada',
  negociacion: 'Negociación',
  ganado: 'Ganado',
  perdido: 'Perdido',
};

export const COMMERCIAL_STATUS_COLORS: Record<CommercialStatus, { bg: string; text: string; dot: string }> = {
  prospecto: { bg: 'bg-sky-50', text: 'text-sky-700', dot: 'bg-sky-500' },
  en_analisis: { bg: 'bg-indigo-50', text: 'text-indigo-700', dot: 'bg-indigo-500' },
  propuesta_enviada: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  negociacion: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  ganado: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  perdido: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
};

// ============================================
// CANAL DE ORIGEN DEL CASO
// ============================================

export const CASE_CHANNELS = ['web', 'whatsapp', 'referido', 'directo', 'masterclass', 'otro'] as const;
export type CaseChannel = (typeof CASE_CHANNELS)[number];

export const CASE_CHANNEL_LABELS: Record<CaseChannel, string> = {
  web: 'Web', whatsapp: 'WhatsApp', referido: 'Referido',
  directo: 'Directo', masterclass: 'Masterclass', otro: 'Otro',
};

// ============================================
// COMPLEJIDAD DE CASO
// ============================================

export const CASE_COMPLEXITIES = ['baja', 'media', 'alta', 'critica'] as const;
export type CaseComplexity = (typeof CASE_COMPLEXITIES)[number];

export const COMPLEXITY_LABELS: Record<CaseComplexity, string> = {
  baja: 'Baja', media: 'Media', alta: 'Alta', critica: 'Critica',
};

export const COMPLEXITY_COLORS: Record<CaseComplexity, { bg: string; text: string; dot: string }> = {
  baja: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  media: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  alta: { bg: 'bg-orange-50', text: 'text-orange-700', dot: 'bg-orange-500' },
  critica: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
};

// ============================================
// PRIORIDAD DE CASO
// ============================================

export const CASE_PRIORITIES = ['baja', 'normal', 'alta', 'urgente'] as const;
export type CasePriority = (typeof CASE_PRIORITIES)[number];

export const PRIORITY_LABELS: Record<CasePriority, string> = {
  baja: 'Baja', normal: 'Normal', alta: 'Alta', urgente: 'Urgente',
};

export const PRIORITY_COLORS: Record<CasePriority, { bg: string; text: string; dot: string }> = {
  baja: { bg: 'bg-slate-50', text: 'text-slate-700', dot: 'bg-slate-500' },
  normal: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  alta: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  urgente: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
};

// ============================================
// SANITY DOCUMENTS
// ============================================

export interface SanityDocument {
  _id: string;
  _type: string;
  _createdAt: string;
  _updatedAt: string;
}

export interface CrmUser extends SanityDocument {
  _type: 'crmUser';
  username: string;
  email: string;
  displayName: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  active: boolean;
  avatarUrl?: string;
  mustChangePassword?: boolean;
  clientId?: string;
  companyRef?: { _ref: string; _type: 'reference' };
}

export type PeritusDocStatus = 'pendiente' | 'revision' | 'aprobado' | 'denegado';

export const PERITUS_DOC_STATUS_LABELS: Record<PeritusDocStatus, string> = {
  pendiente: 'Pendiente',
  revision: 'En Revision',
  aprobado: 'Aprobado',
  denegado: 'Denegado',
};

export const PERITUS_DOC_STATUS_COLORS: Record<PeritusDocStatus, { bg: string; text: string; dot: string }> = {
  pendiente: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  revision: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  aprobado: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  denegado: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
};

export interface PeritusRegistro {
  _id: string;
  peritusId?: string;
  nombreApellido?: string;
  cedula?: string;
  correo?: string;
  celular?: string;
  ciudad?: string;
  profesionOficio?: string;
  cargo?: string;
  experiencia?: string;
  especialidad?: string;
  edad?: string;
  hojaDeVidaUrl?: string;
  estadoDocumentacion?: PeritusDocStatus;
  notasValidacion?: string;
  fechaRegistro?: string;
}

export const CLIENT_TYPES = ['persona_natural', 'abogado_externo', 'empresa', 'juez'] as const;
export type ClientType = (typeof CLIENT_TYPES)[number];

export const CLIENT_TYPE_LABELS: Record<ClientType, string> = {
  persona_natural: 'Persona natural', abogado_externo: 'Cliente abogado',
  empresa: 'Cliente empresa', juez: 'Juez',
};

export interface CrmClient extends SanityDocument {
  _type: 'crmClient';
  brand: 'CNP' | 'Peritus';
  name: string;
  email: string;
  phone: string;
  company: string;
  position: string;
  notes: string;
  status: 'activo' | 'inactivo' | 'prospecto';
  clientType?: ClientType;
  createdBy: string;
  peritusRegistro?: PeritusRegistro;
  associatedCasesCount?: number;
  soleAssociatedCaseId?: string | null;
  portalAccess?: 'active' | 'pending' | 'none';
}

export interface Company extends SanityDocument {
  _type: 'company';
  name: string;
  nit: string;
  type: 'firma_abogados' | 'empresa' | 'particular';
  address: string;
  city: string;
  country: string;
  phone: string;
  website: string;
  billingEmail: string;
  logoUrl?: string;
  isActive: boolean;
}

export interface Case extends SanityDocument {
  _type: 'case';
  brand: 'CNP' | 'Peritus';
  caseCode: string;
  title: string;
  description?: string;
  dictamenObject?: string;
  counterpartyName?: string | null;
  counterpartyTaxId?: string | null;
  dictamenApprovedAt?: string | null;
  dictamenAnnexUrl?: string | null;
  client?: { _ref: string; _type: 'reference' };
  commercial?: { _ref: string; _type: 'reference' };
  technicalAnalyst?: { _ref: string; _type: 'reference' };
  assignedExpert?: { _ref: string; _type: 'reference' };
  associatedExperts?: Array<{ _ref: string; _type: 'reference' }>;
  assignedFinanciero?: { _ref: string; _type: 'reference' };
  assignedJuridico?: { _ref: string; _type: 'reference' };
  discipline: CaseDiscipline;
  status: CaseStatus;
  statusChangedByRole?: string;
  complexity: CaseComplexity;
  priority: CasePriority;
  channel?: CaseChannel;
  commercialStatus?: CommercialStatus;
  lossReason?: string;
  executionStartDate?: string;
  executionDeadline?: string;
  executionBusinessDays?: number;
  executionSuspendedAt?: string;
  executionRemainingBusinessDays?: number;
  executionState?: 'no_iniciada' | 'activa' | 'suspendida' | 'finalizada';
  estimatedAmount?: number;
  hasHearing?: boolean;
  hearingDate?: string;
  hearingLink?: string;
  deadlineDate?: string;
  city?: string;
  courtName?: string;
  caseNumber?: string;
  riskScore?: number;
  createdBy?: { _ref: string; _type: 'reference' };
}

export interface CaseExpanded {
  _id: string;
  _createdAt: string;
  _updatedAt: string;
  brand: 'CNP' | 'Peritus';
  caseCode: string;
  title: string;
  description?: string;
  dictamenObject?: string;
  counterpartyName?: string | null;
  counterpartyTaxId?: string | null;
  dictamenApprovedAt?: string | null;
  dictamenAnnexUrl?: string | null;
  discipline: CaseDiscipline;
  status: CaseStatus;
  statusChangedByRole?: string;
  complexity: CaseComplexity;
  priority: CasePriority;
  channel?: CaseChannel;
  commercialStatus?: CommercialStatus;
  lossReason?: string;
  executionStartDate?: string;
  executionDeadline?: string;
  executionBusinessDays?: number;
  executionSuspendedAt?: string;
  executionRemainingBusinessDays?: number;
  executionState?: 'no_iniciada' | 'activa' | 'suspendida' | 'finalizada';
  estimatedAmount?: number;
  hasHearing?: boolean;
  hearingDate?: string;
  hearingLink?: string;
  deadlineDate?: string;
  city?: string;
  courtName?: string;
  caseNumber?: string;
  riskScore?: number;
  client?: { _id: string; name: string; email: string; company: string };
  commercial?: { _id: string; displayName: string; email: string };
  technicalAnalyst?: { _id: string; displayName: string; email: string };
  assignedExpert?: { _id: string; displayName: string; email: string };
  associatedExperts?: Array<{
    _id: string;
    displayName: string;
    email: string;
    disciplines?: CaseDiscipline[];
    specialization?: string;
  }>;
  assignedFinanciero?: { _id: string; displayName: string; email: string };
  assignedJuridico?: { _id: string; displayName: string; email: string; phone?: string };
  createdBy?: { _id: string; displayName: string };
}

export const CASE_EVENT_TYPES = [
  'case_created', 'status_changed', 'assignment', 'document_uploaded',
  'quote_created', 'quote_approved', 'quote_rejected',
  'deliverable_submitted', 'deliverable_approved',
  'payment_recorded', 'comment', 'follow_up', 'committee_decision',
  'execution_started', 'deliverable_rejected', 'document_requested',
  'execution_suspended', 'execution_resumed', 'message_sent',
  'payment_receipt_uploaded', 'expert_profile_updated', 'other',
] as const;

export type CaseEventType = (typeof CASE_EVENT_TYPES)[number];

export const CASE_EVENT_LABELS: Record<CaseEventType, string> = {
  case_created: 'Caso Creado', status_changed: 'Estado Cambiado',
  assignment: 'Asignacion', document_uploaded: 'Documento Subido',
  quote_created: 'Cotizacion Creada', quote_approved: 'Cotizacion Aprobada',
  quote_rejected: 'Cotizacion Rechazada', deliverable_submitted: 'Entrega Enviada',
  deliverable_approved: 'Entrega Aprobada', payment_recorded: 'Pago Registrado',
  comment: 'Comentario', follow_up: 'Seguimiento',
  committee_decision: 'Decisión de Comité', execution_started: 'Ejecución Iniciada',
  deliverable_rejected: 'Entrega Devuelta', document_requested: 'Documentación Solicitada',
  execution_suspended: 'Ejecución Suspendida', execution_resumed: 'Ejecución Reanudada',
  message_sent: 'Mensaje Enviado', payment_receipt_uploaded: 'Comprobante Cargado',
  expert_profile_updated: 'Perfil de Perito Actualizado',
  other: 'Otro',
};

/**
 * Tipos de actuación que el cliente ve por defecto en su portal. Las notas
 * internas, asignaciones de peritos, hilos de mensajes y decisiones de comité
 * quedan ocultas salvo que el equipo las marque visibles de forma expresa.
 */
export const CLIENT_VISIBLE_EVENT_TYPES: ReadonlySet<CaseEventType> = new Set<CaseEventType>([
  'case_created', 'status_changed', 'quote_created', 'quote_approved', 'quote_rejected',
  'deliverable_approved', 'payment_recorded', 'payment_receipt_uploaded',
  'document_requested', 'document_uploaded',
  'execution_started', 'execution_suspended', 'execution_resumed',
]);

export interface CaseEvent {
  _id: string;
  _createdAt: string;
  /** Solo difiere de `_createdAt` cuando el registro fue editado posteriormente. */
  _updatedAt?: string;
  eventType: CaseEventType;
  /** Título legible de la actuación; si falta se usa la etiqueta del tipo. */
  title?: string | null;
  /** Fecha de la actuación (puede ser anterior al registro). */
  eventDate?: string;
  description?: string;
  isVisibleToClient?: boolean;
  /** Documento de soporte asociado a la actuación. */
  document?: { _id: string; fileName?: string | null; description?: string | null; isVisibleToClient?: boolean } | null;
  createdByName?: string;
  createdByRole?: UserRole;
  createdBy?: { _id: string; displayName: string };
}

// ============================================
// COTIZACIONES
// ============================================

export const QUOTE_STATUSES = ['borrador', 'enviada', 'aprobada', 'rechazada', 'expirada'] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  borrador: 'Borrador', enviada: 'Enviada', aprobada: 'Aprobada',
  rechazada: 'Rechazada', expirada: 'Expirada',
};

export const QUOTE_STATUS_COLORS: Record<QuoteStatus, { bg: string; text: string; dot: string }> = {
  borrador: { bg: 'bg-gray-50', text: 'text-gray-700', dot: 'bg-gray-500' },
  enviada: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  aprobada: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  rechazada: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
  expirada: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
};

export const QUOTE_CHANNELS = ['email', 'whatsapp', 'presencial', 'otro'] as const;
export type QuoteChannel = (typeof QUOTE_CHANNELS)[number];

export const QUOTE_CHANNEL_LABELS: Record<QuoteChannel, string> = {
  email: 'Email', whatsapp: 'WhatsApp', presencial: 'Presencial', otro: 'Otro',
};

export interface Quote {
  _id: string;
  _createdAt: string;
  version: number;
  totalPrice: number;
  discountPercentage: number;
  finalValue: number;
  status: QuoteStatus;
  validUntil?: string;
  sentAt?: string;
  approvedAt?: string;
  approvedBy?: { _id: string; displayName: string };
  rejectionReason?: string;
  acceptanceNotes?: string;
  channel?: QuoteChannel;
  parentQuoteId?: string;
  nextFollowUpDate?: string;
  notes?: string;
  createdBy?: { _id: string; displayName: string };
  quoteDocumentUrl?: string;
  downloadUrl?: string;
  firstPaymentDate?: string;
  secondPaymentDate?: string;
  lastPaymentDate?: string;
  firstPaymentPercentage: number;
  customSplit: boolean;
  quotedBusinessDays?: number;
}

// ============================================
// DOCUMENTOS DE CASO
// ============================================

export const DOCUMENT_CATEGORIES = [
  'solicitud_dictamen',
  'ficha_tecnica',
  'nda',
  'solicitud_documentos',
  'propuesta_comercial',
  'documentos_caso',
  'contrato',
  'plan_trabajo',
  'informe_preliminar',
  'dictamen',
  'audiencia',
  'comprobantes_pago',
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  solicitud_dictamen: 'Solicitud del dictamen',
  ficha_tecnica: 'Ficha técnica',
  nda: 'NDA — Acuerdo de confidencialidad firmado',
  solicitud_documentos: 'Solicitud de documentos',
  propuesta_comercial: 'Propuesta comercial',
  documentos_caso: 'Documentos del caso',
  contrato: 'Contrato',
  plan_trabajo: 'Plan de trabajo',
  informe_preliminar: 'Informe preliminar',
  dictamen: 'Dictamen',
  audiencia: 'Audiencia',
  comprobantes_pago: 'Comprobantes de pago',
};

export const CASE_DOCUMENT_STATUSES = ['no_recibido', 'parcial', 'recibido'] as const;
export type CaseDocumentStatus = (typeof CASE_DOCUMENT_STATUSES)[number];

export const CASE_DOCUMENT_STATUS_LABELS: Record<CaseDocumentStatus, string> = {
  no_recibido: 'No Recibido', parcial: 'Parcial', recibido: 'Recibido',
};

export const CASE_DOCUMENT_STATUS_COLORS: Record<CaseDocumentStatus, { bg: string; text: string; dot: string }> = {
  no_recibido: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
  parcial: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  recibido: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
};

// Revisión documental: todo archivo recibido del cliente o de un perito externo
// entra "pendiente de revisión"; el equipo lo aprueba o pide una nueva versión.
export const CASE_DOCUMENT_REVIEW_STATUSES = ['pendiente_revision', 'aprobado', 'requiere_correccion'] as const;
export type CaseDocumentReviewStatus = (typeof CASE_DOCUMENT_REVIEW_STATUSES)[number];

export const CASE_DOCUMENT_REVIEW_LABELS: Record<CaseDocumentReviewStatus, string> = {
  pendiente_revision: 'Pendiente de revisión',
  aprobado: 'Aprobado',
  requiere_correccion: 'Requiere corrección',
};

export const CASE_DOCUMENT_REVIEW_COLORS: Record<CaseDocumentReviewStatus, { bg: string; text: string; dot: string }> = {
  pendiente_revision: { bg: 'bg-amber-50', text: 'text-amber-800', dot: 'bg-amber-500' },
  aprobado: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  requiere_correccion: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
};

export interface CaseDocument {
  _id: string;
  _createdAt: string;
  uploadedAt?: string;
  category: DocumentCategory;
  status: CaseDocumentStatus;
  isRequired: boolean;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  version: number;
  isVisibleToClient: boolean;
  description?: string;
  /** Null mientras el requerido no tenga archivo. */
  reviewStatus?: CaseDocumentReviewStatus | null;
  reviewNote?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  /** Versión anterior reemplazada por esta fila. */
  supersedesDocumentId?: string | null;
  /** Fecha en que una versión nueva reemplazó a esta fila (null = versión vigente). */
  supersededAt?: string | null;
  uploadedByName?: string;
  uploadedViaLink?: boolean;
  uploadedBy?: { _id: string; displayName: string };
  file?: { asset: { _ref: string; url?: string } };
  fileUrl?: string;
  downloadUrl?: string;
  viewUrl?: string;
  milestoneId?: string | null;
}

export interface DocumentUploadLinkStatus {
  _id: string;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
  lastUsedAt?: string;
  uploadCount: number;
  active: boolean;
}

/** Documento que el cliente aún debe aportar (requerido sin archivo o versión devuelta). */
export interface ClientPendingDocument {
  _id: string;
  description: string;
  category: DocumentCategory;
  /** 'requerido' = aún no recibido; 'correccion' = recibido pero devuelto con observación. */
  reason: 'requerido' | 'correccion';
  reviewNote?: string | null;
  fileName?: string | null;
  version?: number;
}

export interface PublicDocumentUploadContext {
  brand: 'CNP' | 'Peritus';
  caseCode: string;
  caseTitle: string;
  clientName: string;
  expiresAt: string;
  pendingDocuments: ClientPendingDocument[];
}

export interface AdminConfig extends SanityDocument {
  _type: 'adminConfig';
  masterPasswordHash: string;
  secondaryPasswordHash: string;
}

// ============================================
// PERITOS
// ============================================

export const EXPERT_AVAILABILITIES = ['disponible', 'ocupado', 'no_disponible'] as const;
export type ExpertAvailability = (typeof EXPERT_AVAILABILITIES)[number];

export const EXPERT_AVAILABILITY_LABELS: Record<ExpertAvailability, string> = {
  disponible: 'Disponible', ocupado: 'Ocupado', no_disponible: 'No Disponible',
};

export const EXPERT_AVAILABILITY_COLORS: Record<ExpertAvailability, { bg: string; text: string; dot: string }> = {
  disponible: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  ocupado: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  no_disponible: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
};

// Ciclo de vida del perito en el CRM (reemplaza pendiente/aprobado/rechazado).
// Candidato → En Evaluación → Activado (+ Rechazado). La columna sigue siendo
// expert.validation_status; los valores 'pendiente'/'aprobado' quedan deprecados
// en el enum de PG (migrados a 'candidato'/'activado' en la migración 003).
export const EXPERT_VALIDATION_STATUSES = ['candidato', 'en_evaluacion', 'activado', 'rechazado'] as const;
export type ExpertValidationStatus = (typeof EXPERT_VALIDATION_STATUSES)[number];

export const EXPERT_VALIDATION_LABELS: Record<ExpertValidationStatus, string> = {
  candidato: 'Perito Candidato', en_evaluacion: 'En Evaluación', activado: 'Activado', rechazado: 'Rechazado',
};

export const EXPERT_VALIDATION_COLORS: Record<ExpertValidationStatus, { bg: string; text: string; dot: string }> = {
  candidato: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  en_evaluacion: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  activado: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  rechazado: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
};

// Nivel de seniority del perito (clasificación por formación + experiencia).
export const EXPERT_SENIORITIES = ['junior', 'senior', 'master'] as const;
export type ExpertSeniority = (typeof EXPERT_SENIORITIES)[number];

export const EXPERT_SENIORITY_LABELS: Record<ExpertSeniority, string> = {
  junior: 'Junior', senior: 'Senior', master: 'Máster',
};

export const EXPERT_SENIORITY_COLORS: Record<ExpertSeniority, { bg: string; text: string; dot: string }> = {
  junior: {
    bg: 'bg-gradient-to-br from-slate-100/80 via-white/65 to-slate-300/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]',
    text: 'text-slate-700',
    dot: 'bg-gradient-to-br from-white to-slate-500',
  },
  senior: {
    bg: 'bg-gradient-to-br from-sky-100/80 via-blue-50/65 to-blue-300/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]',
    text: 'text-blue-800',
    dot: 'bg-gradient-to-br from-sky-200 to-blue-700',
  },
  master: {
    bg: 'bg-gradient-to-br from-purple-100/80 via-fuchsia-50/65 to-purple-300/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]',
    text: 'text-purple-800',
    dot: 'bg-gradient-to-br from-fuchsia-200 to-purple-700',
  },
};

// Macro-categorías de perito (agrupación por área de conocimiento).
export const EXPERT_CATEGORIES = [
  'medicos', 'psicologos', 'ingenieros_arquitectos', 'tecnologia_informatica',
  'forense_documental', 'financieros_avaluadores', 'otros',
] as const;
export type ExpertCategory = (typeof EXPERT_CATEGORIES)[number];

export const EXPERT_CATEGORY_LABELS: Record<ExpertCategory, string> = {
  medicos: 'Médicos',
  psicologos: 'Psicólogos',
  ingenieros_arquitectos: 'Ingenieros y arquitectos',
  tecnologia_informatica: 'Tecnología e informática',
  forense_documental: 'Forense documental',
  financieros_avaluadores: 'Financieros y avaluadores',
  otros: 'Otros',
};

export const EXPERT_CATEGORY_COLORS: Record<ExpertCategory, { bg: string; text: string; dot: string }> = {
  medicos: { bg: 'bg-rose-50', text: 'text-rose-700', dot: 'bg-rose-500' },
  psicologos: { bg: 'bg-teal-50', text: 'text-teal-700', dot: 'bg-teal-500' },
  ingenieros_arquitectos: { bg: 'bg-orange-50', text: 'text-orange-700', dot: 'bg-orange-500' },
  tecnologia_informatica: { bg: 'bg-cyan-50', text: 'text-cyan-700', dot: 'bg-cyan-500' },
  forense_documental: { bg: 'bg-violet-50', text: 'text-violet-700', dot: 'bg-violet-500' },
  financieros_avaluadores: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  otros: { bg: 'bg-gray-50', text: 'text-gray-700', dot: 'bg-gray-400' },
};

// Especialidades específicas sugeridas por macro-categoría (formulario dependiente).
export const EXPERT_CATEGORY_SPECIALTIES: Record<ExpertCategory, string[]> = {
  medicos: ['Médico laboral', 'Anestesiólogo', 'Cirujano plástico', 'Médico general'],
  psicologos: ['Psicología jurídica', 'Psicología forense'],
  ingenieros_arquitectos: ['Ingeniero civil', 'Arquitecto', 'Otro perfil técnico'],
  tecnologia_informatica: ['Ingeniería de sistemas', 'Seguridad digital', 'Informática forense', 'Auditoría de sistemas'],
  forense_documental: ['Grafología', 'Dactiloscopia', 'Análisis documental'],
  financieros_avaluadores: ['Análisis financiero', 'Valoración de activos', 'Avalúos', 'Estudios económicos'],
  otros: ['Otro'],
};

// Mapa macro-categoría → disciplinas de caso (para el matching/asignación existente).
export const EXPERT_CATEGORY_TO_DISCIPLINES: Record<ExpertCategory, CaseDiscipline[]> = {
  medicos: ['medico'],
  psicologos: ['otro'],
  ingenieros_arquitectos: ['ingenieria', 'arquitectura'],
  tecnologia_informatica: ['informatico'],
  forense_documental: ['grafologia'],
  financieros_avaluadores: ['financiero', 'contable', 'valuacion'],
  otros: ['otro'],
};

export interface Expert {
  /** Marca del perito: PERITUS si se registró por peritus.com.co, CNP si lo creó el equipo en el CRM (informativo). */
  brand?: 'CNP' | 'Peritus';
  isStaff?: boolean;
  _id: string;
  _createdAt: string;
  _updatedAt: string;
  user?: { _id: string; displayName: string; email: string; phone?: string };
  disciplines: string[];
  specialization?: string;
  subespecialidad?: string;
  experienceYears: number;
  // Clasificación (PDF Estructura de Clasificación de Peritos)
  seniority?: ExpertSeniority | null;
  category?: ExpertCategory | null;
  pregrado?: boolean;
  numEspecializaciones?: number;
  numMaestrias?: number;
  doctorado?: boolean;
  professionalCard?: string;
  city?: string;
  region?: string;
  baseFee?: number;
  feeCurrency: string;
  availability: ExpertAvailability;
  rating: number;
  totalCases: number;
  completedCases: number;
  associatedCasesCount?: number;
  soleAssociatedCaseId?: string | null;
  validationStatus: ExpertValidationStatus;
  validatedBy?: { _id: string; displayName: string };
  validationNotes?: string;
  bankName?: string;
  bankAccountType?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  bankHolderDocument?: string;
  taxId?: string;
  cvFile?: { asset: { _ref: string; url?: string } };
  cvFileUrl?: string;
  cvFileName?: string;
  cvDownloadUrl?: string;
  certificationFiles?: { asset: { _ref: string; url?: string } }[];
}

// Documentación del perito (tabla expert_certification_file).
export const EXPERT_DOCUMENT_TYPES = ['cedula', 'certificacion', 'soporte_academico', 'otro'] as const;
export type ExpertDocumentType = (typeof EXPERT_DOCUMENT_TYPES)[number];
export const EXPERT_DOCUMENT_TYPE_LABELS: Record<ExpertDocumentType, string> = {
  cedula: 'Cédula',
  certificacion: 'Certificaciones',
  soporte_academico: 'Soportes académicos',
  otro: 'Otros',
};
/** Límite por archivo (Nginx admite 55 MB por petición; se sube un archivo por petición). */
export const EXPERT_DOCUMENT_MAX_BYTES = 50 * 1024 * 1024;

export interface ExpertDocument {
  _id: string;
  _createdAt: string;
  expertId: string;
  docType: ExpertDocumentType;
  fileName: string | null;
  mimeType: string | null;
  fileSize: number | null;
  uploadedByName?: string | null;
  downloadUrl?: string;
  viewUrl?: string;
}

// ============================================
// API TYPES
// ============================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  meta?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface DashboardStats {
  totalClients: number;
  recentClients: CrmClient[];
  clientGrowthByMonth: DashboardMetricPoint[];
  clientRegistrationsByDay: DashboardMetricPoint[];
  caseRegistrationsByDay: DashboardCaseMetricPoint[];
}

export interface DashboardMetricPoint {
  date: string;
  value: number;
}

export interface DashboardCaseMetricPoint {
  date: string;
  brand: 'CNP' | 'Peritus';
  total: number;
  upcoming: number;
  urgent: number;
}

// ============================================
// PLANES DE TRABAJO
// ============================================

export const WORK_PLAN_STATUSES = ['borrador', 'enviado', 'en_revision', 'aprobado', 'rechazado'] as const;
export type WorkPlanStatus = (typeof WORK_PLAN_STATUSES)[number];

export const WORK_PLAN_STATUS_LABELS: Record<WorkPlanStatus, string> = {
  borrador: 'Borrador', enviado: 'Enviado', en_revision: 'En Revision',
  aprobado: 'Aprobado', rechazado: 'Rechazado',
};

export const WORK_PLAN_STATUS_COLORS: Record<WorkPlanStatus, { bg: string; text: string; dot: string }> = {
  borrador: { bg: 'bg-gray-50', text: 'text-gray-700', dot: 'bg-gray-500' },
  enviado: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  en_revision: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  aprobado: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  rechazado: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
};

export interface WorkPlan {
  _id: string;
  _createdAt: string;
  methodology?: string;
  objectives?: string;
  startDate?: string;
  endDate?: string;
  estimatedDays?: number;
  deliverablesDescription?: string;
  status: WorkPlanStatus;
  submittedAt?: string;
  rejectionComments?: string;
  assignedExpert?: { _id: string; displayName: string };
  reviewedBy?: { _id: string; displayName: string };
  committeeApprovedBy?: { _id: string; displayName: string };
  createdBy?: { _id: string; displayName: string };
}

// ============================================
// ACTIVIDADES DE PLAN DE TRABAJO
// ============================================

export const ACTIVITY_STATUSES = ['pendiente', 'en_progreso', 'completada'] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

export const ACTIVITY_STATUS_LABELS: Record<ActivityStatus, string> = {
  pendiente: 'Pendiente',
  en_progreso: 'En Progreso',
  completada: 'Completada',
};

export const ACTIVITY_STATUS_COLORS: Record<ActivityStatus, { bg: string; text: string; dot: string }> = {
  pendiente: { bg: 'bg-gray-50', text: 'text-gray-700', dot: 'bg-gray-500' },
  en_progreso: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  completada: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
};

export interface WorkPlanActivity {
  _id: string;
  _createdAt: string;
  title: string;
  description?: string;
  dueDate?: string;
  status: ActivityStatus;
  startedAt?: string;
  completedAt?: string;
  fileUrl?: string;
  downloadUrl?: string;
  fileName?: string;
  assignedTo?: { _id: string; displayName: string; role: string };
  createdBy?: { _id: string; displayName: string };
}

// ============================================
// ENTREGAS
// ============================================

export const DELIVERABLE_PHASES = ['marco_conceptual', 'desarrollo_tecnico', 'dictamen_final'] as const;
export type DeliverablePhase = (typeof DELIVERABLE_PHASES)[number];

export const DELIVERABLE_PHASE_LABELS: Record<DeliverablePhase, string> = {
  marco_conceptual: 'Marco Conceptual', desarrollo_tecnico: 'Desarrollo Tecnico',
  dictamen_final: 'Dictamen Final',
};

export const DELIVERABLE_STATUSES = ['enviado', 'en_revision', 'aprobado', 'rechazado'] as const;
export type DeliverableStatus = (typeof DELIVERABLE_STATUSES)[number];

export const DELIVERABLE_STATUS_LABELS: Record<DeliverableStatus, string> = {
  enviado: 'Enviado', en_revision: 'En Revision', aprobado: 'Aprobado', rechazado: 'Rechazado',
};

export const DELIVERABLE_STATUS_COLORS: Record<DeliverableStatus, { bg: string; text: string; dot: string }> = {
  enviado: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  en_revision: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  aprobado: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  rechazado: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
};

export interface Deliverable {
  _id: string;
  _createdAt: string;
  phase: DeliverablePhase;
  phaseNumber: number;
  fileName?: string;
  status: DeliverableStatus;
  comments?: string;
  rejectionReason?: string;
  version: number;
  fileUrl?: string;
  downloadUrl?: string;
  attachments?: DeliverableAttachment[];
  submittedBy?: { _id: string; displayName: string };
  reviewedBy?: { _id: string; displayName: string };
  approvedBy?: { _id: string; displayName: string };
}

export interface DeliverableAttachment {
  _id: string;
  fileName: string;
  mimeType?: string;
  fileSize?: number;
  downloadUrl?: string;
}

// ============================================
// EVALUACIONES
// ============================================

export interface Evaluation {
  _id: string;
  _createdAt: string;
  punctualityScore: number;
  qualityScore: number;
  serviceScore: number;
  finalScore: number;
  clientFeedback?: string;
  technicalFeedback?: string;
  expert?: { _id: string; displayName: string };
  evaluatedBy?: { _id: string; displayName: string };
}

// ============================================
// AUDIENCIAS
// ============================================

export const HEARING_RESULTS = ['favorable', 'desfavorable', 'aplazada', 'pendiente'] as const;
export type HearingResult = (typeof HEARING_RESULTS)[number];

export const HEARING_RESULT_LABELS: Record<HearingResult, string> = {
  favorable: 'Favorable', desfavorable: 'Desfavorable',
  aplazada: 'Aplazada', pendiente: 'Pendiente',
};

export interface Hearing {
  _id: string;
  _createdAt: string;
  scheduledDate: string;
  location?: string;
  courtName?: string;
  judgeName?: string;
  expertAttended?: boolean;
  clientAttended?: boolean;
  durationMinutes?: number;
  result?: HearingResult;
  notes?: string;
  followUpRequired?: boolean;
}

// ============================================
// PAGOS
// ============================================

export const PAYMENT_METHODS = ['transferencia', 'cheque', 'efectivo', 'tarjeta', 'otro'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['pendiente', 'validado', 'anulado'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pendiente: 'Pendiente',
  validado: 'Pagado',
  anulado: 'Anulado',
};

export const PAYMENT_STATUS_COLORS: Record<PaymentStatus, { bg: string; text: string; dot: string }> = {
  pendiente: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  validado: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  anulado: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
};

export interface Payment {
  _id: string;
  _createdAt: string;
  paymentNumber: number;
  amount: number;
  percentage: number;
  dueDate?: string;
  paymentDate?: string;
  receiptUploadedAt?: string;
  paymentMethod?: PaymentMethod;
  status: PaymentStatus;
  transactionReference?: string;
  receiptUrl?: string;
  receiptDownloadUrl?: string;
  notes?: string;
  caseRef?: { _id: string; caseCode: string; title: string };
  quoteRef?: { _id: string; version: number };
  clientName?: string;
  createdBy?: { _id: string; displayName: string };
}

// ============================================
// COMISIONES
// ============================================

export const COMMISSION_STATUSES = ['pendiente', 'pagada', 'anulada'] as const;
export type CommissionStatus = (typeof COMMISSION_STATUSES)[number];

export interface Commission {
  _id: string;
  _createdAt: string;
  baseAmount: number;
  bonusPercentage: number;
  penaltyPercentage: number;
  finalAmount: number;
  status: CommissionStatus;
  paymentDate?: string;
  paymentReference?: string;
  receiptDownloadUrl?: string;
  receiptFileName?: string;
  expert?: { _id: string; displayName: string };
  caseRef?: { _id: string; caseCode: string; title: string };
}

// ============================================
// NOTIFICACIONES
// ============================================

export const NOTIFICATION_TYPES = ['info', 'warning', 'success', 'error'] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_PRIORITIES = ['baja', 'normal', 'alta'] as const;
export type NotificationPriority = (typeof NOTIFICATION_PRIORITIES)[number];

export interface AppNotification {
  _id: string;
  _createdAt: string;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  message: string;
  linkUrl?: string;
  isRead: boolean;
  readAt?: string;
}

// ============================================
// MENSAJERÍA Y SOLICITUDES DOCUMENTALES POR CASO
// ============================================

export type CaseMessageAudience = 'juridico_perito' | 'juridico_cliente';

export interface CaseMessage {
  _id: string;
  _createdAt: string;
  audience: CaseMessageAudience;
  senderId?: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentSize?: number;
  attachmentDownloadUrl?: string;
}

export interface DocumentRequest {
  _id: string;
  _createdAt: string;
  description: string;
  status: 'solicitada' | 'atendida' | 'cancelada';
  requestedBy?: { _id: string; displayName: string };
  assignedJuridico?: { _id: string; displayName: string };
}

// ============================================
// COMITÉ (RF-07)
// ============================================

export const COMMITTEE_VIABILITIES = ['viable', 'no_viable', 'condicionada'] as const;
export type CommitteeViability = (typeof COMMITTEE_VIABILITIES)[number];

export const COMMITTEE_VIABILITY_LABELS: Record<CommitteeViability, string> = {
  viable: 'Viable', no_viable: 'No Viable', condicionada: 'Viable con Condiciones',
};

export const COMMITTEE_VIABILITY_COLORS: Record<CommitteeViability, { bg: string; text: string; dot: string }> = {
  viable: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  no_viable: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
  condicionada: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
};

export interface CommitteeReview {
  _id: string;
  _createdAt: string;
  viability?: CommitteeViability;
  viabilityReason?: string;
  scope?: string;
  fees?: number;
  deliverablesDescription?: string;
  estimatedDays?: number;
  notes?: string;
  decidedAt?: string;
  decidedBy?: { _id: string; displayName: string };
}

// ============================================
// AUDIT LOG
// ============================================

export interface AuditLog {
  _id: string;
  _createdAt: string;
  action: string;
  entityType: string;
  entityId?: string;
  caseId?: string | null;
  oldValues?: string;
  newValues?: string;
  ipAddress?: string;
  user?: { _id: string; displayName: string };
}

// ============================================
// SYSTEM SETTINGS
// ============================================

export interface SystemSetting {
  _id: string;
  key: string;
  value: string;
  dataType: string;
  description?: string;
}

// ============================================
// OBSERVACIONES DE PLAN DE TRABAJO
// ============================================

export const OBSERVATION_TYPES = [
  'observacion', 'notificacion', 'retraso', 'cliente', 'entidad', 'otro',
] as const;

export type ObservationType = (typeof OBSERVATION_TYPES)[number];

export const OBSERVATION_TYPE_LABELS: Record<ObservationType, string> = {
  observacion: 'Observacion',
  notificacion: 'Notificacion',
  retraso: 'Informar Retraso',
  cliente: 'Cliente',
  entidad: 'Entidad',
  otro: 'Otro',
};

export interface WorkPlanObservation {
  _id: string;
  _createdAt: string;
  activityId: string;
  type: ObservationType;
  comment: string;
  createdBy?: { _id: string; displayName: string };
}

// ============================================
// TABS POR ROL (CASO DETALLE)
// ============================================

// ============================================
// WHATSAPP LEADS
// ============================================

export const LEAD_STATUSES = ['nuevo', 'en_conversacion', 'completado', 'en_cotizacion', 'descartado', 'convertido'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  nuevo: 'Nuevo',
  en_conversacion: 'En Conversacion',
  completado: 'Completado',
  en_cotizacion: 'En cotización',
  descartado: 'Descartado',
  convertido: 'Convertido',
};

export const LEAD_STATUS_COLORS: Record<LeadStatus, { bg: string; text: string; dot: string }> = {
  nuevo: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  en_conversacion: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  completado: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  en_cotizacion: { bg: 'bg-yellow-50', text: 'text-yellow-800', dot: 'bg-yellow-500' },
  descartado: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
  convertido: { bg: 'bg-purple-50', text: 'text-purple-700', dot: 'bg-purple-500' },
};

export interface WhatsappLeadDocument {
  fileName: string;
  mimeType: string;
  file?: { asset: { _ref: string; url?: string } };
  fileUrl?: string;
}

export interface WhatsappLead extends SanityDocument {
  _type: 'whatsappLead';
  phone: string;
  name: string;
  city: string;
  motive: string;
  brand: 'CNP' | 'Peritus';
  status: LeadStatus;
  aiCompleted: boolean;
  aiSummary?: string;
  notes?: string;
  convertedClient?: { _id: string; name: string; email?: string } | null;
  documents?: WhatsappLeadDocument[];
  lastMessageAt?: string;
  unreadCount: number;
  service?: string | null;
  assignedAdvisorId?: string | null;
  assignedAdvisor?: { _id: string; displayName: string } | null;
  botPaused?: boolean;
  tags?: string[];
  discardReason?: string | null;
  notesCount?: number;
}

export type WhatsappLeadEventKind = 'assigned' | 'unassigned' | 'status' | 'bot_paused' | 'bot_resumed' | 'transferred';

export interface WhatsappLeadEvent {
  _id: string;
  _createdAt: string;
  leadId: string;
  kind: WhatsappLeadEventKind;
  actorId?: string | null;
  actorName?: string | null;
  detail?: string | null;
}

export interface WhatsappLeadNote {
  _id: string;
  _createdAt: string;
  leadId: string;
  authorId?: string | null;
  authorName?: string | null;
  content: string;
}

export interface WhatsappMessage {
  _id: string;
  _createdAt: string;
  direction: 'incoming' | 'outgoing';
  content: string;
  sender: 'client' | 'ai' | 'agent';
  agentName?: string;
  timestamp: string;
  mediaUrl?: string;
  mediaType?: string;
  fileName?: string;
}

export const ROLE_CASE_TABS: Record<string, string[]> = {
  admin: ['summary', 'timeline'],
  comercial_juridico: ['summary', 'documents', 'committee', 'quotes', 'work-plan', 'deliverables', 'timeline'],
  junta: ['summary', 'documents', 'committee', 'payments', 'timeline'],
  administrativo: ['summary', 'payments', 'timeline'],
  auditor: ['summary', 'documents', 'work-plan', 'deliverables', 'timeline'],
  perito: ['summary', 'documents', 'work-plan', 'deliverables', 'timeline'],
  cliente: ['summary', 'documents', 'quotes', 'deliverables', 'payments', 'messages', 'timeline'],
  abogado: ['summary', 'documents', 'deliverables', 'timeline'],
};

/** Vista de supervisión individual: reúne las pestañas de todos los roles sin crear un rol nuevo. */
export const ALL_ROLE_CASE_TABS = [
  'summary',
  'documents',
  'committee',
  'quotes',
  'contract',
  'work-plan',
  'deliverables',
  'payments',
  'messages',
  'timeline',
];
