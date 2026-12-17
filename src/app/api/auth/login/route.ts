import { NextRequest, NextResponse } from 'next/server';
import { adminConfig, crmUser } from '@/lib/db';
import { comparePassword } from '@/lib/auth/passwords';
import { signToken } from '@/lib/auth/jwt';
import { allowAttempt, clearAttempts, clientIp } from '@/lib/auth/rateLimit';
import { normalizeUserRole, ROLE_HOME } from '@/lib/types';
import { hasAllRolesAccess } from '@/lib/auth/allRoles';

const SESSION_SECONDS = 60 * 60 * 24 * 7;
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

function setSessionCookie(response: NextResponse, name: 'crm-token' | 'admin-token', token: string) {
  response.cookies.set(name, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_SECONDS,
  });
}

/**
 * Inicio de sesión ÚNICO (correo + contraseña) para todos los perfiles: cada usuario entra directo a su
 * panel según su rol. `type: 'admin'` queda solo para el acceso maestro por contraseña (/admin/login).
 */
export async function POST(request: NextRequest) {
  try {
    let body: { email?: string; password?: string; type?: string };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Solicitud inválida' }, { status: 400 });
    }
    const password = body.password?.trim();
    if (!password) {
      return NextResponse.json({ success: false, error: 'Contraseña requerida' }, { status: 400 });
    }

    const ip = clientIp(request);

    // Acceso maestro por contraseña (solo la clave maestra; la clave secundaria fue retirada).
    if (body.type === 'admin') {
      if (!allowAttempt(`admin:${ip}`, MAX_ATTEMPTS, WINDOW_MS)) {
        return NextResponse.json({ success: false, error: 'Demasiados intentos. Espera unos minutos.' }, { status: 429 });
      }
      const config = await adminConfig.getAdminConfig();
      if (!config) {
        return NextResponse.json(
          { success: false, error: 'Sistema no inicializado. Ejecute /api/admin/init primero.' },
          { status: 500 },
        );
      }
      const isMaster = await comparePassword(password, config.masterPasswordHash);
      if (!isMaster) {
        return NextResponse.json({ success: false, error: 'Contraseña incorrecta' }, { status: 401 });
      }
      clearAttempts(`admin:${ip}`);
      const token = await signToken({ sub: 'admin', role: 'admin', displayName: 'Maestro' });
      const response = NextResponse.json({ success: true, data: { role: 'admin', displayName: 'Maestro', redirect: '/admin' } });
      setSessionCookie(response, 'admin-token', token);
      return response;
    }

    const email = body.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ success: false, error: 'Correo requerido' }, { status: 400 });
    }

    // Un mismo mensaje y tiempo para correo inexistente y contraseña errónea (no revela qué cuentas existen).
    if (!allowAttempt(`login:${email}`, MAX_ATTEMPTS, WINDOW_MS) || !allowAttempt(`loginip:${ip}`, MAX_ATTEMPTS * 4, WINDOW_MS)) {
      return NextResponse.json({ success: false, error: 'Demasiados intentos. Espera unos minutos.' }, { status: 429 });
    }

    const user = await crmUser.getUserByEmail(email);
    const valid = user ? await comparePassword(password, user.passwordHash) : false;
    if (!user || !valid) {
      return NextResponse.json({ success: false, error: 'Correo o contraseña incorrectos' }, { status: 401 });
    }

    const role = normalizeUserRole(user.role as string);
    if (!role) {
      return NextResponse.json(
        { success: false, error: 'La cuenta no tiene un perfil válido. Contacta al administrador.' },
        { status: 403 },
      );
    }

    clearAttempts(`login:${email}`);
    const allRoles = hasAllRolesAccess(user.email, role);
    const mustChangePassword = user.mustChangePassword === true;
    const token = await signToken({
      sub: user._id,
      role,
      displayName: user.displayName,
      allRoles,
      mustChangePassword,
    });

    const redirect = mustChangePassword ? '/cambiar-contrasena' : ROLE_HOME[role];
    const response = NextResponse.json({
      success: true,
      data: { role, displayName: user.displayName, userId: user._id, allRoles, mustChangePassword, redirect },
    });
    setSessionCookie(response, 'crm-token', token);
    return response;
  } catch (err) {
    console.error('[auth/login] Error no capturado:', err);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
