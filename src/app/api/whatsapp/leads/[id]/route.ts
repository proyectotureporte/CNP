import { NextRequest, NextResponse } from 'next/server';
import { whatsappLead } from '@/lib/db';
import { LEAD_STATUSES } from '@/lib/types';
import type { LeadStatus } from '@/lib/types';
import { triggerEvent } from '@/lib/realtime/server';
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
    const lead = await whatsappLead.getWhatsappLeadById(id);

    if (!lead) {
      return NextResponse.json({ success: false, error: 'Lead no encontrado' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: lead });
  } catch (err) {
    console.error('[whatsapp/leads/id] GET error:', err);
    return NextResponse.json({ success: false, error: 'Error obteniendo lead' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const stop = guardRole(request, canUseWhatsappInbox);
    if (stop) return stop;
    const { id } = await params;
    const body = await request.json();
    const { status, notes, unreadCount, assignedAdvisorId, botPaused, tags, discardReason, brand } = body;

    if (status !== undefined && !(LEAD_STATUSES as readonly string[]).includes(status)) {
      return NextResponse.json({ success: false, error: 'Etapa no válida' }, { status: 400 });
    }
    if (brand !== undefined && brand !== 'CNP' && brand !== 'Peritus') {
      return NextResponse.json({ success: false, error: 'Marca no válida' }, { status: 400 });
    }
    if (tags !== undefined && (!Array.isArray(tags) || tags.some((t: unknown) => typeof t !== 'string'))) {
      return NextResponse.json({ success: false, error: 'Etiquetas no válidas' }, { status: 400 });
    }

    const cleanTags = Array.isArray(tags)
      ? Array.from(new Set((tags as string[]).map((t) => t.trim()).filter(Boolean))).slice(0, 20)
      : undefined;

    const updated = await whatsappLead.updateWhatsappLead(id, {
      status: status as LeadStatus | undefined,
      notes,
      unreadCount,
      assignedAdvisorId: assignedAdvisorId === '' ? null : assignedAdvisorId,
      botPaused: typeof botPaused === 'boolean' ? botPaused : undefined,
      tags: cleanTags,
      brand,
      // Al descartar se guarda el motivo; al salir de "descartado" se limpia.
      discardReason: status === 'descartado'
        ? (typeof discardReason === 'string' && discardReason.trim() ? discardReason.trim() : 'Descartado por el asesor')
        : status
          ? null
          : undefined,
    });

    triggerEvent('whatsapp:lead', { id });

    return NextResponse.json({ success: true, data: updated });
  } catch (err) {
    console.error('[whatsapp/leads/id] PATCH error:', err);
    return NextResponse.json({ success: false, error: 'Error actualizando lead' }, { status: 500 });
  }
}
