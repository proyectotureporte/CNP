import { NextRequest, NextResponse } from 'next/server';
import { crmUser } from '@/lib/db';
import { comparePassword, hashPassword } from '@/lib/auth/passwords';
import { signToken, verifyToken } from '@/lib/auth/jwt';
import { allowAttempt, clientIp } from '@/lib/auth/rateLimit';

/** Cambio de contraseña del usuario con sesión (obligatorio tras una contraseña temporal). */
export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get('crm-token')?.value;
    const payload = token ? await verifyToken(token) : null;
    if (!payload || payload.sub === 'admin') {
      return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    }
    if (!allowAttempt(`chpw:${payload.sub}:${clientIp(request)}`, 10, 15 * 60 * 1000)) {
      return NextResponse.json({ success: false, error: 'Demasiados intentos. Espera unos minutos.' }, { status: 429 });
    }

    const { currentPassword, newPassword } = (await request.json().catch(() => ({}))) as {
      currentPassword?: string;
      newPassword?: string;
    };
    if (!currentPassword || !newPassword || newPassword.length < 8) {
      return NextResponse.json({ success: false, error: 'La contraseña nueva debe tener al menos 8 caracteres.' }, { status: 400 });
    }
    if (newPassword === currentPassword) {
      return NextResponse.json({ success: false, error: 'La contraseña nueva debe ser distinta de la actual.' }, { status: 400 });
    }

    const user = await crmUser.getUserById(payload.sub);
    const full = user ? await crmUser.getUserByEmail(user.email ?? '') : null;
    if (!full || !(await comparePassword(currentPassword, full.passwordHash))) {
      return NextResponse.json({ success: false, error: 'La contraseña actual no es correcta.' }, { status: 400 });
    }

    await crmUser.setUserPassword(payload.sub, await hashPassword(newPassword), false);

    // Sesión nueva sin la marca de contraseña temporal.
    const fresh = await signToken({
      sub: payload.sub,
      role: payload.role,
      displayName: payload.displayName,
      allRoles: payload.allRoles,
    });
    const response = NextResponse.json({ success: true });
    response.cookies.set('crm-token', fresh, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (err) {
    console.error('[auth/cambiar-contrasena] error:', err);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
