import { NextRequest, NextResponse } from 'next/server';
import { whatsappLead, whatsappMessage } from '@/lib/db';
import { uploadFile } from '@/lib/sanity/assets';
import { triggerEvent } from '@/lib/realtime/server';
import { brandForInstance, forwardUrlForBrand, type WhatsappBrand } from '@/lib/whatsapp';
import { CASE_DOCUMENT_MAX_SIZE_BYTES } from '@/lib/files/uploadLimits';

/**
 * Receptor directo de los avisos de Evolution API (un número de WhatsApp por marca).
 * Registra en el CRM TODO lo que entra y sale de CNP y Peritus: contacto (con el nombre del
 * perfil de WhatsApp), mensajes, respuestas del bot, mensajes escritos desde el celular y adjuntos.
 * Si la línea tiene un bot propio en n8n, reenvía el aviso intacto (salvo que un asesor haya pausado el bot).
 */

type Json = Record<string, unknown>;
const obj = (v: unknown): Json | undefined => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : undefined);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Quita los envoltorios (mensajes temporales, ver una vez, documento con texto). */
function unwrap(message: Json | undefined): Json | undefined {
  let m = message;
  for (let i = 0; i < 4 && m; i++) {
    const inner = obj(obj(m.ephemeralMessage)?.message) ?? obj(obj(m.viewOnceMessage)?.message) ?? obj(obj(m.viewOnceMessageV2)?.message)
      ?? obj(obj(m.documentWithCaptionMessage)?.message) ?? obj(obj(m.editedMessage)?.message);
    if (!inner) break;
    m = inner;
  }
  return m;
}

type Parsed = { text: string; media?: { kind: 'image' | 'video' | 'audio' | 'document' | 'sticker'; mime: string; fileName: string } };

function parseContent(message: Json | undefined): Parsed | null {
  const m = unwrap(message);
  if (!m) return null;
  if (typeof m.conversation === 'string' && m.conversation) return { text: m.conversation };
  const ext = obj(m.extendedTextMessage);
  if (ext && str(ext.text)) return { text: str(ext.text) };
  const img = obj(m.imageMessage);
  if (img) return { text: str(img.caption), media: { kind: 'image', mime: str(img.mimetype) || 'image/jpeg', fileName: 'imagen.jpg' } };
  const vid = obj(m.videoMessage);
  if (vid) return { text: str(vid.caption), media: { kind: 'video', mime: str(vid.mimetype) || 'video/mp4', fileName: 'video.mp4' } };
  const aud = obj(m.audioMessage);
  if (aud) return { text: '', media: { kind: 'audio', mime: str(aud.mimetype) || 'audio/ogg', fileName: 'audio.ogg' } };
  const doc = obj(m.documentMessage);
  if (doc) return { text: str(doc.caption), media: { kind: 'document', mime: str(doc.mimetype) || 'application/octet-stream', fileName: str(doc.fileName) || 'documento' } };
  const stk = obj(m.stickerMessage);
  if (stk) return { text: '', media: { kind: 'sticker', mime: str(stk.mimetype) || 'image/webp', fileName: 'sticker.webp' } };
  const btn = obj(m.buttonsResponseMessage);
  if (btn && str(btn.selectedDisplayText)) return { text: str(btn.selectedDisplayText) };
  const list = obj(m.listResponseMessage);
  if (list && str(list.title)) return { text: str(list.title) };
  if (obj(m.locationMessage)) return { text: 'Ubicación compartida' };
  if (obj(m.contactMessage) || obj(m.contactsArrayMessage)) return { text: 'Contacto compartido' };
  return null; // reacciones, protocolo, claves, etc.
}

function phoneOf(key: Json, data: Json): string | null {
  let jid = str(key.remoteJid);
  if (jid.endsWith('@g.us') || jid.startsWith('status@') || jid.endsWith('@broadcast')) return null;
  if (jid.endsWith('@lid')) jid = str(key.senderPn) || str(key.remoteJidAlt) || str(data.senderPn) || '';
  const digits = jid.split('@')[0].split(':')[0].replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

async function fetchMediaBase64(instance: string, id: string, inline?: string): Promise<{ base64: string; mime?: string; fileName?: string } | null> {
  if (inline) return { base64: inline };
  const url = process.env.EVOLUTION_API_URL?.replace(/\/$/, '');
  const apikey = process.env.EVOLUTION_API_KEY;
  if (!url || !apikey) return null;
  try {
    const res = await fetch(`${url}/chat/getBase64FromMediaMessage/${encodeURIComponent(instance)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey },
      body: JSON.stringify({ message: { key: { id } }, convertToMp4: false }),
      signal: AbortSignal.timeout(120_000),
    });
    if (!res.ok) return null;
    const d = await res.json();
    return d?.base64 ? { base64: String(d.base64).replace(/^data:[^,]+,/, ''), mime: d.mimetype, fileName: d.fileName } : null;
  } catch {
    return null;
  }
}

async function processMessage(instance: string, brand: WhatsappBrand, data: Json) {
  const key = obj(data.key);
  if (!key) return;
  const externalId = str(key.id);
  const phone = phoneOf(key, data);
  if (!phone || !externalId) return;
  const fromMe = key.fromMe === true;
  const parsed = parseContent(obj(data.message));
  if (!parsed) return;

  if (await whatsappMessage.existsByExternalId(externalId)) return;

  // Lo que se envía desde el CRM ya se guardó con su id (puede tardar unos segundos): se compara por id o por texto.
  if (fromMe) {
    await new Promise((r) => setTimeout(r, 3000));
    if (await whatsappMessage.existsByExternalId(externalId)) return;
  }

  const leadId = await whatsappLead.findOrCreateLeadByPhone(phone, brand);
  if (fromMe && parsed.text && (await whatsappMessage.existsRecentOutgoing(leadId, parsed.text))) return;

  // Nombre real del contacto (perfil de WhatsApp) mientras el lead no tenga uno.
  const profileName = str(data.pushName).trim().slice(0, 120);
  if (!fromMe && profileName) {
    const existing = await whatsappLead.getWhatsappLeadById(leadId);
    if (existing && !existing.name?.trim()) await whatsappLead.updateWhatsappLead(leadId, { name: profileName });
  }

  let mediaUrl: string | null = null;
  let fileName: string | null = null;
  let mediaType: string | null = null;
  if (parsed.media) {
    mediaType = parsed.media.mime;
    fileName = parsed.media.fileName;
    const inline = str(obj(data.message)?.base64) || str(data.base64) || undefined;
    const got = await fetchMediaBase64(instance, externalId, inline);
    if (got) {
      try {
        const buffer = Buffer.from(got.base64, 'base64');
        if (buffer.length > 0 && buffer.length <= CASE_DOCUMENT_MAX_SIZE_BYTES) {
          fileName = got.fileName || fileName;
          mediaType = got.mime || mediaType;
          const asset = await uploadFile(buffer, fileName, mediaType);
          mediaUrl = asset.url;
          if (!fromMe && (parsed.media.kind === 'document' || parsed.media.kind === 'image')) {
            await whatsappLead.addLeadDocument({ leadId, fileUrl: asset.url, fileAssetId: asset.assetId, fileName, mimeType: mediaType, fileSize: asset.size });
          }
        }
      } catch (err) {
        console.error('[whatsapp/evolution] No se pudo guardar el adjunto:', err);
      }
    }
  }

  const content = parsed.text || (parsed.media ? `Archivo enviado: ${fileName}` : '');
  const source = str(data.source).toLowerCase();
  const typedOnPhone = source === 'android' || source === 'ios';

  const tsSeconds = Number(data.messageTimestamp);
  await whatsappMessage.createWhatsappMessage({
    leadId,
    direction: fromMe ? 'outgoing' : 'incoming',
    content,
    sender: fromMe ? (typedOnPhone ? 'agent' : 'ai') : 'client',
    agentName: fromMe && typedOnPhone ? 'Celular' : null,
    timestamp: Number.isFinite(tsSeconds) && tsSeconds > 0 ? new Date(tsSeconds * 1000).toISOString() : new Date().toISOString(),
    mediaUrl,
    mediaType,
    fileName,
    externalId,
  });

  if (fromMe) await whatsappLead.setLeadLastMessageNow(leadId);
  else await whatsappLead.touchLeadIncomingMessage(leadId);
  triggerEvent('whatsapp:message', { leadId });
}

/** Reenvía el aviso tal cual al bot de n8n de la línea (si existe), sin esperar su respuesta. */
function forward(brand: WhatsappBrand, body: unknown) {
  const url = forwardUrlForBrand(brand);
  if (!url) return;
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  }).then((r) => { if (!r.ok) console.error('[whatsapp/evolution] relevo n8n respondió', r.status); })
    .catch((err) => console.error('[whatsapp/evolution] relevo n8n falló:', err));
}

export async function POST(request: NextRequest) {
  const expected = process.env.WHATSAPP_WEBHOOK_SECRET;
  const provided = request.headers.get('x-webhook-secret') || request.headers.get('authorization')?.replace('Bearer ', '') || null;
  if (expected && provided !== expected) return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });

  let body: Json;
  try { body = (await request.json()) as Json; } catch { return NextResponse.json({ success: false }, { status: 400 }); }

  const instance = str(body.instance);
  const brand = brandForInstance(instance);
  if (!brand) return NextResponse.json({ success: true, ignored: 'instancia desconocida' });

  const event = str(body.event).toLowerCase().replace(/_/g, '.');
  const items = Array.isArray(body.data) ? body.data : [body.data];
  const messages = event === 'messages.upsert' ? items.map(obj).filter((d): d is Json => !!d) : [];

  // Relevo al bot: se decide por el primer mensaje entrante (si un asesor pausó el bot, no se reenvía).
  let pauseBot = false;
  try {
    const first = messages.find((d) => obj(d.key) && obj(d.key)!.fromMe !== true);
    const phone = first ? phoneOf(obj(first.key)!, first) : null;
    if (phone) {
      const lead = await whatsappLead.getWhatsappLeadByPhone(phone, brand);
      if (lead) pauseBot = (await whatsappLead.getWhatsappLeadById(lead._id))?.botPaused === true;
    }
  } catch (err) {
    console.error('[whatsapp/evolution] no se pudo consultar la pausa del bot:', err);
  }
  if (!pauseBot) forward(brand, body);

  // Registro en el CRM: no bloquea la respuesta a Evolution.
  (async () => {
    for (const d of messages) {
      try { await processMessage(instance, brand, d); } catch (err) { console.error('[whatsapp/evolution] error registrando mensaje:', err); }
    }
  })();

  return NextResponse.json({ success: true });
}
