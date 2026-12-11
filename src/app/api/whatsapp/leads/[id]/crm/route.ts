import { NextRequest, NextResponse } from 'next/server';
import { whatsappLead, crmClient, query, queryOne } from '@/lib/db';
import { guardRole } from '@/lib/auth/guard';
import { canCreateClient } from '@/lib/auth/permissions';
import { triggerEvent } from '@/lib/realtime/server';

function phoneDigits(raw: string | null | undefined): string {
  return (raw || '').replace(/\D/g, '');
}

/**
 * "Crear en CRM": convierte el chat en cliente del CRM con los datos que ya
 * tiene el lead (nombre, teléfono, ciudad, servicio, etiquetas, resumen del
 * bot). La marca (CNP / Peritus) la elige el asesor; ambas marcas comparten el
 * mismo CRM. Si ya existe un cliente con ese teléfono en esa marca, se vincula
 * en lugar de duplicarlo.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const stop = guardRole(request, canCreateClient);
    if (stop) return stop;
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const brand = body?.brand;
    if (brand !== 'CNP' && brand !== 'Peritus') {
      return NextResponse.json({ success: false, error: 'Selecciona la marca (CNP o Peritus)' }, { status: 400 });
    }

    const lead = await whatsappLead.getWhatsappLeadById(id);
    if (!lead) {
      return NextResponse.json({ success: false, error: 'Lead no encontrado' }, { status: 404 });
    }
    if (lead.convertedClient?._id) {
      return NextResponse.json({
        success: true,
        data: { clientId: lead.convertedClient._id, existing: true, name: lead.convertedClient.name },
      });
    }

    const agentName = request.headers.get('x-user-name') || 'Sistema';
    const digits = phoneDigits(lead.phone);
    const last10 = digits.slice(-10);

    // ¿Ya existe un cliente con este teléfono en la marca elegida?
    let existing: { id: string; name: string } | null = null;
    if (last10.length === 10) {
      existing = await queryOne<{ id: string; name: string }>(
        `SELECT id, name FROM crm_client
         WHERE brand = $1::brand AND right(regexp_replace(coalesce(phone, ''), '\\D', '', 'g'), 10) = $2
         ORDER BY created_at ASC LIMIT 1`,
        [brand, last10],
      );
    }

    let clientId: string;
    let clientName: string;
    if (existing) {
      clientId = existing.id;
      clientName = existing.name;
    } else {
      const details = [
        'Creado desde el chat de WhatsApp.',
        lead.city ? `Ciudad: ${lead.city}` : null,
        lead.service || lead.motive ? `Servicio / motivo: ${lead.service || lead.motive}` : null,
        lead.tags && lead.tags.length > 0 ? `Etiquetas: ${lead.tags.join(', ')}` : null,
        lead.aiSummary ? `Resumen del bot: ${lead.aiSummary}` : null,
      ].filter(Boolean).join('\n');

      const created = await crmClient.createClient({
        brand,
        name: lead.name?.trim() || lead.phone || 'Sin nombre',
        email: '',
        phone: lead.phone || '',
        company: '',
        position: '',
        notes: details,
        status: 'prospecto',
        createdBy: agentName,
      });
      if (!created) {
        return NextResponse.json({ success: false, error: 'No se pudo crear el cliente' }, { status: 500 });
      }
      clientId = created._id;
      clientName = created.name;
    }

    await whatsappLead.updateWhatsappLead(id, { status: 'convertido', convertedClientId: clientId });
    // El lead heredado de otra línea queda atado al mismo cliente si hay chats duplicados del mismo teléfono.
    if (last10.length === 10) {
      await query(
        `UPDATE whatsapp_lead SET converted_client_id = $1, status = 'convertido'
         WHERE id <> $2 AND converted_client_id IS NULL AND status <> 'descartado'
           AND brand = $3::brand AND right(regexp_replace(coalesce(phone, ''), '\\D', '', 'g'), 10) = $4`,
        [clientId, id, brand, last10],
      );
    }

    triggerEvent('whatsapp:lead', { id, converted: true });
    triggerEvent('client:created', {});

    return NextResponse.json({ success: true, data: { clientId, name: clientName, existing: Boolean(existing) } }, { status: 201 });
  } catch (err) {
    console.error('[whatsapp/leads/id/crm] POST error:', err);
    return NextResponse.json({ success: false, error: 'Error creando el cliente en el CRM' }, { status: 500 });
  }
}
