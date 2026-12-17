import { NextResponse } from 'next/server';
import { webLead, query } from '@/lib/db';
import { verifyToken } from '@/lib/auth/jwt';
import { cookies } from 'next/headers';

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get('crm-token')?.value;
  if (!token) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  const payload = await verifyToken(token).catch(() => null);
  if (!payload) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  if (!payload.allRoles && payload.role !== 'comercial_juridico') {
    return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 });
  }

  const leads = await webLead.listWebLeads();

  // Las solicitudes de cotización del sitio de PERITUS (tabla `cotizacion`, base compartida) se leen aquí:
  // reemplazan la antigua pantalla /portal/cotizaciones de PERITUS, que estaba protegida por una clave compartida.
  const quotes = await query<{ _id: string; _createdAt: string; nombre: string | null; email: string; telefono: string | null; mensaje: string }>(
    `SELECT id AS "_id", created_at AS "_createdAt", nombre, email, telefono,
       concat_ws(' · ', nullif(tipo_peritaje, ''), nullif(ciudad, ''), nullif(descripcion, '')) AS mensaje
     FROM cotizacion ORDER BY created_at DESC LIMIT 500`).catch((error) => { console.error('[web-form/list] cotizaciones de PERITUS:', error); return []; });
  const data = [
    ...leads,
    ...quotes.map((q) => ({ ...q, origen: 'cotizacion_peritus', estado: 'nuevo' })),
  ].sort((a, b) => new Date(b._createdAt).getTime() - new Date(a._createdAt).getTime());

  return NextResponse.json({ success: true, data });
}
