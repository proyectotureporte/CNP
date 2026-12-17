// Constantes y validaciones puras de los complementos del panel (sin acceso a la base de datos).

export const DAYS = 5;   // lunes a viernes
export const HOURS = 9;  // 8:00 … 17:00 (sin 13:00)

/** Celdas «día-hora» válidas del horario semanal, sin duplicados. */
export function validSlots(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out = new Set<string>();
  for (const item of raw) {
    const m = /^(\d)-(\d{1,2})$/.exec(String(item));
    if (m && Number(m[1]) < DAYS && Number(m[2]) < HOURS) out.add(`${Number(m[1])}-${Number(m[2])}`);
  }
  return [...out];
}


export const CONTACT_REASONS = ['Orientación sobre un servicio', 'Estado de una solicitud', 'Soporte con la plataforma', 'Otro asunto'] as const;
export const CONSULT_SPECIALTIES = ['Financiera y contable', 'Avalúos', 'Ingeniería y obra civil', 'Propiedad intelectual', 'Daños y perjuicios'] as const;
export const CONSULT_URGENCIES = ['Normal', 'Prioritaria'] as const;
/** Tarifas de las consultas, tal como las define el prototipo. */
export const CONSULT_TIERS = {
  express: { label: 'Consulta Express', price: 180000, duration: 'Respuesta escrita · 48 horas' },
  especializada: { label: 'Consulta Especializada', price: 320000, duration: 'Videollamada 45 min + resumen' },
} as const;

