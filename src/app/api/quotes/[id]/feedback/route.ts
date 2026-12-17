import { NextRequest, NextResponse } from 'next/server';
import { query, quote, cases } from '@/lib/db';
import { requireCaseAccess } from '@/lib/auth/caseAccess';
import { notifyUsersAndAdmins } from '@/lib/notify';
import { logCaseEvent } from '@/lib/sanity/logEvent';

/** «Sugerencias de cambios» del cliente sobre una propuesta enviada: llegan al comercial del caso. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const existing = await quote.getQuoteById(id) as (Awaited<ReturnType<typeof quote.getQuoteById>> & { case?: { _id: string } }) | null;
    const caseId = existing?.case?._id;
    if (!existing || !caseId) return NextResponse.json({ success: false, error: 'Propuesta no encontrada' }, { status: 404 });
    const access = await requireCaseAccess(request, caseId);
    if (access.response) return access.response;
    if (access.actor.role !== 'cliente' && !access.actor.allRoles) {
      return NextResponse.json({ success: false, error: 'Esta acción corresponde al cliente' }, { status: 403 });
    }
    if (existing.status !== 'enviada') {
      return NextResponse.json({ success: false, error: 'La propuesta ya no está abierta a cambios' }, { status: 409 });
    }
    const body = await request.json().catch(() => ({})) as { message?: string };
    const message = String(body.message ?? '').trim().slice(0, 4000);
    if (message.length < 5) return NextResponse.json({ success: false, error: 'Escriba sus sugerencias de cambio' }, { status: 400 });

    await query(
      `INSERT INTO quote_feedback (quote_id, case_id, author_id, message) VALUES ($1,$2,$3,$4)`,
      [id, caseId, access.actor.userId === 'admin' ? null : access.actor.userId, message],
    );
    await logCaseEvent({
      caseId, eventType: 'comment', title: 'Sugerencias del cliente a la propuesta',
      description: message, isVisibleToClient: true, userId: access.actor.userId, userName: access.actor.displayName,
    });
    const caseRow = await cases.getCaseById(caseId);
    notifyUsersAndAdmins({
      userIds: [caseRow?.commercial?._id, caseRow?.createdBy?._id],
      type: 'warning', priority: 'alta',
      title: `Sugerencias de cambio a la propuesta · ${caseRow?.caseCode ?? ''}`,
      message,
      linkUrl: `/crm/cases/${caseId}`,
    }).catch((err) => console.error('[quote:feedback] Error notificando:', err));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[quote:feedback] error:', error);
    return NextResponse.json({ success: false, error: 'Error enviando las sugerencias' }, { status: 500 });
  }
}
