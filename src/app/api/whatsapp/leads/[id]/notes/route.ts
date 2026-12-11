import { NextRequest, NextResponse } from 'next/server';
import { whatsappNote } from '@/lib/db';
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
    return NextResponse.json({ success: true, data: await whatsappNote.listLeadNotes(id) });
  } catch (err) {
    console.error('[whatsapp/leads/id/notes] GET error:', err);
    return NextResponse.json({ success: false, error: 'Error obteniendo notas' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const stop = guardRole(request, canUseWhatsappInbox);
    if (stop) return stop;
    const { id } = await params;
    const { content } = await request.json();
    if (typeof content !== 'string' || !content.trim()) {
      return NextResponse.json({ success: false, error: 'La nota no puede estar vacía' }, { status: 400 });
    }
    const note = await whatsappNote.createLeadNote({
      leadId: id,
      authorId: request.headers.get('x-user-id'),
      authorName: request.headers.get('x-user-name') || 'Agente',
      content: content.trim().slice(0, 2000),
    });
    triggerEvent('whatsapp:lead', { id });
    return NextResponse.json({ success: true, data: note }, { status: 201 });
  } catch (err) {
    console.error('[whatsapp/leads/id/notes] POST error:', err);
    return NextResponse.json({ success: false, error: 'Error guardando la nota' }, { status: 500 });
  }
}
