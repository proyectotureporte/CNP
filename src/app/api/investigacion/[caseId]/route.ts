import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { actorFromRequest } from '@/lib/auth/caseAccess';
import { uploadFile } from '@/lib/sanity/assets';
import { validateDocumentFiles } from '@/lib/files/uploadLimits';
import { calculateValue, deriveNeeds, extractFromText, DEFAULT_EXTRACTED, type Extracted, type Variables } from '@/lib/investigation/calc';
import { findConflicts, getTariffs, recommendExperts } from '@/lib/investigation/server';
import { extractVariablesWithAi } from '@/lib/ai/investigationExtract';

const ROLES = ['comercial_juridico', 'junta', 'administrativo'];
const TEXT_FILE = /\.(txt|md|csv)$/i;

function guard(request: NextRequest) {
  const actor = actorFromRequest(request);
  if (!actor || (!actor.allRoles && !ROLES.includes(actor.role))) return { actor: null, response: NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 }) };
  return { actor, response: null };
}

interface Row {
  fileName: string | null; fileSize: number | null; updatedAt: string; extracted: Extracted | null; calc: Variables | null;
  counterparty: string | null; discipline: string | null; caseCode: string; title: string; taxId: string | null;
}

async function load(caseId: string): Promise<Row | null> {
  return queryOne<Row>(
    `SELECT i.file_name AS "fileName", i.file_size AS "fileSize", i.updated_at AS "updatedAt", i.extracted, i.calc,
       COALESCE(i.counterparty, c.counterparty_name) AS counterparty, c.discipline::text AS discipline,
       c.case_code AS "caseCode", c.title, c.counterparty_tax_id AS "taxId"
     FROM cases c LEFT JOIN case_investigation i ON i.case_id = c.id WHERE c.id = $1`, [caseId]);
}

async function payload(caseId: string) {
  const row = await load(caseId);
  if (!row) return null;
  const tariffs = await getTariffs();
  const calc = row.calc;
  const required = tariffs.expertTypes.find((t) => t.id === (calc?.expertType ?? ''));
  const [conflicts, experts] = await Promise.all([
    row.counterparty || row.taxId ? findConflicts(row.counterparty ?? '', row.taxId, caseId) : Promise.resolve([]),
    calc ? recommendExperts(row.discipline, calc.expertType, required?.label ?? calc.expertType) : Promise.resolve([]),
  ]);
  return {
    case: { id: caseId, code: row.caseCode, title: row.title, discipline: row.discipline },
    file: row.fileName ? { name: row.fileName, size: row.fileSize, updatedAt: row.updatedAt } : null,
    extracted: row.extracted, calc, counterparty: row.counterparty ?? '', counterpartyTaxId: row.taxId ?? '',
    tariffs,
    result: calc ? calculateValue(tariffs, calc) : null,
    needs: calc ? deriveNeeds(tariffs, row.discipline, calc) : [],
    experts, conflicts,
  };
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const g = guard(request); if (g.response) return g.response;
    const data = await payload((await params).caseId);
    if (!data) return NextResponse.json({ success: false, error: 'Caso no encontrado' }, { status: 404 });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('[investigacion] GET error:', error);
    return NextResponse.json({ success: false, error: 'Error cargando la investigación' }, { status: 500 });
  }
}

/** Sube el documento del caso y extrae las variables (texto «Campo: valor» o, si hay IA, PDF/Word). */
export async function POST(request: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const g = guard(request); if (g.response) return g.response;
    const { caseId } = await params;
    if (!(await load(caseId))) return NextResponse.json({ success: false, error: 'Caso no encontrado' }, { status: 404 });
    const file = (await request.formData()).get('file');
    if (!(file instanceof File) || file.size === 0) return NextResponse.json({ success: false, error: 'Archivo requerido' }, { status: 400 });
    const invalid = validateDocumentFiles([file]);
    if (invalid) return NextResponse.json({ success: false, error: invalid }, { status: 400 });

    const buffer = Buffer.from(await file.arrayBuffer());
    const tariffs = await getTariffs();
    let extracted: Extracted = DEFAULT_EXTRACTED;
    if (TEXT_FILE.test(file.name)) extracted = extractFromText(tariffs, buffer.toString('utf8'));
    else extracted = (await extractVariablesWithAi(tariffs, buffer, file.name, file.type)) ?? DEFAULT_EXTRACTED;

    const asset = await uploadFile(buffer, file.name, file.type || 'application/octet-stream');
    const vars = { scope: extracted.scope, days: extracted.days, resources: extracted.resources, expertType: extracted.expertType };
    await query(
      `INSERT INTO case_investigation (case_id, file_url, file_asset_id, file_name, mime_type, file_size, extracted, calc, counterparty, updated_by_id, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10, now())
       ON CONFLICT (case_id) DO UPDATE SET file_url=$2, file_asset_id=$3, file_name=$4, mime_type=$5, file_size=$6, extracted=$7::jsonb, calc=$8::jsonb,
         counterparty=COALESCE(NULLIF($9,''), case_investigation.counterparty), updated_by_id=$10, updated_at=now()`,
      [caseId, asset.url, asset.assetId, file.name, file.type || null, file.size, JSON.stringify(extracted), JSON.stringify(vars), extracted.counterparty, g.actor!.userId === 'admin' ? null : g.actor!.userId]);
    if (extracted.counterparty) await query(`UPDATE cases SET counterparty_name = $2 WHERE id = $1 AND counterparty_name IS NULL`, [caseId, extracted.counterparty]);
    return NextResponse.json({ success: true, data: await payload(caseId) }, { status: 201 });
  } catch (error) {
    console.error('[investigacion] POST error:', error);
    return NextResponse.json({ success: false, error: 'Error procesando el documento' }, { status: 500 });
  }
}

/** Guarda lo que el equipo ajusta en la calculadora y la contraparte del caso. */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const g = guard(request); if (g.response) return g.response;
    const { caseId } = await params;
    const body = await request.json().catch(() => ({})) as { calc?: Variables; counterparty?: string; counterpartyTaxId?: string };
    const tariffs = await getTariffs();
    const userId = g.actor!.userId === 'admin' ? null : g.actor!.userId;
    if (body.calc) {
      const c = body.calc;
      const clean: Variables = {
        scope: tariffs.scopes.some((s) => s.id === c.scope) ? c.scope : tariffs.scopes[0].id,
        expertType: tariffs.expertTypes.some((s) => s.id === c.expertType) ? c.expertType : tariffs.expertTypes[0].id,
        days: Math.min(tariffs.maxDays, Math.max(tariffs.minDays, Math.round(Number(c.days) || tariffs.minDays))),
        resources: (Array.isArray(c.resources) ? c.resources : []).filter((id) => tariffs.resources.some((r) => r.id === id)),
      };
      await query(
        `INSERT INTO case_investigation (case_id, calc, updated_by_id, updated_at) VALUES ($1,$2::jsonb,$3,now())
         ON CONFLICT (case_id) DO UPDATE SET calc=$2::jsonb, updated_by_id=$3, updated_at=now()`, [caseId, JSON.stringify(clean), userId]);
    }
    if (body.counterparty !== undefined || body.counterpartyTaxId !== undefined) {
      const name = String(body.counterparty ?? '').trim().slice(0, 200) || null;
      const tax = String(body.counterpartyTaxId ?? '').trim().slice(0, 40) || null;
      await query(`UPDATE cases SET counterparty_name = $2, counterparty_tax_id = $3 WHERE id = $1`, [caseId, name, tax]);
      await query(
        `INSERT INTO case_investigation (case_id, counterparty, updated_by_id, updated_at) VALUES ($1,$2,$3,now())
         ON CONFLICT (case_id) DO UPDATE SET counterparty=$2, updated_by_id=$3, updated_at=now()`, [caseId, name, userId]);
    }
    const data = await payload(caseId);
    if (!data) return NextResponse.json({ success: false, error: 'Caso no encontrado' }, { status: 404 });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('[investigacion] PUT error:', error);
    return NextResponse.json({ success: false, error: 'Error guardando' }, { status: 500 });
  }
}
