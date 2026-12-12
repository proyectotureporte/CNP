import { NextRequest, NextResponse } from 'next/server';
import { whatsappEvent } from '@/lib/db';
import { guardRole } from '@/lib/auth/guard';
import { canUseWhatsappInbox } from '@/lib/auth/permissions';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const stop = guardRole(request, canUseWhatsappInbox);
    if (stop) return stop;
    const { id } = await params;
    return NextResponse.json({ success: true, data: await whatsappEvent.listLeadEvents(id) });
  } catch (err) {
    console.error('[whatsapp/leads/id/events] GET error:', err);
    return NextResponse.json({ success: false, error: 'Error obteniendo eventos' }, { status: 500 });
  }
}
