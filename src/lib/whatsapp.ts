// Envío de WhatsApp saliente por Evolution API. Cada marca tiene su propio
// número (instancia de Evolution): EVOLUTION_INSTANCE_CNP / EVOLUTION_INSTANCE_PERITUS.
// EVOLUTION_INSTANCE queda como instancia de respaldo (compatibilidad).
// Solo texto; no bloquea nunca la operación que lo invoca.

export type WhatsappBrand = 'CNP' | 'Peritus';

/** Instancia de Evolution (número de WhatsApp) que corresponde a la marca. */
export function instanceForBrand(brand?: WhatsappBrand | null): string {
  const fallback = process.env.EVOLUTION_INSTANCE || 'Peritus';
  if (brand === 'CNP') return process.env.EVOLUTION_INSTANCE_CNP || (process.env.EVOLUTION_INSTANCE_PERITUS ? 'CNP' : fallback);
  if (brand === 'Peritus') return process.env.EVOLUTION_INSTANCE_PERITUS || fallback;
  return fallback;
}

/** Marca a la que pertenece una instancia de Evolution (para webhooks entrantes). */
export function brandForInstance(instance?: string | null): WhatsappBrand | undefined {
  if (!instance) return undefined;
  const i = instance.trim().toLowerCase();
  if (i === (process.env.EVOLUTION_INSTANCE_CNP || 'cnp').toLowerCase()) return 'CNP';
  if (i === (process.env.EVOLUTION_INSTANCE_PERITUS || process.env.EVOLUTION_INSTANCE || 'peritus').toLowerCase()) return 'Peritus';
  return undefined;
}

/** Si la línea tiene un bot propio en n8n, a dónde reenviar el aviso de Evolution (EVOLUTION_FORWARD_CNP / EVOLUTION_FORWARD_PERITUS). */
export function forwardUrlForBrand(brand: WhatsappBrand): string | undefined {
  const v = brand === 'CNP' ? process.env.EVOLUTION_FORWARD_CNP : process.env.EVOLUTION_FORWARD_PERITUS;
  return v?.trim() || undefined;
}

function normalizeColombianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10 && digits.startsWith('3')) return `57${digits}`;
  if (digits.length === 12 && digits.startsWith('57')) return digits;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}

export function isWhatsappConfigured(): boolean {
  return Boolean(process.env.EVOLUTION_API_URL && process.env.EVOLUTION_API_KEY);
}

/**
 * Envía un texto por WhatsApp al número dado. Devuelve true si Evolution
 * aceptó el mensaje; false si no hay configuración, el número no es válido o
 * la API falló (el error queda en el log).
 */
export async function sendWhatsappText(rawPhone: string | null | undefined, text: string, brand?: WhatsappBrand | null): Promise<boolean> {
  if (!rawPhone || !isWhatsappConfigured()) return false;
  const number = normalizeColombianPhone(rawPhone);
  if (!number) return false;
  const url = process.env.EVOLUTION_API_URL!.replace(/\/$/, '');
  const instance = instanceForBrand(brand);
  try {
    const response = await fetch(`${url}/message/sendText/${instance}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: process.env.EVOLUTION_API_KEY! },
      body: JSON.stringify({ number, text }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      console.error('[whatsapp] Evolution API error:', response.status, await response.text().catch(() => ''));
      return false;
    }
    return true;
  } catch (err) {
    console.error('[whatsapp] Error enviando WhatsApp:', err);
    return false;
  }
}
