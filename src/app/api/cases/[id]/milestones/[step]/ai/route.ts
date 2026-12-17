import { NextRequest, NextResponse } from 'next/server';
import { requireCaseAccess } from '@/lib/auth/caseAccess';
import { MILESTONE_STEPS, listMilestones, type MilestoneStep } from '@/lib/cases/milestones';
import { startMilestoneReview, isAiConfigured, type ReviewKind } from '@/lib/ai/milestoneReview';

/** El auditor lanza la auditoría (entregas 25/40/100) o el contradictamen (100) con IA. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string; step: string }> }) {
  try {
    const { id, step } = await params;
    const access = await requireCaseAccess(request, id);
    if (access.response) return access.response;
    if (!access.actor.allRoles && access.actor.role !== 'auditor') {
      return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    }
    const body = await request.json().catch(() => ({}));
    const kind: ReviewKind = body.kind === 'counter' ? 'counter' : 'audit';
    const def = MILESTONE_STEPS.find((s) => s.step === step);
    if (!def || (def.kind !== 'partial' && def.kind !== 'final') || (kind === 'counter' && def.kind !== 'final')) {
      return NextResponse.json({ success: false, error: 'Este hito no admite esa revisión' }, { status: 400 });
    }
    const milestone = (await listMilestones(id)).find((m) => m.step === (step as MilestoneStep));
    const allowed = kind === 'audit' ? ['in_review'] : ['counter'];
    if (!milestone || !allowed.includes(milestone.status)) {
      return NextResponse.json({ success: false, error: 'El hito no está en un estado que admita esta revisión' }, { status: 409 });
    }
    if (!isAiConfigured()) {
      return NextResponse.json({ success: false, error: 'IA no configurada', code: 'ai_unconfigured' }, { status: 503 });
    }
    const started = await startMilestoneReview({
      caseId: id, milestoneId: milestone.id, kind, version: milestone.version,
      userId: access.actor.userId === 'admin' ? null : access.actor.userId,
    });
    return NextResponse.json({ success: true, data: started }, { status: 202 });
  } catch (error) {
    console.error('[milestones] ai error:', error);
    return NextResponse.json({ success: false, error: 'Error iniciando la revisión con IA' }, { status: 500 });
  }
}

/** Estado del servicio de IA para pintar el botón («IA no configurada»). */
export async function GET() {
  return NextResponse.json({ success: true, data: { configured: isAiConfigured() } });
}
