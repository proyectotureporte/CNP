import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { requireCaseAccess } from '@/lib/auth/caseAccess';

/** Gerencia registra el enlace de los anexos del dictamen que el cliente verá junto a su descarga. */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireCaseAccess(request, id);
  if (access.response) return access.response;
  if (!access.actor.allRoles && access.actor.role !== 'junta') {
    return NextResponse.json({ success: false, error: 'Solo Gerencia puede registrar el enlace de anexos' }, { status: 403 });
  }
  const body = await request.json().catch(() => ({})) as { url?: string };
  const url = String(body.url ?? '').trim();
  if (url && !/^https:\/\/[^\s]+$/i.test(url)) {
    return NextResponse.json({ success: false, error: 'Use un enlace https válido' }, { status: 400 });
  }
  await query(`UPDATE cases SET dictamen_annex_url = $2 WHERE id = $1`, [id, url || null]);
  return NextResponse.json({ success: true, data: { url: url || null } });
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireCaseAccess(request, id);
  if (access.response) return access.response;
  if (!access.actor.allRoles && access.actor.role !== 'junta') return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
  const rows = await query<{ url: string | null }>(`SELECT dictamen_annex_url AS url FROM cases WHERE id = $1`, [id]);
  return NextResponse.json({ success: true, data: { url: rows[0]?.url ?? null } });
}
