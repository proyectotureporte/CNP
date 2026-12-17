import { NextRequest, NextResponse } from 'next/server';
import { quote } from '@/lib/db';
import { requireCaseAccess } from '@/lib/auth/caseAccess';
import { proxyStoredAsset } from '@/lib/files/proxyStoredAsset';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const file = await quote.getQuoteAssetRow(id);
  if (!file) return NextResponse.json({ success: false, error: 'Cotización no encontrada' }, { status: 404 });
  const access = await requireCaseAccess(request, file.caseId);
  if (access.response) return access.response;
  if (!access.actor.allRoles && !['comercial_juridico', 'cliente', 'junta', 'administrativo'].includes(access.actor.role)) {
    return NextResponse.json({ success: false, error: 'Cotización no encontrada' }, { status: 404 });
  }
  if (access.actor.role === 'cliente' && file.status === 'borrador') {
    return NextResponse.json({ success: false, error: 'Cotización no encontrada' }, { status: 404 });
  }
  return proxyStoredAsset(file, { inline: request.nextUrl.searchParams.get('inline') === '1' });
}
