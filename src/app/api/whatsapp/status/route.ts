import { NextRequest, NextResponse } from 'next/server';
import { guardRole } from '@/lib/auth/guard';
import { canUseWhatsappInbox } from '@/lib/auth/permissions';
import { instanceForBrand, isWhatsappConfigured, type WhatsappBrand } from '@/lib/whatsapp';

export type LineState = 'open' | 'connecting' | 'close' | 'unconfigured' | 'unknown';

async function stateOf(brand: WhatsappBrand): Promise<LineState> {
  if (!isWhatsappConfigured()) return 'unconfigured';
  const url = process.env.EVOLUTION_API_URL!.replace(/\/$/, '');
  try {
    const res = await fetch(`${url}/instance/connectionState/${encodeURIComponent(instanceForBrand(brand))}`, {
      headers: { apikey: process.env.EVOLUTION_API_KEY! },
      signal: AbortSignal.timeout(6_000),
      cache: 'no-store',
    });
    // Instancia inexistente en Evolution = línea no conectada.
    if (res.status === 404) return 'close';
    if (!res.ok) return 'unknown';
    const data = await res.json();
    const state = String(data?.instance?.state ?? data?.state ?? '').toLowerCase();
    if (state === 'open' || state === 'connecting' || state === 'close') return state;
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

/** Estado de conexión de cada número de WhatsApp (CNP y Peritus) en Evolution API. */
export async function GET(request: NextRequest) {
  const stop = guardRole(request, canUseWhatsappInbox);
  if (stop) return stop;
  const [CNP, Peritus] = await Promise.all([stateOf('CNP'), stateOf('Peritus')]);
  return NextResponse.json({ success: true, data: { CNP, Peritus } });
}
