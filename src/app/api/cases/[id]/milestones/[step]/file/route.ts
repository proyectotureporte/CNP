import { NextRequest, NextResponse } from 'next/server';
import { caseDocument } from '@/lib/db';
import { requireCaseAccess, actorUserReference } from '@/lib/auth/caseAccess';
import { MILESTONE_STEPS, listMilestones, type MilestoneStep } from '@/lib/cases/milestones';
import { uploadFile } from '@/lib/sanity/assets';
import { validateDocumentFiles } from '@/lib/files/uploadLimits';

/** El perito adjunta el archivo de la entrega del hito (queda versionado en el expediente). */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string; step: string }> }) {
  try {
    const { id, step } = await params;
    const access = await requireCaseAccess(request, id);
    if (access.response) return access.response;
    if (!access.actor.allRoles && access.actor.role !== 'perito') {
      return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    }
    const def = MILESTONE_STEPS.find((s) => s.step === step);
    if (!def || (def.kind !== 'partial' && def.kind !== 'final')) {
      return NextResponse.json({ success: false, error: 'Este hito no recibe archivos' }, { status: 400 });
    }
    const milestone = (await listMilestones(id)).find((m) => m.step === (step as MilestoneStep));
    if (!milestone || (milestone.status !== 'ready' && milestone.status !== 'changes')) {
      return NextResponse.json({ success: false, error: 'El hito no admite entregas en este momento' }, { status: 409 });
    }

    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ success: false, error: 'Archivo requerido' }, { status: 400 });
    }
    const invalid = validateDocumentFiles([file]);
    if (invalid) return NextResponse.json({ success: false, error: invalid }, { status: 400 });

    const version = milestone.status === 'changes' ? milestone.version + 1 : 1;
    const asset = await uploadFile(Buffer.from(await file.arrayBuffer()), file.name, file.type || 'application/octet-stream');
    const saved = await caseDocument.createCaseDocument({
      caseId: id,
      category: def.kind === 'final' ? 'dictamen' : 'informe_preliminar',
      status: 'recibido',
      fileName: file.name, fileSize: file.size, mimeType: file.type || 'application/octet-stream',
      fileUrl: asset.url, fileAssetId: asset.assetId, version,
      isVisibleToClient: false,
      description: `${def.title} · v${version}`,
      uploadedById: actorUserReference(access.actor), uploadedByName: access.actor.displayName,
      reviewStatus: 'pendiente_revision',
      milestoneId: milestone.id,
    });
    return NextResponse.json({ success: true, data: saved }, { status: 201 });
  } catch (error) {
    console.error('[milestones] file error:', error);
    return NextResponse.json({ success: false, error: 'Error subiendo la entrega' }, { status: 500 });
  }
}
