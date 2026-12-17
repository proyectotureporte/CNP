import { NextResponse } from 'next/server';

/** Cierra toda sesión (maestro y cuentas de usuario): una sola identidad por navegador. */
export async function POST() {
  const response = NextResponse.json({ success: true });
  response.cookies.delete('admin-token');
  response.cookies.delete('crm-token');
  return response;
}
