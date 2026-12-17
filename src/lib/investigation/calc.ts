/**
 * Calculadora del Panel de investigación. Las variables son las mismas que lleva el documento del
 * caso (alcance, tiempo, recursos, tipo de perito). Las tarifas son configurables (system_setting
 * `calc_tarifas`); estos valores iniciales vienen del prototipo y están pendientes de confirmar con el cliente.
 */
export interface ScopeTariff { id: string; label: string; detail: string; factor: number }
export interface ExpertTypeTariff { id: string; label: string; detail: string; rate: number }
export interface ResourceTariff { id: string; label: string; cost: number }
export interface Tariffs {
  scopes: ScopeTariff[]; expertTypes: ExpertTypeTariff[]; resources: ResourceTariff[];
  managementFee: number; minDays: number; maxDays: number;
}

export const DEFAULT_TARIFFS: Tariffs = {
  scopes: [
    { id: 'puntual', label: 'Puntual', detail: 'Un tema y un documento principal', factor: 1.0 },
    { id: 'estandar', label: 'Estándar', detail: 'Análisis completo de un asunto', factor: 1.4 },
    { id: 'amplio', label: 'Amplio', detail: 'Varios asuntos o periodos', factor: 1.9 },
    { id: 'integral', label: 'Integral', detail: 'Expediente completo con sustentación', factor: 2.6 },
  ],
  expertTypes: [
    { id: 'junior', label: 'Junior', detail: 'Hasta 5 años de experiencia', rate: 120_000 },
    { id: 'senior', label: 'Senior', detail: '6 a 12 años de experiencia', rate: 200_000 },
    { id: 'especialista', label: 'Especialista', detail: '13 a 17 años de experiencia', rate: 300_000 },
    { id: 'lider', label: 'Perito líder', detail: '18 años o más de experiencia', rate: 420_000 },
  ],
  resources: [
    { id: 'visita', label: 'Visita técnica', cost: 1_200_000 },
    { id: 'ia', label: 'Análisis con IA', cost: 800_000 },
    { id: 'apoyo', label: 'Equipo de apoyo', cost: 2_500_000 },
    { id: 'viajes', label: 'Desplazamientos', cost: 1_500_000 },
    { id: 'software', label: 'Software especializado', cost: 1_000_000 },
  ],
  managementFee: 0.1, minDays: 5, maxDays: 90,
};

export interface Variables { scope: string; days: number; resources: string[]; expertType: string }
export interface Extracted extends Variables { statedValue: number | null; counterparty: string; origin: 'documento' | 'estimado' }

export function sanitizeTariffs(raw: unknown): Tariffs {
  const r = (raw ?? {}) as Partial<Tariffs>;
  const num = (v: unknown, d: number, min: number, max: number) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? n : d; };
  const list = <T extends { id: string }>(value: unknown, fallback: T[], map: (x: Record<string, unknown>, d: T) => T): T[] => {
    if (!Array.isArray(value) || value.length === 0) return fallback;
    const out = value.slice(0, 20).map((x, i) => map((x ?? {}) as Record<string, unknown>, fallback[i] ?? fallback[0]));
    return new Set(out.map((o) => o.id)).size === out.length ? out : fallback;
  };
  const text = (v: unknown, d: string) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 120) : d);
  const id = (v: unknown, d: string) => (typeof v === 'string' && /^[a-z0-9_-]{1,40}$/.test(v) ? v : d);
  const minDays = Math.round(num(r.minDays, DEFAULT_TARIFFS.minDays, 1, 365));
  return {
    scopes: list(r.scopes, DEFAULT_TARIFFS.scopes, (x, d) => ({ id: id(x.id, d.id), label: text(x.label, d.label), detail: text(x.detail, d.detail), factor: num(x.factor, d.factor, 0.1, 20) })),
    expertTypes: list(r.expertTypes, DEFAULT_TARIFFS.expertTypes, (x, d) => ({ id: id(x.id, d.id), label: text(x.label, d.label), detail: text(x.detail, d.detail), rate: Math.round(num(x.rate, d.rate, 1, 1e8)) })),
    resources: list(r.resources, DEFAULT_TARIFFS.resources, (x, d) => ({ id: id(x.id, d.id), label: text(x.label, d.label), cost: Math.round(num(x.cost, d.cost, 0, 1e10)) })),
    managementFee: num(r.managementFee, DEFAULT_TARIFFS.managementFee, 0, 1),
    minDays, maxDays: Math.max(minDays, Math.round(num(r.maxDays, DEFAULT_TARIFFS.maxDays, 1, 365))),
  };
}

export function calculateValue(t: Tariffs, vars: Variables) {
  const rate = t.expertTypes.find((x) => x.id === vars.expertType)?.rate ?? t.expertTypes[0].rate;
  const factor = t.scopes.find((x) => x.id === vars.scope)?.factor ?? t.scopes[0].factor;
  const fees = vars.days * rate;
  const scoped = fees * factor;
  const resources = vars.resources.reduce((sum, id) => sum + (t.resources.find((r) => r.id === id)?.cost ?? 0), 0);
  const management = (scoped + resources) * t.managementFee;
  const total = Math.round((scoped + resources + management) / 10_000) * 10_000;
  return { rate, factor, fees, scoped, resources, management, total };
}

/** Plantilla con las variables que debe traer el documento del caso. */
export const DOCUMENT_TEMPLATE = [
  'DOCUMENTO DEL CASO - VARIABLES DEL DICTAMEN', '',
  'Alcance: Estándar            (Puntual | Estándar | Amplio | Integral)',
  'Tiempo: 30 días hábiles',
  'Recursos: visita técnica, análisis con IA   (visita técnica | análisis con IA | equipo de apoyo | desplazamientos | software especializado)',
  'Tipo de perito: Senior       (Junior | Senior | Especialista | Perito líder)',
  'Valor propuesto: $ 15.000.000',
  'Contraparte: Nombre de la contraparte',
].join('\n');

const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const DEFAULT_EXTRACTED: Extracted = { scope: 'estandar', days: 30, resources: ['ia'], expertType: 'senior', statedValue: null, counterparty: '', origin: 'estimado' };

const RESOURCE_KEYWORDS: Record<string, string[]> = { visita: ['visita'], ia: ['ia', 'inteligencia'], apoyo: ['apoyo'], viajes: ['desplaz', 'viaje'], software: ['software'] };

/** Lee las variables de un texto «Campo: valor»; lo que falte se completa con la estimación por defecto. */
export function extractFromText(t: Tariffs, text: string | null): Extracted {
  const fallback = DEFAULT_EXTRACTED;
  if (!text) return fallback;
  const field = (label: string) => new RegExp(`^\\s*${label}\\s*:\\s*(.+)$`, 'im').exec(fold(text))?.[1]?.trim();
  const original = (label: string) => new RegExp(`^\\s*${label}\\s*:\\s*(.+)$`, 'im').exec(text.normalize('NFC'))?.[1]?.trim();
  const scopeText = field('alcance'); const daysText = field('tiempo'); const resourcesText = field('recursos');
  const typeText = field('tipo de perito'); const valueText = field('valor propuesto');

  const scope = t.scopes.find((s) => scopeText?.includes(fold(s.label)))?.id;
  const days = daysText ? parseInt(daysText.replace(/\D+/g, ' ').trim().split(' ')[0], 10) : NaN;
  const type = [...t.expertTypes].reverse().find((x) => typeText?.includes(fold(x.label)) || typeText?.includes(fold(x.id)))?.id;
  const resources = resourcesText ? t.resources.filter((r) => (RESOURCE_KEYWORDS[r.id] ?? [fold(r.label)]).some((k) => resourcesText.includes(k))).map((r) => r.id) : null;
  const stated = valueText ? parseInt(valueText.replace(/\D/g, ''), 10) : NaN;
  const found = [scope, Number.isFinite(days) ? days : undefined, type, resources].some(Boolean);
  return {
    scope: scope ?? fallback.scope,
    days: Number.isFinite(days) ? Math.min(t.maxDays, Math.max(t.minDays, days)) : fallback.days,
    resources: resources ?? fallback.resources,
    expertType: type ?? fallback.expertType,
    statedValue: Number.isFinite(stated) && stated > 0 ? stated : null,
    counterparty: original('contraparte') ?? '',
    origin: found ? 'documento' : 'estimado',
  };
}

export interface Need { group: 'Documental' | 'Técnica' | 'Operativa'; title: string; detail: string; priority: 'Alta' | 'Media' }

const DISCIPLINE_NEEDS: Record<string, Need[]> = {
  financiero: [
    { group: 'Documental', title: 'Libros contables y extractos bancarios del periodo', detail: 'Base para el análisis contable y de responsabilidad.', priority: 'Alta' },
    { group: 'Documental', title: 'Declaraciones tributarias y soportes', detail: 'Conciliación con la información contable.', priority: 'Media' },
    { group: 'Técnica', title: 'Reconstrucción de flujos y conciliaciones', detail: 'Identificar diferencias y su origen.', priority: 'Alta' },
  ],
  contable: [
    { group: 'Documental', title: 'Estados financieros de los últimos 3 años', detail: 'Soporte para el análisis o valoración.', priority: 'Alta' },
    { group: 'Técnica', title: 'Metodología aplicable (flujo de caja descontado, comparables o costo)', detail: 'Definir el método de valoración o cuantificación.', priority: 'Media' },
  ],
};
const RESOURCE_NEEDS: Record<string, Need> = {
  visita: { group: 'Operativa', title: 'Visita técnica programada', detail: 'Coordinar acceso, fecha y acompañamiento de las partes.', priority: 'Alta' },
  ia: { group: 'Técnica', title: 'Análisis asistido con IA de la información', detail: 'Procesar y contrastar los documentos del caso.', priority: 'Media' },
  apoyo: { group: 'Operativa', title: 'Equipo de apoyo asignado', detail: 'Analistas para depuración y cálculos de soporte.', priority: 'Media' },
  viajes: { group: 'Operativa', title: 'Logística de desplazamientos', detail: 'Presupuesto y agenda de viajes del perito.', priority: 'Media' },
  software: { group: 'Técnica', title: 'Licencias de software especializado', detail: 'Modelación y cálculo del dictamen.', priority: 'Media' },
};

/** Necesidades del dictamen derivadas de la disciplina del caso y de las variables de la calculadora. */
export function deriveNeeds(t: Tariffs, discipline: string | null, vars: Variables): Need[] {
  const expert = t.expertTypes.find((x) => x.id === vars.expertType) ?? t.expertTypes[0];
  const scope = t.scopes.find((x) => x.id === vars.scope) ?? t.scopes[0];
  const needs: Need[] = [
    ...(DISCIPLINE_NEEDS[discipline ?? ''] ?? [{ group: 'Documental', title: 'Expediente completo del caso', detail: 'Documentos base para el análisis.', priority: 'Alta' } as Need]),
    ...vars.resources.flatMap((id) => (RESOURCE_NEEDS[id] ? [RESOURCE_NEEDS[id]] : [])),
    { group: 'Operativa', title: `Perito tipo ${expert.label}`, detail: `${expert.detail}${discipline ? `, con especialidad en ${discipline}` : ''}.`, priority: 'Alta' },
    { group: 'Operativa', title: `Plan de trabajo a ${vars.days} días hábiles`, detail: 'Con entregas parciales al 25%, 40% y 100% y auditoría con IA.', priority: vars.days > 40 ? 'Alta' : 'Media' },
  ];
  if (scope.factor >= 1.9) needs.push({ group: 'Técnica', title: `Alcance ${scope.label.toLowerCase()}: cuestionario de aclaraciones`, detail: 'Delimitar los asuntos a resolver con las partes antes de iniciar.', priority: 'Media' });
  return needs;
}

/** Tipo de perito que corresponde a unos años de experiencia (mismos rangos de la tarifa). */
export const expertTypeOfYears = (years: number): string => (years < 6 ? 'junior' : years <= 12 ? 'senior' : years <= 17 ? 'especialista' : 'lider');
export const normalizeParty = (name: string) =>
  fold(name).replace(/\b(s\.?a\.?s?\.?|ltda\.?|s\.?l\.?|e\.?u\.?)\b/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
