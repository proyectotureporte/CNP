import { SignJWT, jwtVerify } from 'jose';
import { normalizeUserRole, type UserRole } from '@/lib/types';

export interface JWTPayload {
  sub: string;
  role: UserRole;
  displayName: string;
  allRoles?: boolean;
  /** Contraseña temporal asignada por un administrador: solo puede abrir «cambiar contraseña». */
  mustChangePassword?: boolean;
}

function getSecret() {
  return new TextEncoder().encode(process.env.JWT_SECRET!);
}

export async function signToken(payload: JWTPayload, expiresIn = '7d'): Promise<string> {
  return new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime(expiresIn)
    .setIssuedAt()
    .sign(getSecret());
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    const role = normalizeUserRole(typeof payload.role === 'string' ? payload.role : null);
    if (!role || typeof payload.sub !== 'string' || typeof payload.displayName !== 'string') return null;
    return {
      sub: payload.sub,
      role,
      displayName: payload.displayName,
      // El rol admin ve y opera todo el sistema; también aplica a sesiones previas.
      allRoles: payload.allRoles === true || role === 'admin',
      mustChangePassword: payload.mustChangePassword === true,
    };
  } catch {
    return null;
  }
}
