/**
 * Cronograma del dictamen: Revisión del caso → Periferia del dictamen (reunión con gerencia) →
 * Entrega parcial 1 (25 %) → parcial 2 (40 %) → parcial 3 (100 %, dictamen final).
 */
export const MILESTONE_STEPS = [
  { step: 'review', kind: 'self', title: 'Revisión del caso', percent: 0 },
  { step: 'periferia', kind: 'meeting', title: 'Periferia del dictamen', percent: 0 },
  { step: 'parcial_1', kind: 'partial', title: 'Entrega parcial 1', percent: 25 },
  { step: 'parcial_2', kind: 'partial', title: 'Entrega parcial 2', percent: 40 },
  { step: 'parcial_3', kind: 'final', title: 'Entrega parcial 3 · Dictamen final', percent: 100 },
] as const;
