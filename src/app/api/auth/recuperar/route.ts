import { NextRequest, NextResponse } from 'next/server';
import { allowAttempt, clientIp } from '@/lib/auth/rateLimit';
import { confirmPasswordReset, requestPasswordReset } from '@/lib/auth/passwordReset';

/**
 * Recuperación de contraseña con verificación de identidad.
 *   { paso: 'solicitar', email, documento }          → envía un código de 6 dígitos al correo
 *   { paso: 'confirmar', email, codigo, password }   → valida el código y cambia la contraseña
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const ip = clientIp(request);
    const email = String(body.email ?? '').trim().toLowerCase();
    if (!email) return NextResponse.json({ success: false, error: 'Correo requerido' }, { status: 400 });

    if (!allowAttempt(`reset:${ip}`, 20, 60 * 60 * 1000) || !allowAttempt(`reset:${email}`, 12, 60 * 60 * 1000)) {
      return NextResponse.json({ success: false, error: 'Demasiados intentos. Espera un rato.' }, { status: 429 });
    }

    if (body.paso === 'solicitar') {
      await requestPasswordReset(email, String(body.documento ?? ''));
      // Misma respuesta exista o no la cuenta.
      return NextResponse.json({ success: true });
    }

    if (body.paso === 'confirmar') {
      const result = await confirmPasswordReset(email, String(body.codigo ?? ''), String(body.password ?? ''));
      if (result === 'weak') {
        return NextResponse.json({ success: false, error: 'La contraseña debe tener al menos 8 caracteres.' }, { status: 400 });
      }
      if (result !== 'ok') {
        return NextResponse.json({ success: false, error: 'El código no es válido o venció.' }, { status: 400 });
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: 'Paso no válido' }, { status: 400 });
  } catch (err) {
    console.error('[auth/recuperar] error:', err);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
