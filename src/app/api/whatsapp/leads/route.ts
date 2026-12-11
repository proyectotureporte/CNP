import { NextRequest, NextResponse } from 'next/server';
import { whatsappLead } from '@/lib/db';
import { guardRole } from '@/lib/auth/guard';
import { canUseWhatsappInbox } from '@/lib/auth/permissions';

const STAGES = ['calificados', 'en_cotizacion', 'descartados'] as const;

export async function GET(request: NextRequest) {
  try {
    const stop = guardRole(request, canUseWhatsappInbox);
    if (stop) return stop;
    const search = request.nextUrl.searchParams.get('search') || '';
    const brand = request.nextUrl.searchParams.get('brand') || '';
    const status = request.nextUrl.searchParams.get('status') || '';
    const stageParam = request.nextUrl.searchParams.get('stage') || '';
    const stage = (STAGES as readonly string[]).includes(stageParam)
      ? (stageParam as (typeof STAGES)[number])
      : '';

    const [leads, counts] = await Promise.all([
      whatsappLead.listWhatsappLeads(brand, status, search.trim(), stage),
      whatsappLead.countWhatsappLeadsByBrand(),
    ]);

    return NextResponse.json({ success: true, data: leads, counts });
  } catch (err) {
    console.error('[whatsapp/leads] GET error:', err);
    return NextResponse.json({ success: false, error: 'Error obteniendo leads' }, { status: 500 });
  }
}
