import { randomBytes } from 'crypto';

/** Contraseña temporal de un solo uso (el usuario debe cambiarla al entrar). Sin caracteres ambiguos. */
export function tempPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = randomBytes(10);
  return `CNP${Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')}`;
}
