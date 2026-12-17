import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne, crmUser } from '@/lib/db';
import { signToken } from '@/lib/auth/jwt';
import { allowAttempt, clientIp } from '@/lib/auth/rateLimit';
import { normalizeUserRole, ROLE_HOME } from '@/lib/types';
import { hasAllRolesAccess } from '@/lib/auth/allRoles';

/**
 * Puerta de peritus.com.co: PERITUS valida correo y contraseña del perito y deja en `login_handoff`
 * el hash de un código de un solo uso (60 s). Aquí se consume, se firma la sesión de CNP y se entra
 * directo al Panel de Perito. Solo sirve para el rol perito; el código nunca viaja en claro en la BD.
 */
export async function GET(request: NextRequest) {
  // Detrás del proxy, request.url trae el host interno (localhost:3000): el destino se arma con el dominio público.
  const origin = process.env.NODE_ENV === 'production'
    ? (process.env.NEXT_PUBLIC_APP_URL || 'https://cnp.com.co').replace(/\/$/, '')
    : request.nextUrl.origin;
  const fail = () => NextResponse.redirect(new URL('/login', origin));
  if (!allowAttempt(`handoff:${clientIp(request)}`, 20, 10 * 60 * 1000)) return fail();

  const code = request.nextUrl.searchParams.get('code') ?? '';
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(code)) return fail();
  const hash = createHash('sha256').update(code).digest('hex');

  // Consumo atómico: un código solo vale una vez.
  const row = await queryOne<{ userId: string }>(
    `UPDATE login_handoff SET used_at = now()
     WHERE code_hash = $1 AND used_at IS NULL AND expires_at > now() RETURNING user_id AS "userId"`, [hash]);
  query(`DELETE FROM login_handoff WHERE expires_at < now() - interval '1 day'`).catch(() => undefined);
  if (!row) return fail();

  const user = await crmUser.getUserById(row.userId);
  const role = user ? normalizeUserRole(user.role as string) : null;
  if (!user || !user.active || role !== 'perito') return fail();

  const token = await signToken({
    sub: user._id, role, displayName: user.displayName,
    allRoles: hasAllRolesAccess(user.email, role), mustChangePassword: user.mustChangePassword === true,
  });
  const response = NextResponse.redirect(new URL(user.mustChangePassword ? '/cambiar-contrasena' : ROLE_HOME[role], origin));
  response.cookies.set('crm-token', token, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
