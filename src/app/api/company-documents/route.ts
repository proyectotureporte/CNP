import { NextRequest, NextResponse } from 'next/server';
import { companyDocument } from '@/lib/db';
import { COMPANY_DOC_KINDS, COMPANY_DOC_LABELS, type CompanyDocKind } from '@/lib/db/companyDocument';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { uploadFile } from '@/lib/sanity/assets';
import { validateDocumentFiles } from '@/lib/files/uploadLimits';

/** Documentos fijos de CNP (RUT, Cámara de Comercio vigente, certificación bancaria) que ve el cliente. */
export async function GET(request: NextRequest) {
  const actor = actorFromRequest(request);
  if (!actor) return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
  const current = await companyDocument.listCurrent();
  const data = COMPANY_DOC_KINDS.map((kind) => ({
    kind, label: COMPANY_DOC_LABELS[kind], document: current[kind],
    downloadUrl: current[kind] ? `/api/company-documents/${current[kind]!.id}/download` : null,
  }));
  const history = (await companyDocument.listHistory('camara_comercio')).map((d) => ({ ...d, downloadUrl: `/api/company-documents/${d.id}/download` }));
  return NextResponse.json({ success: true, data, history });
}

/** Solo Gerencia (y el maestro) cargan o reemplazan estos documentos; el anterior queda en histórico. */
export async function POST(request: NextRequest) {
  try {
    const actor = actorFromRequest(request);
    if (!actor) return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    if (!actor.allRoles && actor.role !== 'junta') {
      return NextResponse.json({ success: false, error: 'Solo Gerencia puede cargar estos documentos' }, { status: 403 });
    }
    const form = await request.formData();
    const kind = String(form.get('kind') || '') as CompanyDocKind;
    const file = form.get('file');
    if (!COMPANY_DOC_KINDS.includes(kind) || !(file instanceof File) || file.size === 0) {
      return NextResponse.json({ success: false, error: 'Indique el tipo de documento y el archivo' }, { status: 400 });
    }
    const invalid = validateDocumentFiles([file]);
    if (invalid) return NextResponse.json({ success: false, error: invalid }, { status: 400 });
    const asset = await uploadFile(Buffer.from(await file.arrayBuffer()), file.name, file.type || 'application/octet-stream');
    const period = kind === 'camara_comercio' ? new Date().toISOString().slice(0, 7) : null;
    const saved = await companyDocument.replaceCurrent({
      kind, period, fileUrl: asset.url, fileAssetId: asset.assetId, fileName: file.name,
      mimeType: file.type || 'application/octet-stream', fileSize: file.size,
      uploadedById: actor.userId === 'admin' ? null : actor.userId,
    });
    return NextResponse.json({ success: true, data: saved }, { status: 201 });
  } catch (error) {
    console.error('[company-documents] POST error:', error);
    return NextResponse.json({ success: false, error: 'Error cargando el documento' }, { status: 500 });
  }
}
