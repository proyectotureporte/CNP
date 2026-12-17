// Limitador en memoria para el login y la recuperación de contraseña. CNP corre con UNA sola
// instancia de PM2 (el hub WebSocket vive en memoria), así que un Map por proceso es suficiente.

interface Bucket { count: number; resetAt: number }
const buckets = new Map<string, Bucket>();

/** Devuelve true si la clave todavía puede intentar. Cada llamada cuenta un intento. */
export function allowAttempt(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= max;
}

/** Borra los intentos de una clave (login correcto). */
export function clearAttempts(key: string): void {
  buckets.delete(key);
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return (forwarded?.split(',')[0] || request.headers.get('x-real-ip') || 'desconocida').trim();
}

// Limpieza periódica para que el Map no crezca sin límite.
const timer = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(key);
}, 10 * 60 * 1000);
if (typeof timer.unref === 'function') timer.unref();
