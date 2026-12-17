import { NextRequest, NextResponse } from 'next/server';
import { caseDocument, queryOne } from '@/lib/db';
import { requireCaseAccess } from '@/lib/auth/caseAccess';
import { proxyStoredAsset } from '@/lib/files/proxyStoredAsset';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const file = await caseDocument.getCaseDocumentAssetRow(id);
  if (!file) return NextResponse.json({ success: false, error: 'Documento no encontrado' }, { status: 404 });
  const access = await requireCaseAccess(request, file.caseId);
  if (access.response) return access.response;
  if (!access.actor.allRoles && !['comercial_juridico', 'junta', 'perito', 'cliente', 'abogado', 'auditor'].includes(access.actor.role)) {
    return NextResponse.json({ success: false, error: 'Documento no encontrado' }, { status: 404 });
  }
  if (['perito'].includes(access.actor.role) && file.category === 'comprobantes_pago') {
    return NextResponse.json({ success: false, error: 'Documento no encontrado' }, { status: 404 });
  }
  if (access.actor.role === 'cliente' || access.actor.role === 'abogado') {
    // El dictamen solo se descarga cuando gerencia lo aprobó y liberó.
    const released = file.category !== 'dictamen' || Boolean((await queryOne<{ ok: boolean }>(
      'SELECT dictamen_approved_at IS NOT NULL AS ok FROM cases WHERE id = $1', [file.caseId]))?.ok);
    if (!file.isVisibleToClient || !released) {
      return NextResponse.json({ success: false, error: 'Documento no encontrado' }, { status: 404 });
    }
  }
  return proxyStoredAsset(file, {
    inline: request.nextUrl.searchParams.get('inline') === '1',
    officePreviewKey: `document:${id}:${file.fileUrl ?? ''}`,
  });
}
