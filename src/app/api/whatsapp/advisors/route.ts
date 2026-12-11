import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { guardRole } from '@/lib/auth/guard';
import { canUseWhatsappInbox } from '@/lib/auth/permissions';

/** Asesores asignables a un lead: usuarios activos con acceso a la bandeja de WhatsApp. */
export async function GET(request: NextRequest) {
  try {
    const stop = guardRole(request, canUseWhatsappInbox);
    if (stop) return stop;
    const rows = await query<{ _id: string; displayName: string }>(
      `SELECT id AS "_id", display_name AS "displayName"
       FROM crm_user
       WHERE active = TRUE AND role::text IN ('comercial_juridico', 'admin')
       ORDER BY display_name ASC`,
    );
    return NextResponse.json({ success: true, data: rows });
  } catch (err) {
    console.error('[whatsapp/advisors] GET error:', err);
    return NextResponse.json({ success: false, error: 'Error obteniendo asesores' }, { status: 500 });
  }
}
