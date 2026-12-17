import { NextRequest, NextResponse } from 'next/server';
import { cases, expert } from '@/lib/db';
import { requireCaseAccess } from '@/lib/auth/caseAccess';
import { guardRole } from '@/lib/auth/guard';
import { canAssignExpert } from '@/lib/auth/permissions';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const stop = guardRole(request, canAssignExpert);
    if (stop) return stop;

    const { id } = await params;
    const access = await requireCaseAccess(request, id);
    if (access.response) return access.response;

    const caseData = await cases.getCaseById(id);
    if (!caseData) {
      return NextResponse.json({ success: false, error: 'Caso no encontrado' }, { status: 404 });
    }

    const [availableForDiscipline, associatedExperts] = await Promise.all([
      expert.listAvailableExpertsForDiscipline(caseData.discipline),
      expert.listAvailableExperts(),
    ]);
    const plantaIds = new Set(await expert.listStaffUserIds());
    const toOption = (item: (typeof availableForDiscipline)[number]) => ({
      userId: item.user!._id,
      displayName: item.user!.displayName,
      specialization: item.specialization || '',
      city: item.city || '',
      rating: item.rating || 0,
      disciplines: item.disciplines || [],
      brand: item.brand === 'Peritus' ? 'PERITUS' : 'CNP',
    });
    const withUser = availableForDiscipline.filter((item) => Boolean(item.user?._id));
    const externalExperts = withUser.filter((item) => !plantaIds.has(item.user!._id));
    const internalExperts = withUser.filter((item) => plantaIds.has(item.user!._id));

    return NextResponse.json({
      success: true,
      data: {
        // «interno» = peritos de planta de CNP; «external» = el resto. Ambos se asignan como el perito del caso.
        internal: internalExperts.map(toOption),
        external: externalExperts.map(toOption),
        associated: associatedExperts
          .filter((item) => Boolean(item.user?._id))
          .map((item) => ({
            userId: item.user!._id,
            displayName: item.user!.displayName,
            specialization: item.specialization || '',
            city: item.city || '',
            rating: item.rating || 0,
            disciplines: item.disciplines || [],
          })),
      },
    });
  } catch (error) {
    console.error('[assignment-options] GET error:', error);
    return NextResponse.json({ success: false, error: 'Error obteniendo peritos disponibles' }, { status: 500 });
  }
}
