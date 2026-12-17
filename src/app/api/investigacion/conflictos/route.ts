import { NextRequest, NextResponse } from 'next/server';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { findConflicts } from '@/lib/investigation/server';

export async function GET(request: NextRequest) {
  const actor = actorFromRequest(request);
  if (!actor || (!actor.allRoles && !['comercial_juridico', 'junta'].includes(actor.role))) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
  const q = request.nextUrl.searchParams;
  const data = await findConflicts(q.get('counterparty') ?? '', q.get('taxId'), q.get('caseId'));
  return NextResponse.json({ success: true, data });
}
