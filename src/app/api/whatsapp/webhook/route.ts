import { NextRequest, NextResponse } from 'next/server';
import { whatsappLead, whatsappMessage } from '@/lib/db';
import { uploadFile } from '@/lib/sanity/assets';
import { triggerEvent } from '@/lib/realtime/server';
import { brandForInstance, type WhatsappBrand } from '@/lib/whatsapp';

/** Línea (número) que recibió el mensaje: `brand` explícita o derivada de la instancia de Evolution. */
function resolveBrand(body: { brand?: string; instance?: string }): WhatsappBrand | undefined {
  // `marca` lo usa el flujo antiguo de fin de semana; `brand` el flujo nuevo.
  const declared = String(body.brand ?? (body as { marca?: string }).marca ?? '').trim().toLowerCase();
  if (declared === 'cnp') return 'CNP';
  if (declared === 'peritus') return 'Peritus';
  return brandForInstance(body.instance);
}

// Public endpoint for n8n automation - protected by API key
export async function POST(request: NextRequest) {
  try {
    const webhookSecret = process.env.WHATSAPP_WEBHOOK_SECRET;
    const authHeader = request.headers.get('x-webhook-secret') || request.headers.get('authorization')?.replace('Bearer ', '');

    // Fail closed: un despliegue sin secreto nunca debe aceptar PII pública.
    if (!webhookSecret) {
      return NextResponse.json({ success: false, error: 'Webhook no configurado' }, { status: 503 });
    }
    if (authHeader !== webhookSecret) {
      return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const { type } = body;

    if (type === 'message') return handleMessage(body);
    if (type === 'complete') return handleComplete(body);
    if (type === 'document') return handleDocument(body);

    return NextResponse.json({ success: false, error: 'Tipo no válido' }, { status: 400 });
  } catch (err) {
    console.error('[whatsapp/webhook] Error:', err);
    return NextResponse.json({ success: false, error: 'Error procesando webhook' }, { status: 500 });
  }
}

async function handleMessage(body: {
  phone: string;
  content: string;
  direction: 'incoming' | 'outgoing';
  sender: 'client' | 'ai' | 'agent';
  brand?: string;
  instance?: string;
  pushName?: string;
}) {
  const { phone, content, direction, sender } = body;
  const lineBrand = resolveBrand(body);

  if (!phone || !content) {
    return NextResponse.json({ success: false, error: 'phone y content requeridos' }, { status: 400 });
  }

  const leadId = await whatsappLead.findOrCreateLeadByPhone(phone, lineBrand);

  // Nombre real del contacto (perfil de WhatsApp) mientras el lead no tenga uno; nunca pisa el que dio el cliente o editó un asesor.
  const profileName = typeof body.pushName === 'string' ? body.pushName.trim().slice(0, 120) : '';
  if (direction === 'incoming' && profileName) {
    const existing = await whatsappLead.getWhatsappLeadById(leadId);
    if (existing && !existing.name?.trim()) await whatsappLead.updateWhatsappLead(leadId, { name: profileName });
  }

  await whatsappMessage.createWhatsappMessage({
    leadId,
    direction,
    content,
    sender: sender || (direction === 'incoming' ? 'client' : 'ai'),
    timestamp: new Date().toISOString(),
  });

  if (direction === 'incoming') {
    await whatsappLead.touchLeadIncomingMessage(leadId);
  } else {
    await whatsappLead.setLeadLastMessageNow(leadId);
  }

  triggerEvent('whatsapp:message', {});

  // n8n consulta `botPaused` para no responder automáticamente cuando el asesor pausó el bot.
  const current = await whatsappLead.getWhatsappLeadById(leadId);
  return NextResponse.json({ success: true, leadId, botPaused: current?.botPaused === true }, { status: 201 });
}

async function handleComplete(body: {
  phone: string;
  nombre: string;
  ciudad: string;
  motivo: string;
  observacion: string;
  mensaje: string;
  servicio?: string;
  brand?: string;
  instance?: string;
}) {
  const { phone, nombre, ciudad, motivo, observacion, mensaje, servicio } = body;
  const lineBrand = resolveBrand(body);

  if (!phone) {
    return NextResponse.json({ success: false, error: 'phone requerido' }, { status: 400 });
  }

  const leadId = await whatsappLead.findOrCreateLeadByPhone(phone, lineBrand);

  const isCNP = observacion?.toLowerCase().includes('s') && observacion?.toLowerCase() !== 'no' && observacion?.toLowerCase() !== 'no aplica';
  // La línea que recibió el chat manda; el cálculo por observación solo aplica al flujo antiguo sin instancia.
  const brand = lineBrand ?? (isCNP ? 'CNP' : 'Peritus');
  const current = await whatsappLead.getWhatsappLeadById(leadId);
  // No retrocede un lead que ya está en cotización, convertido o descartado.
  const advance = !current || current.status === 'nuevo' || current.status === 'en_conversacion' || current.status === 'completado';

  await whatsappLead.updateWhatsappLead(leadId, {
    // Solo reemplaza el nombre si la conversación entregó uno (no borra el del perfil ni el editado por un asesor).
    name: nombre?.trim() ? nombre.trim() : undefined,
    city: ciudad || '',
    motive: motivo || '',
    brand,
    service: servicio || motivo || undefined,
    status: advance ? 'completado' : undefined,
    aiCompleted: true,
    aiSummary: mensaje || '',
    lastMessageAt: new Date().toISOString(),
  });

  triggerEvent('whatsapp:message', {});

  return NextResponse.json({ success: true, leadId, brand }, { status: 200 });
}

async function handleDocument(body: {
  phone: string;
  fileName: string;
  mimeType: string;
  fileBase64?: string;
  fileUrl?: string;
  brand?: string;
  instance?: string;
}) {
  const { phone, fileName, mimeType, fileBase64, fileUrl } = body;

  if (!phone || !fileName) {
    return NextResponse.json({ success: false, error: 'phone y fileName requeridos' }, { status: 400 });
  }

  const leadId = await whatsappLead.findOrCreateLeadByPhone(phone, resolveBrand(body));

  let buffer: Buffer | null = null;
  if (fileBase64) {
    buffer = Buffer.from(fileBase64, 'base64');
  } else if (fileUrl) {
    const response = await fetch(fileUrl);
    buffer = Buffer.from(await response.arrayBuffer());
  }

  if (buffer) {
    const asset = await uploadFile(buffer, fileName, mimeType || 'application/octet-stream');
    await whatsappLead.addLeadDocument({
      leadId,
      fileUrl: asset.url,
      fileAssetId: asset.assetId,
      fileName,
      mimeType: mimeType || 'application/octet-stream',
      fileSize: asset.size,
    });
  }

  await whatsappMessage.createWhatsappMessage({
    leadId,
    direction: 'incoming',
    content: `Documento enviado: ${fileName}`,
    sender: 'client',
    timestamp: new Date().toISOString(),
    mediaType: mimeType,
    fileName,
  });

  await whatsappLead.touchLeadIncomingMessage(leadId);

  triggerEvent('whatsapp:message', {});

  return NextResponse.json({ success: true, leadId }, { status: 201 });
}
