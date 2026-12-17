import { NextRequest, NextResponse } from 'next/server';
import { companyDocument } from '@/lib/db';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { proxyStoredAsset } from '@/lib/files/proxyStoredAsset';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const actor = actorFromRequest(request);
  if (!actor) return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
  const { id } = await params;
  const file = await companyDocument.getAssetRow(id);
  if (!file) return NextResponse.json({ success: false, error: 'Documento no encontrado' }, { status: 404 });
  return proxyStoredAsset(file, { inline: request.nextUrl.searchParams.get('inline') === '1' });
}
