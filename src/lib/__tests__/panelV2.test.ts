/**
 * Rediseño V2: roles, accesos por panel, plan de pagos 50/50, calculadora y reglas de coincidencia.
 * Ejecutar: npx tsx src/lib/__tests__/panelV2.test.ts
 */
import { DEFAULT_TARIFFS, calculateValue, deriveNeeds, extractFromText, normalizeParty, sanitizeTariffs, expertTypeOfYears } from '../investigation/calc';
import { buildPaymentPlan } from '../quotes/paymentPlan';
import { canAccessPanel, canManageUsers, canAccessFinances } from '../auth/permissions';
import { normalizeUserRole, ROLE_HOME, USER_ROLES } from '../types';
import { documentsMatch } from '../auth/documentMatch';
import { MILESTONE_STEPS } from '../cases/milestoneSteps';
import { CONSULT_TIERS, validSlots } from '../panel/constants';

let passed = 0; let failed = 0;
function assert(condition: boolean, message: string) {
  if (condition) { passed++; console.log(`PASS: ${message}`); } else { failed++; console.error(`FAIL: ${message}`); }
}

// ── Roles ──
assert(!(USER_ROLES as readonly string[]).includes('perito_interno'), 'perito_interno ya no es un rol vigente');
assert(normalizeUserRole('perito_interno') === 'perito' && normalizeUserRole('financiero') === 'perito', 'los roles históricos de perito se normalizan a perito');
assert(normalizeUserRole('admin') === 'admin' && normalizeUserRole('administrativo') === 'administrativo', 'admin (maestro) y administrativo son roles distintos');
assert(ROLE_HOME.perito === '/panel/perito' && ROLE_HOME.junta === '/panel/gerencia' && ROLE_HOME.comercial_juridico === '/crm', 'cada rol tiene su panel de entrada');

// ── Acceso a paneles ──
assert(canAccessPanel('perito', '/panel/perito'), 'el perito entra a su panel');
assert(!canAccessPanel('perito', '/panel/auditor') && !canAccessPanel('perito', '/panel/gerencia'), 'el perito no entra a otros paneles');
assert(!canAccessPanel('cliente', '/panel/administrativo') && canAccessPanel('cliente', '/panel/abogado'), 'el cliente solo entra al Panel Abogado');
assert(canAccessPanel('junta', '/panel/investigacion') && canAccessPanel('comercial_juridico', '/panel/investigacion') && canAccessPanel('administrativo', '/panel/investigacion') && !canAccessPanel('auditor', '/panel/investigacion'), 'investigación: gerencia y comercial');
assert(canAccessPanel('admin', '/panel/auditor', true), 'el maestro (allRoles) entra a todos los paneles');
assert(!canAccessPanel('perito', '/panel/perito-falso'), 'una ruta parecida no hereda acceso');
assert(canManageUsers('administrativo') && !canManageUsers('perito'), 'administrativo crea cuentas; el perito no');
assert(canAccessFinances('administrativo') && canAccessFinances('junta') && !canAccessFinances('comercial_juridico'), 'finanzas: administrativo y gerencia');

// ── Plan de pagos ──
const nuevo = buildPaymentPlan(10_000_001, { firstPaymentDate: 'a', lastPaymentDate: 'b' }, null);
assert(nuevo.length === 2 && nuevo[0].percentage === 50 && nuevo[1].percentage === 50, 'cotización nueva: entrada 50% + saldo 50%');
assert(nuevo[0].amount + nuevo[1].amount === 10_000_001, 'las dos cuotas suman el valor final sin perder pesos');
const historico = buildPaymentPlan(10_000_001, { firstPaymentDate: 'a', secondPaymentDate: 'c', lastPaymentDate: 'b' }, null, true);
assert(historico.length === 3 && historico.map((p) => p.percentage).join() === '50,25,25' && historico.reduce((n, p) => n + p.amount, 0) === 10_000_001, 'esquema histórico 50/25/25 intacto');

// ── Calculadora ──
const base = calculateValue(DEFAULT_TARIFFS, { scope: 'estandar', days: 30, resources: ['visita', 'ia'], expertType: 'senior' });
assert(base.fees === 6_000_000 && base.scoped === 8_400_000 && base.resources === 2_000_000, 'honorarios, alcance y recursos del prototipo');
assert(base.total === 11_440_000, `total redondeado a 10.000 (${base.total})`);
const ex = extractFromText(DEFAULT_TARIFFS, 'Alcance: Amplio\nTiempo: 45 días hábiles\nRecursos: visita técnica, desplazamientos\nTipo de perito: Especialista\nValor propuesto: $ 41.000.000\nContraparte: Logística Pacífico');
assert(ex.scope === 'amplio' && ex.days === 45 && ex.expertType === 'especialista' && ex.origin === 'documento', 'lee alcance, tiempo y tipo de perito del documento');
assert(ex.resources.includes('visita') && ex.resources.includes('viajes') && ex.statedValue === 41_000_000 && ex.counterparty === 'Logística Pacífico', 'lee recursos, valor y contraparte');
assert(extractFromText(DEFAULT_TARIFFS, 'sin variables').origin === 'estimado', 'sin variables usa la estimación por defecto');
assert(extractFromText(DEFAULT_TARIFFS, 'Tiempo: 500 días').days === DEFAULT_TARIFFS.maxDays, 'el tiempo se limita al máximo configurado');
assert(sanitizeTariffs({ managementFee: 9, scopes: [] }).managementFee === DEFAULT_TARIFFS.managementFee, 'tarifas inválidas vuelven al valor por defecto');
assert(sanitizeTariffs({ managementFee: 0.2 }).managementFee === 0.2, 'tarifas válidas se respetan');
assert(deriveNeeds(DEFAULT_TARIFFS, 'financiero', { scope: 'integral', days: 50, resources: ['visita'], expertType: 'lider' }).some((n) => n.title.includes('cuestionario')), 'alcance integral agrega el cuestionario de aclaraciones');
assert(expertTypeOfYears(3) === 'junior' && expertTypeOfYears(12) === 'senior' && expertTypeOfYears(17) === 'especialista' && expertTypeOfYears(30) === 'lider', 'tipo de perito por años');

// ── Conflicto de intereses y verificación de identidad ──
assert(normalizeParty('Constructora Andina Ltda.') === normalizeParty('CONSTRUCTORA ANDINA'), 'el nombre se compara sin sufijos societarios ni tildes');
assert(normalizeParty('Logística Pacífico S.A.S.') === 'logistica pacifico', 'tildes y S.A.S. se ignoran');
assert(documentsMatch('900123456-7', '900123456') && documentsMatch('900123456', '9001234567') && !documentsMatch('900123456', '900123457'), 'el NIT coincide con o sin dígito de verificación');
assert(!documentsMatch('1020304050', '') && !documentsMatch('1020304050', '12'), 'documento vacío o corto nunca coincide');

// ── Cronograma ──
assert(MILESTONE_STEPS.map((s) => s.percent).join() === '0,0,25,40,100', 'hitos: revisión, periferia, 25%, 40% y 100%');

// ── Complementos del panel: Oportunidades, Disponibilidad, Mensajes y Servicios CNP ──
assert(canAccessPanel('perito', '/panel/oportunidades') && canAccessPanel('perito', '/panel/disponibilidad') && canAccessPanel('perito', '/panel/mensajes') && canAccessPanel('perito', '/panel/documentos'), 'el perito entra a Oportunidades, Disponibilidad, Mensajes y Documentos');
assert(!canAccessPanel('perito', '/panel/servicios') && !canAccessPanel('perito', '/panel/matching') && !canAccessPanel('perito', '/panel/solicitudes'), 'el perito no entra a Servicios CNP, Matching ni Solicitudes');
assert(canAccessPanel('cliente', '/panel/servicios') && canAccessPanel('abogado', '/panel/servicios') && canAccessPanel('cliente', '/panel/mensajes') && !canAccessPanel('abogado', '/panel/mensajes'), 'cliente y abogado usan Servicios CNP; solo el cliente escribe mensajes');
assert(!canAccessPanel('cliente', '/panel/oportunidades') && !canAccessPanel('cliente', '/panel/disponibilidad'), 'el cliente no ve oportunidades ni disponibilidad de peritos');
assert(canAccessPanel('comercial_juridico', '/panel/matching') && canAccessPanel('comercial_juridico', '/panel/mensajes') && canAccessPanel('junta', '/panel/solicitudes') && canAccessPanel('administrativo', '/panel/solicitudes') && !canAccessPanel('auditor', '/panel/solicitudes'), 'equipo de CNP: matching, mensajes y solicitudes');
assert(validSlots(['0-0', '4-8', '0-0']).join() === '0-0,4-8', 'horario: celdas válidas sin duplicados');
assert(validSlots(['5-0', '0-9', 'x', '-1-2', 3, null]).length === 0 && validSlots('no es lista').length === 0, 'horario: celdas fuera de rango o mal formadas se descartan');
assert(CONSULT_TIERS.express.price === 180000 && CONSULT_TIERS.especializada.price === 320000, 'consultas con experto: tarifas del prototipo');
assert(canAccessPanel('cliente', '/panel/empresa') && !canAccessPanel('abogado', '/panel/empresa') && !canAccessPanel('perito', '/panel/empresa'), 'Usuarios de empresa: solo el cliente');
assert(canAccessPanel('cliente', '/panel/entregables') && canAccessPanel('abogado', '/panel/entregables') && !canAccessPanel('perito', '/panel/entregables'), 'Entregables: cliente y abogado');
assert((['perito', 'auditor', 'cliente', 'abogado', 'administrativo', 'junta', 'comercial_juridico'] as const).every(r => canAccessPanel(r, '/panel/perfil')), 'Mi Perfil: todos los perfiles');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
