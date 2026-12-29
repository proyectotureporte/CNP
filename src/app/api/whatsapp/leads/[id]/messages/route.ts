import { NextRequest, NextResponse } from 'next/server';
import { whatsappMessage, whatsappLead, queryOne } from '@/lib/db';
import { triggerEvent } from '@/lib/realtime/server';
import { guardRole } from '@/lib/auth/guard';
import { canUseWhatsappInbox } from '@/lib/auth/permissions';
import { instanceForBrand } from '@/lib/whatsapp';
import { uploadFile } from '@/lib/sanity/assets';
import { CASE_DOCUMENT_MAX_SIZE_BYTES, CASE_DOCUMENT_MAX_SIZE_MB } from '@/lib/files/uploadLimits';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const stop = guardRole(request, canUseWhatsappInbox);
    if (stop) return stop;
    const { id } = await params;
    const messages = await whatsappMessage.listWhatsappMessages(id);
    return NextResponse.json({ success: true, data: messages });
  } catch (err) {
    console.error('[whatsapp/leads/id/messages] GET error:', err);
    return NextResponse.json({ success: false, error: 'Error obteniendo mensajes' }, { status: 500 });
  }
}

// WhatsApp solo admite fotos, videos y audios de hasta 16 MB; los más pesados viajan como documento.
const MAX_MEDIA_BYTES = 16 * 1024 * 1024;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const stop = guardRole(request, canUseWhatsappInbox);
    if (stop) return stop;
    const { id } = await params;

    // JSON { content } para texto; multipart (content + file) para adjuntos.
    let content = '';
    let file: File | null = null;
    if ((request.headers.get('content-type') || '').includes('multipart/form-data')) {
      const form = await request.formData();
      content = String(form.get('content') || '').trim();
      const f = form.get('file');
      if (f instanceof File && f.size > 0) file = f;
    } else {
      const body = await request.json();
      content = String(body?.content || '').trim();
    }

    if (!content && !file) {
      return NextResponse.json({ success: false, error: 'Contenido requerido' }, { status: 400 });
    }
    if (file && file.size > CASE_DOCUMENT_MAX_SIZE_BYTES) {
      return NextResponse.json({ success: false, error: `El archivo supera ${CASE_DOCUMENT_MAX_SIZE_MB} MB` }, { status: 413 });
    }

    const agentName = request.headers.get('x-user-name') || 'Agente';

    const lead = await queryOne<{ phone: string; brand: 'CNP' | 'Peritus' }>('SELECT phone, brand FROM whatsapp_lead WHERE id = $1', [id]);
    if (!lead) {
      return NextResponse.json({ success: false, error: 'Lead no encontrado' }, { status: 404 });
    }

    // Se envía por la línea (número) de la marca del lead.
    const evolutionUrl = process.env.EVOLUTION_API_URL?.replace(/\/$/, '');
    const evolutionKey = process.env.EVOLUTION_API_KEY;
    const evolutionInstance = instanceForBrand(lead.brand);

    if (!evolutionUrl || !evolutionKey) {
      return NextResponse.json({ success: false, error: 'Evolution API no configurada' }, { status: 500 });
    }

    let mediaUrl: string | null = null;
    let waResponse: Response;
    if (file) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const mime = file.type || 'application/octet-stream';
      const mediatype = file.size > MAX_MEDIA_BYTES ? 'document' : mime.startsWith('image/') ? 'image' : mime.startsWith('video/') ? 'video' : mime.startsWith('audio/') ? 'audio' : 'document';
      waResponse = await fetch(`${evolutionUrl}/message/sendMedia/${evolutionInstance}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: evolutionKey },
        body: JSON.stringify({ number: lead.phone, mediatype, mimetype: mime, caption: content, media: buffer.toString('base64'), fileName: file.name }),
      });
      if (waResponse.ok) {
        try {
          mediaUrl = (await uploadFile(buffer, file.name, mime)).url;
        } catch (err) {
          console.error('[whatsapp/send] No se pudo guardar el adjunto:', err);
        }
      }
    } else {
      waResponse = await fetch(`${evolutionUrl}/message/sendText/${evolutionInstance}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: evolutionKey },
        body: JSON.stringify({ number: lead.phone, text: content }),
      });
    }

    if (!waResponse.ok) {
      const errText = await waResponse.text();
      console.error('[whatsapp/send] Evolution API error:', errText);
      return NextResponse.json({ success: false, error: 'Error enviando mensaje WhatsApp' }, { status: 502 });
    }

    let externalId: string | null = null;
    try { externalId = (await waResponse.json())?.key?.id ?? null; } catch { /* sin id: se deduplica por texto */ }

    const messageId = await whatsappMessage.createWhatsappMessage({
      leadId: id,
      direction: 'outgoing',
      externalId,
      content: content || (file ? `Documento enviado: ${file.name}` : ''),
      sender: 'agent',
      agentName,
      timestamp: new Date().toISOString(),
      mediaUrl,
      mediaType: file?.type || null,
      fileName: file?.name || null,
    });

    await whatsappLead.setLeadLastMessageNow(id);

    triggerEvent('whatsapp:message', { leadId: id });

    return NextResponse.json({ success: true, data: { _id: messageId } }, { status: 201 });
  } catch (err) {
    console.error('[whatsapp/leads/id/messages] POST error:', err);
    return NextResponse.json({ success: false, error: 'Error enviando mensaje' }, { status: 500 });
  }
}
