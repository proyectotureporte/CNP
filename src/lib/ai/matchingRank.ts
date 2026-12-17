import { isAiConfigured } from './milestoneReview';

// Matching IA: Claude reordena y justifica los peritos candidatos de un caso. Solo recibe datos profesionales del
// perito y datos no identificables del caso (título, disciplina, ciudad, despacho, prioridad): nunca cliente ni descripción.
// Sin ANTHROPIC_API_KEY (o si la llamada falla) el panel muestra la puntuación por reglas.

export interface RankCase { title: string; discipline: string | null; city: string | null; court: string | null; priority: string }
export interface RankCandidate {
  userId: string; name: string; specialization: string | null; experience: number | null; city: string | null;
  availability: string; rating: string; interested: boolean; baseScore: number; concerns: string[];
}
export interface RankResult { userId: string; score: number; reason: string }

const cache = new Map<string, { at: number; value: RankResult[] }>();
const TTL = 10 * 60 * 1000;

export async function rankExpertsWithAi(caseId: string, c: RankCase, candidates: RankCandidate[]): Promise<RankResult[] | null> {
  if (!isAiConfigured() || candidates.length === 0) return null;
  const key = `${caseId}|${candidates.map((x) => `${x.userId}:${x.baseScore}:${x.interested}:${x.availability}`).join(',')}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  try {
    const prompt = `Eres el coordinador de peritos de un centro de pruebas periciales en Colombia. Ordena a los candidatos para este caso y justifica cada puesto en UNA frase breve en español.

Caso: ${c.title}
Disciplina: ${c.discipline ?? 'sin definir'} · Ciudad: ${c.city ?? 'sin definir'} · Despacho: ${c.court ?? 'sin definir'} · Prioridad: ${c.priority}

Candidatos (JSON):
${JSON.stringify(candidates.map((x) => ({ userId: x.userId, nombre: x.name, especialidad: x.specialization, anios: x.experience, ciudad: x.city, disponibilidad: x.availability, calificacion: x.rating, mostroInteres: x.interested, puntajeBase: x.baseScore, observaciones: x.concerns })))}

Criterios: disciplina e idoneidad (lo más importante), disponibilidad real, calificación de Gerencia, cercanía y si mostró interés. Responde SOLO un arreglo JSON, sin texto adicional, con un objeto por candidato: [{"userId":"...","score":0-100,"reason":"..."}] ordenado de mejor a peor.`;
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY as string, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 900, messages: [{ role: 'user', content: prompt }] }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) return null;
    const body = await res.json() as { content?: Array<{ type: string; text?: string }> };
    const text = (body.content ?? []).filter((p) => p.type === 'text').map((p) => p.text ?? '').join('');
    const json = /\[[\s\S]*\]/.exec(text)?.[0];
    if (!json) return null;
    const known = new Set(candidates.map((x) => x.userId));
    const parsed = (JSON.parse(json) as Array<{ userId?: unknown; score?: unknown; reason?: unknown }>)
      .filter((r) => typeof r.userId === 'string' && known.has(r.userId))
      .map((r) => ({ userId: r.userId as string, score: Math.max(0, Math.min(100, Math.round(Number(r.score) || 0))), reason: String(r.reason ?? '').slice(0, 220) }));
    if (parsed.length === 0) return null;
    cache.set(key, { at: Date.now(), value: parsed });
    return parsed;
  } catch (error) {
    console.error('[matching] ranking con IA falló:', error);
    return null;
  }
}
