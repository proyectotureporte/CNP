const onlyDigits = (value: string | null | undefined) => (value ?? '').replace(/\D/g, '');

/** El NIT puede escribirse con o sin dígito de verificación. */
export function documentsMatch(stored: string, given: string): boolean {
  const a = onlyDigits(stored);
  const b = onlyDigits(given);
  if (a.length < 5 || b.length < 5) return false;
  if (a === b) return true;
  return (a.startsWith(b) && a.length - b.length === 1) || (b.startsWith(a) && b.length - a.length === 1);
}
