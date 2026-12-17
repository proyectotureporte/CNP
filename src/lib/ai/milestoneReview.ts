import { query, queryOne, newId } from '@/lib/db/pool';
import { getOfficePreviewPdf, isOfficeDocument } from '@/lib/files/officePreview';

/**
 * Auditoría y contradictamen con IA (Claude) integrados en la plataforma. La clave se configura
 * en el servidor con ANTHROPIC_API_KEY (opcional ANTHROPIC_MODEL). Sin clave el botón del auditor
 * muestra «IA no configurada» y el resultado queda registrado como `unconfigured`.
 */
const DEFAULT_MODEL = 'claude-sonnet-5-5';
const MAX_DOC_BYTES = 30 * 1024 * 1024;
const ALLOWED_ASSET_HOSTS = new Set(['cdn.sanity.io']);

export type ReviewKind = 'audit' | 'counter';
interface Finding { severity: 'alta' | 'media' | 'baja'; section: string; issue: string; recommendation: string }
interface ReviewOutput { verdict: 'ok' | 'observaciones'; summary: string; findings: Finding[] }

export const isAiConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

const SYSTEM = `Eres un auditor pericial senior del Centro Nacional de Pruebas (Colombia). Revisas dictámenes periciales financieros, contables y económicos que se presentarán en procesos judiciales o arbitrales.
Responde SIEMPRE en español y SOLO con un objeto JSON válido, sin texto adicional ni bloques de código, con esta forma:
{"verdict":"ok"|"observaciones","summary":"resumen ejecutivo de 3 a 6 líneas","findings":[{"severity":"alta"|"media"|"baja","section":"sección o página","issue":"qué está mal o es débil","recommendation":"cómo corregirlo"}]}
Usa "ok" únicamente si no hay hallazgos de severidad alta o media.`;

const PROMPTS: Record<ReviewKind, (ctx: { stage: string; percent: number; caseTitle: string }) => string> = {
  audit: ({ stage, percent, caseTitle }) =>
    `Audita la entrega «${stage}» (avance ${percent}% del dictamen) del caso «${caseTitle}». Verifica: coherencia y exactitud de cálculos y cifras, consistencia entre secciones, soporte documental y metodológico de cada conclusión, claridad y redacción técnica, cumplimiento de los requisitos de un dictamen pericial (objeto, fuentes, método, conclusiones, anexos), contradicciones internas y afirmaciones sin sustento.`,
  counter: ({ caseTitle }) =>
    `Realiza el CONTRADICTAMEN del dictamen final del caso «${caseTitle}»: actúa como el perito de la contraparte. Identifica los puntos más atacables (supuestos, metodología, fuentes, cálculos, conclusiones excesivas), las objeciones que se plantearían en audiencia y qué ajustes concretos debe hacer el perito para blindar el dictamen. Si las objeciones relevantes ya están cubiertas, el veredicto es "ok".`,
};

async function download(fileUrl: string): Promise<Buffer> {
  const res = await fetch(fileUrl);
  if (!res.ok) throw new Error('No se pudo leer el archivo de la entrega');
  return Buffer.from(await res.arrayBuffer());
}

async function loadDocument(fileUrl: string, fileName: string, mimeType: string, key: string): Promise<{ data: Buffer; mime: string }> {
  const url = new URL(fileUrl);
  if (url.protocol !== 'https:' || !ALLOWED_ASSET_HOSTS.has(url.hostname)) throw new Error('Origen de archivo no permitido');
  if (isOfficeDocument(fileName, mimeType)) {
    const pdf = await getOfficePreviewPdf({ cacheKey: key, fileName, fetchSource: () => download(fileUrl) });
    return { data: pdf, mime: 'application/pdf' };
  }
  return { data: await download(fileUrl), mime: mimeType || 'application/pdf' };
}

function parseOutput(text: string): ReviewOutput {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('La IA no devolvió un resultado interpretable');
  const raw = JSON.parse(text.slice(start, end + 1)) as Partial<ReviewOutput>;
  const findings = Array.isArray(raw.findings) ? raw.findings.slice(0, 40).map((f) => ({
    severity: (['alta', 'media', 'baja'] as const).includes(f?.severity as never) ? f.severity : 'media',
    section: String(f?.section ?? '').slice(0, 200),
    issue: String(f?.issue ?? '').slice(0, 2000),
    recommendation: String(f?.recommendation ?? '').slice(0, 2000),
  })) as Finding[] : [];
  const blocking = findings.some((f) => f.severity !== 'baja');
  return {
    verdict: raw.verdict === 'ok' && !blocking ? 'ok' : 'observaciones',
    summary: String(raw.summary ?? '').slice(0, 4000),
    findings,
  };
}

/**
 * Crea el registro de la revisión y la ejecuta en segundo plano; el panel del auditor consulta
 * el estado hasta que pasa de `pending` a `done`/`error`. Devuelve el id del registro.
 */
export async function startMilestoneReview(input: {
  caseId: string; milestoneId: string; kind: ReviewKind; version: number; userId: string | null;
}): Promise<{ id: string; status: 'pending' | 'unconfigured' }> {
  const id = newId();
  if (!isAiConfigured()) {
    await query(
      `INSERT INTO milestone_ai_review (id, milestone_id, case_id, kind, version, status, error, created_by_id)
       VALUES ($1,$2,$3,$4,$5,'unconfigured','IA no configurada: falta ANTHROPIC_API_KEY en el servidor.',$6)`,
      [id, input.milestoneId, input.caseId, input.kind, input.version, input.userId],
    );
    return { id, status: 'unconfigured' };
  }
  await query(
    `INSERT INTO milestone_ai_review (id, milestone_id, case_id, kind, version, status, created_by_id)
     VALUES ($1,$2,$3,$4,$5,'pending',$6)`,
    [id, input.milestoneId, input.caseId, input.kind, input.version, input.userId],
  );
  void runReview(id, input).catch((err) => console.error('[ai-review] fallo inesperado:', err));
  return { id, status: 'pending' };
}

async function runReview(id: string, input: { caseId: string; milestoneId: string; kind: ReviewKind }): Promise<void> {
  const model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
  try {
    const doc = await queryOne<{ fileUrl: string; fileName: string; mimeType: string; docId: string; step: string; title: string }>(
      `SELECT d.file_url AS "fileUrl", d.file_name AS "fileName", d.mime_type AS "mimeType", d.id AS "docId", m.step, c.title
       FROM case_document d JOIN case_milestone m ON m.id = d.milestone_id JOIN cases c ON c.id = d.case_id
       WHERE d.milestone_id = $1 AND d.file_url IS NOT NULL AND d.superseded_at IS NULL
       ORDER BY d.version DESC, d.created_at DESC LIMIT 1`,
      [input.milestoneId],
    );
    if (!doc) throw new Error('El perito aún no ha cargado el archivo de esta entrega.');

    const { data, mime } = await loadDocument(doc.fileUrl, doc.fileName, doc.mimeType, `ai:${doc.docId}:${doc.fileUrl}`);
    if (data.length > MAX_DOC_BYTES) throw new Error('El archivo supera el tamaño que la IA puede analizar (30 MB).');

    const stageInfo = ({ parcial_1: ['Entrega parcial 1', 25], parcial_2: ['Entrega parcial 2', 40], parcial_3: ['Entrega parcial 3 · Dictamen final', 100] } as Record<string, [string, number]>)[doc.step]
      ?? ['Entrega', 0];
    const prompt = PROMPTS[input.kind]({ stage: stageInfo[0], percent: stageInfo[1], caseTitle: doc.title });

    const block = mime === 'application/pdf'
      ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: data.toString('base64') } }
      : mime.startsWith('text/')
        ? { type: 'text', text: data.toString('utf8').slice(0, 400_000) }
        : null;
    if (!block) throw new Error('Formato no soportado para la auditoría con IA. El perito debe entregar PDF o Word.');

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY as string,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model, max_tokens: 6000, system: SYSTEM,
        messages: [{ role: 'user', content: [block, { type: 'text', text: prompt }] }],
      }),
      signal: AbortSignal.timeout(240_000),
    });
    const body = await res.json().catch(() => ({})) as { content?: Array<{ type: string; text?: string }>; error?: { message?: string } };
    if (!res.ok) throw new Error(body.error?.message || `La IA respondió con error ${res.status}`);
    const text = (body.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('');
    const out = parseOutput(text);

    await query(
      `UPDATE milestone_ai_review SET status='done', verdict=$2, summary=$3, findings=$4::jsonb, model=$5, error=NULL WHERE id=$1`,
      [id, out.verdict, out.summary, JSON.stringify(out.findings), model],
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    console.error('[ai-review] error:', message);
    await query(`UPDATE milestone_ai_review SET status='error', error=$2, model=$3 WHERE id=$1`, [id, message.slice(0, 500), model]);
  }
}
