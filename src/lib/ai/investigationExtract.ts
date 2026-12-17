import { getOfficePreviewPdf, isOfficeDocument } from '@/lib/files/officePreview';
import { extractFromText, type Extracted, type Tariffs } from '@/lib/investigation/calc';
import { isAiConfigured } from './milestoneReview';

/**
 * Lee las variables del documento del caso (PDF o Word) con IA cuando está configurada.
 * Devuelve null si no hay IA o si la lectura falla: el panel usa entonces la estimación por defecto.
 */
export async function extractVariablesWithAi(t: Tariffs, buffer: Buffer, fileName: string, mimeType: string): Promise<Extracted | null> {
  if (!isAiConfigured()) return null;
  try {
    let data = buffer; let mime = mimeType || 'application/pdf';
    if (isOfficeDocument(fileName, mimeType)) {
      data = await getOfficePreviewPdf({ cacheKey: `inv:${fileName}:${buffer.length}`, fileName, fetchSource: async () => buffer });
      mime = 'application/pdf';
    }
    if (mime !== 'application/pdf') return null;
    const prompt = `Del documento extrae las variables del dictamen y responde SOLO con las líneas siguientes (una por línea, sin nada más):
Alcance: ${t.scopes.map((s) => s.label).join(' | ')}
Tiempo: <número> días hábiles
Recursos: lista separada por comas con ${t.resources.map((r) => r.label.toLowerCase()).join(' | ')}
Tipo de perito: ${t.expertTypes.map((s) => s.label).join(' | ')}
Valor propuesto: $ <monto>
Contraparte: <nombre de la contraparte del proceso>
Si un dato no aparece, omite esa línea.`;
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY as string, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 600,
        messages: [{ role: 'user', content: [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: data.toString('base64') } }, { type: 'text', text: prompt }] }],
      }),
      signal: AbortSignal.timeout(90_000),
    });
    if (!res.ok) return null;
    const body = await res.json() as { content?: Array<{ type: string; text?: string }> };
    const text = (body.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('\n');
    return extractFromText(t, text);
  } catch (error) {
    console.error('[investigacion] extracción con IA falló:', error);
    return null;
  }
}
