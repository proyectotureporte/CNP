import { randomInt } from 'crypto';
import { query, queryOne } from '@/lib/db/pool';
import { crmUser } from '@/lib/db';
import { comparePassword, hashPassword } from '@/lib/auth/passwords';
import { sendPasswordResetCodeEmail } from '@/lib/email';
import { documentsMatch } from '@/lib/auth/documentMatch';

const CODE_TTL_MINUTES = 15;
const MAX_CODE_ATTEMPTS = 5;
const MAX_REQUESTS_PER_HOUR = 3;


/** Cédula o NIT que la cuenta tiene registrado (perito, cliente empresa); null si no hay ninguno. */
async function registeredDocument(userId: string): Promise<string | null> {
  const row = await queryOne<{ doc: string | null }>(
    `SELECT NULLIF(COALESCE(
        (SELECT NULLIF(regexp_replace(e.tax_id, '\\D', '', 'g'), '') FROM expert e WHERE e.user_id = u.id),
        (SELECT NULLIF(regexp_replace(r.cedula, '\\D', '', 'g'), '') FROM registro_peritus r WHERE r.user_id = u.id),
        (SELECT NULLIF(regexp_replace(co.nit, '\\D', '', 'g'), '')
           FROM crm_client c JOIN company co ON lower(co.name) = lower(c.company)
           WHERE c.id = u.client_id AND co.nit IS NOT NULL LIMIT 1)
     ), '') AS doc
     FROM crm_user u WHERE u.id = $1`,
    [userId],
  );
  return row?.doc ?? null;
}


/**
 * Paso 1. Nunca revela si la cuenta existe: siempre «parece» que se envió. Solo envía el código si
 * el correo existe y, cuando la cuenta tiene cédula/NIT registrado, este coincide.
 */
export async function requestPasswordReset(email: string, document: string): Promise<void> {
  const user = await crmUser.getUserByEmail(email.trim().toLowerCase());
  if (!user) return;

  const registered = await registeredDocument(user._id);
  if (registered && !documentsMatch(registered, document)) return;

  const recent = await queryOne<{ n: number }>(
    `SELECT count(*)::int AS n FROM password_reset_code WHERE user_id = $1 AND created_at > now() - interval '1 hour'`,
    [user._id],
  );
  if ((recent?.n ?? 0) >= MAX_REQUESTS_PER_HOUR) return;

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const codeHash = await hashPassword(code);
  await query(
    `UPDATE password_reset_code SET used_at = now() WHERE user_id = $1 AND used_at IS NULL`,
    [user._id],
  );
  await query(
    `INSERT INTO password_reset_code (user_id, code_hash, expires_at)
     VALUES ($1, $2, now() + ($3 || ' minutes')::interval)`,
    [user._id, codeHash, String(CODE_TTL_MINUTES)],
  );
  await sendPasswordResetCodeEmail({ to: user.email ?? email, name: user.displayName, code });
}

export type ConfirmResult = 'ok' | 'invalid' | 'weak';

/** Paso 2. Valida el código (5 intentos, 15 minutos, un solo uso) y fija la contraseña nueva. */
export async function confirmPasswordReset(email: string, code: string, newPassword: string): Promise<ConfirmResult> {
  if (newPassword.length < 8) return 'weak';
  const user = await crmUser.getUserByEmail(email.trim().toLowerCase());
  if (!user) return 'invalid';

  const row = await queryOne<{ id: string; codeHash: string; attempts: number }>(
    `SELECT id, code_hash AS "codeHash", attempts FROM password_reset_code
     WHERE user_id = $1 AND used_at IS NULL AND expires_at > now()
     ORDER BY created_at DESC LIMIT 1`,
    [user._id],
  );
  if (!row || row.attempts >= MAX_CODE_ATTEMPTS) return 'invalid';

  const ok = await comparePassword(code.trim(), row.codeHash);
  if (!ok) {
    await query(`UPDATE password_reset_code SET attempts = attempts + 1 WHERE id = $1`, [row.id]);
    return 'invalid';
  }

  await query(`UPDATE password_reset_code SET used_at = now() WHERE id = $1`, [row.id]);
  await crmUser.setUserPassword(user._id, await hashPassword(newPassword), false);
  return 'ok';
}
