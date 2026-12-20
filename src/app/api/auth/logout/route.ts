import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth/jwt';
import { CLIENT_PORTAL_PATH, isClientPortalUser } from '@/lib/auth/clientPortal';

/** Cierra toda sesión (maestro y cuentas de usuario): una sola identidad por navegador. Indica a qué acceso volver. */
export async function POST(request: NextRequest) {
  let redirect = '/login';
  const token = request.cookies.get('crm-token')?.value;
  const session = token ? await verifyToken(token).catch(() => null) : null;
  if (session && await isClientPortalUser(session.sub, session.role).catch(() => false)) redirect = CLIENT_PORTAL_PATH;
  const response = NextResponse.json({ success: true, redirect });
  response.cookies.delete('admin-token');
  response.cookies.delete('crm-token');
  return response;
}
