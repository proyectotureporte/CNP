import type { LeadStatus, WhatsappLead, WhatsappLeadEvent } from '@/lib/types';

export type Brand = 'CNP' | 'Peritus';
export type Stage = 'calificados' | 'en_cotizacion' | 'descartados';

export interface BrandCounts {
  chats: number;
  unread: number;
  calificados: number;
  en_cotizacion: number;
  descartados: number;
}
export type Counts = Record<Brand, BrandCounts>;

export interface InboxLead extends Omit<WhatsappLead, '_type' | 'documents'> {
  documents?: Array<{ fileName: string; mimeType: string; fileUrl?: string }>;
  lastMessage?: { content: string; direction: 'incoming' | 'outgoing'; sender: 'client' | 'ai' | 'agent'; timestamp: string } | null;
}

export interface Advisor { _id: string; displayName: string }

/** Colores por marca tomados de los frames del diseño. */
export const BRAND_THEME: Record<Brand, { accent: string; soft: string; ink: string; tile: string; badgeIdle: string }> = {
  Peritus: { accent: '#1565C0', soft: '#E8F0FB', ink: '#0F3B85', tile: '#1565C0', badgeIdle: '#8A9E9F' },
  CNP: { accent: '#0D1F4E', soft: '#EAEEF6', ink: '#0D1F4E', tile: '#0D1F4E', badgeIdle: '#8A9E9F' },
};
export const IDLE_TILE = '#B0C2C2';

export function stageOf(status: LeadStatus): Stage {
  if (status === 'descartado') return 'descartados';
  if (status === 'en_cotizacion') return 'en_cotizacion';
  return 'calificados';
}

export const STAGE_LABEL: Record<Stage, string> = {
  calificados: 'Calificados',
  en_cotizacion: 'En cotización',
  descartados: 'Descartados',
};

export const STAGE_SUMMARY: Record<Stage, [string, string]> = {
  calificados: ['lead calificado', 'leads calificados'],
  en_cotizacion: ['lead en cotización', 'leads en cotización'],
  descartados: ['lead descartado', 'leads descartados'],
};

/** Texto de la píldora de estado de la conversación. */
export function statusChipLabel(status: LeadStatus): string {
  switch (status) {
    case 'descartado': return 'Descartado';
    case 'en_cotizacion': return 'En cotización';
    case 'convertido': return 'Cliente en CRM';
    case 'nuevo': return 'Lead nuevo';
    case 'en_conversacion': return 'En conversación';
    default: return 'Lead calificado';
  }
}

export function initials(name: string | null | undefined, fallback = '?'): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  // Nombre + primer apellido: con cuatro o más palabras (dos nombres) el apellido es la tercera.
  return (parts[0][0] + (parts.length >= 4 ? parts[2][0] : parts[1][0])).toUpperCase();
}

/** "Yuly Restrepo" → "Yuly R." */
export function shortName(name: string | null | undefined): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Agente';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
}

/** +57 312 448 9021 */
export function formatPhone(raw: string | null | undefined): string {
  const d = (raw || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('57')) return `+57 ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}`;
  if (d.length === 10) return `+57 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
  return raw ? (raw.startsWith('+') ? raw : `+${d}`) : '';
}

const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function startOfDay(d: Date) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
export function sameDay(a: Date, b: Date) { return startOfDay(a) === startOfDay(b); }

/** Hora del listado: "10:22" si es hoy, "ayer" si fue ayer, "5 jun" en otro caso. */
export function listTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  if (sameDay(d, now)) return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  const diff = Math.round((startOfDay(now) - startOfDay(d)) / 86400000);
  if (diff === 1) return 'ayer';
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** "9:58 a. m." (sin cero inicial) */
export function clockTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const h = d.getHours();
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}

/** "4:12 p. m." */
function clockShort(d: Date): string {
  const h = d.getHours();
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}

/** Separador de día: "Hoy" / "Ayer" / "5 de junio". */
export function dayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (sameDay(d, now)) return 'Hoy';
  const diff = Math.round((startOfDay(now) - startOfDay(d)) / 86400000);
  if (diff === 1) return 'Ayer';
  return `${d.getDate()} de ${MONTHS_LONG[d.getMonth()]}${d.getFullYear() !== now.getFullYear() ? ` de ${d.getFullYear()}` : ''}`;
}

/** Pie de "Conversación iniciada en …": hora si es hoy, "5 jun" si no. */
export function startedLabel(iso: string): string {
  const d = new Date(iso);
  return sameDay(d, new Date()) ? clockTime(iso) : `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** Autor de nota: "ayer, 4:12 p. m." */
export function noteStamp(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diff = Math.round((startOfDay(now) - startOfDay(d)) / 86400000);
  const day = diff === 0 ? 'hoy' : diff === 1 ? 'ayer' : `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  return `${day}, ${clockShort(d)}`;
}

export function leadDisplayName(l: Pick<InboxLead, 'name' | 'phone'>): string {
  return l.name?.trim() || formatPhone(l.phone) || 'Sin nombre';
}

/** Versión corta para pantallas pequeñas: nombre + primer apellido ("Andrés Alberto Sánchez Lara" → "Andrés Sánchez"). */
export function shortLeadName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return parts.join(' ');
  return `${parts[0]} ${parts.length >= 4 ? parts[2] : parts[1]}`;
}

/** Motivo de descarte tal como se muestra: sin prefijo "Motivo:", sin punto final y con mayúscula inicial. */
export function discardLabel(reason: string | null | undefined): string {
  const clean = (reason || '').replace(/^motivo:\s*/i, '').replace(/\.+$/, '').trim() || 'Descartado por el asesor';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function leadService(l: Pick<InboxLead, 'service' | 'motive'>): string {
  return (l.service || l.motive || '').trim();
}

export type LineState = 'open' | 'connecting' | 'close' | 'unconfigured' | 'unknown';
export type LineStates = Record<Brand, LineState>;

const STATUS_EVENT_LABEL: Record<string, string> = {
  descartado: 'Descartados',
  en_cotizacion: 'En cotización',
  completado: 'Calificados',
  convertido: 'Cliente en CRM',
  nuevo: 'Lead nuevo',
  en_conversacion: 'En conversación',
};

/** Texto de un evento de la conversación (sin la hora; la agrega quien lo pinta). */
export function eventText(ev: WhatsappLeadEvent): string {
  const actor = ev.actorName || 'Un asesor';
  switch (ev.kind) {
    case 'assigned':
      return !ev.detail || ev.detail === ev.actorName ? `${actor} tomó la conversación` : `${actor} asignó la conversación a ${ev.detail}`;
    case 'unassigned': return `${actor} quitó el asesor de la conversación`;
    case 'bot_paused': return `${actor} pausó el bot`;
    case 'bot_resumed': return `${actor} reanudó el bot`;
    case 'transferred': return `${actor} transfirió el lead a ${ev.detail}`;
    case 'status': return `${actor} movió el lead a ${STATUS_EVENT_LABEL[ev.detail || ''] || ev.detail}`;
    default: return actor;
  }
}
