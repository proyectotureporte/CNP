import { Resend } from 'resend';
import { loginPathForEmail } from '@/lib/auth/clientPortal';

let _resend: Resend | null = null;
function getResend() {
  if (!_resend) _resend = new Resend(process.env.RESEND_API_KEY || '');
  return _resend;
}

export async function sendCredentialsEmail({
  to,
  clientName,
  username,
  password,
}: {
  to: string;
  clientName: string;
  username: string;
  password: string;
}) {
  if (!process.env.RESEND_API_KEY) {
    console.warn('[email] RESEND_API_KEY not configured, skipping email');
    return null;
  }

  const emailFrom = process.env.EMAIL_FROM || 'CNP Portal <noreply@cnp.com.co>';
  const replyTo = process.env.EMAIL_REPLY_TO || 'soporte@cnp.com.co';
  const portalUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://cnp.com.co'}${await loginPathForEmail(to)}`;

  const { data, error } = await getResend().emails.send({
    from: emailFrom,
    to,
    replyTo,
    subject: 'Tus credenciales de acceso al Portal CNP',
    text: `Bienvenido al Portal CNP\n\nHola ${clientName},\n\nSe ha creado tu cuenta de acceso al portal de clientes.\n\nUsuario: ${username}\nContrasena: ${password}\n\nAccede al portal en: ${portalUrl}\n\nTe recomendamos cambiar tu contrasena despues del primer inicio de sesion.\n\nCNP | Peritus`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #1a1a1a;">Bienvenido al Portal CNP</h2>
        <p style="color: #333333;">Hola <strong>${clientName}</strong>,</p>
        <p style="color: #333333;">Se ha creado tu cuenta de acceso al portal de clientes. A continuaci&oacute;n encontrar&aacute;s tus credenciales:</p>
        <!-- background-image (gradient) fija el navy: los clientes en modo oscuro
             (Gmail) invierten background-color pero no background-image, así las
             letras blancas siempre quedan sobre fondo oscuro. -->
        <div style="background-color: #0a2a6e; background-image: linear-gradient(#0a2a6e, #0a2a6e); border-radius: 8px; padding: 16px; margin: 16px 0;">
          <p style="margin: 4px 0; color: #ffffff;"><strong>Usuario:</strong> ${username}</p>
          <p style="margin: 4px 0; color: #ffffff;"><strong>Contrase&ntilde;a:</strong> <code style="background-color: #132e5e; background-image: linear-gradient(#132e5e, #132e5e); color: #ffffff; padding: 2px 6px; border-radius: 4px;">${password}</code></p>
        </div>
        <p style="color: #333333;">Puedes acceder al portal en: <a href="${portalUrl}" style="color: #1b5697;">Iniciar Sesi&oacute;n</a></p>
        <p style="color: #666666; font-size: 14px;">Te recomendamos cambiar tu contrase&ntilde;a despu&eacute;s del primer inicio de sesi&oacute;n.</p>
        <hr style="border: none; border-top: 1px solid #e4e4e7; margin: 24px 0;" />
        <p style="color: #999999; font-size: 12px;">Este es un correo autom&aacute;tico del sistema CNP | Peritus.</p>
      </div>
    `,
  });

  if (error) {
    console.error('[email] Error sending credentials email:', error);
    return null;
  }

  return data;
}

/**
 * Correo genérico de alerta interna (RF-13 / item 17): se usa para los buzones
 * configurables (admin/comité/comunicaciones) y avisos a usuarios del CRM.
 */
export async function sendInternalAlertEmail({
  to,
  subject,
  message,
  linkUrl,
}: {
  to: string;
  subject: string;
  message: string;
  linkUrl?: string;
}) {
  if (!process.env.RESEND_API_KEY) {
    console.warn('[email] RESEND_API_KEY not configured, skipping email');
    return null;
  }

  const emailFrom = process.env.EMAIL_FROM || 'CNP Portal <noreply@cnp.com.co>';
  const replyTo = process.env.EMAIL_REPLY_TO || 'soporte@cnp.com.co';
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://cnp.com.co';
  const fullLink = linkUrl ? (linkUrl.startsWith('http') ? linkUrl : `${appUrl}${linkUrl}`) : null;

  const { data, error } = await getResend().emails.send({
    from: emailFrom,
    to,
    replyTo,
    subject,
    text: `${subject}\n\n${message}${fullLink ? `\n\nVer en el CRM: ${fullLink}` : ''}\n\nCNP | Peritus`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <!-- background-image (gradient) fija el navy: los clientes en modo oscuro
             (Gmail) invierten background-color pero no background-image, así las
             letras blancas siempre quedan sobre fondo oscuro. -->
        <div style="background-color: #0a2a6e; background-image: linear-gradient(#0a2a6e, #0a2a6e); border-radius: 8px; padding: 18px 24px; margin-bottom: 20px;">
          <h2 style="color: #ffffff; margin: 0; font-size: 18px;">${escapeHtml(subject)}</h2>
        </div>
        <p style="color: #333333; white-space: pre-line;">${escapeHtml(message)}</p>
        ${fullLink ? `<p style="margin: 20px 0;"><a href="${fullLink}" style="background-color: #0a2a6e; background-image: linear-gradient(#0a2a6e, #0a2a6e); color: #ffffff; padding: 10px 18px; border-radius: 6px; text-decoration: none;">Ver en el CRM</a></p>` : ''}
        <hr style="border: none; border-top: 1px solid #e4e4e7; margin: 24px 0;" />
        <p style="color: #999999; font-size: 12px;">Este es un correo autom&aacute;tico del sistema CNP | Peritus.</p>
      </div>
    `,
  });

  if (error) {
    console.error('[email] Error sending internal alert email:', error);
    return null;
  }
  return data;
}

/**
 * Aviso al cliente de que su cotización fue enviada (RF-09: canal email real).
 */
export async function sendQuoteSentEmail({
  to,
  clientName,
  caseCode,
  caseTitle,
  finalValue,
  validUntil,
}: {
  to: string;
  clientName: string;
  caseCode: string;
  caseTitle: string;
  finalValue?: number | null;
  validUntil?: string | null;
}) {
  if (!process.env.RESEND_API_KEY) {
    console.warn('[email] RESEND_API_KEY not configured, skipping email');
    return null;
  }

  const emailFrom = process.env.EMAIL_FROM || 'CNP Portal <noreply@cnp.com.co>';
  const replyTo = process.env.EMAIL_REPLY_TO || 'soporte@cnp.com.co';
  const portalUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://cnp.com.co'}${await loginPathForEmail(to)}`;
  const valueLine = finalValue
    ? `Valor: $${Number(finalValue).toLocaleString('es-CO')} COP`
    : '';
  const validLine = validUntil
    ? `Válida hasta: ${new Date(validUntil).toLocaleDateString('es-CO')}`
    : '';

  const { data, error } = await getResend().emails.send({
    from: emailFrom,
    to,
    replyTo,
    subject: `Nueva propuesta para tu caso ${caseCode} — CNP | Peritus`,
    text: `Hola ${clientName},\n\nHemos preparado una propuesta para tu caso "${caseTitle}" (${caseCode}).\n${valueLine}\n${validLine}\n\nPuedes revisarla y aprobarla o rechazarla desde el portal de clientes: ${portalUrl}\n\nCNP | Peritus`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background-color: #0a2a6e; background-image: linear-gradient(#0a2a6e, #0a2a6e); border-radius: 8px; padding: 18px 24px; margin-bottom: 20px;">
          <h2 style="color: #ffffff; margin: 0; font-size: 18px;">Nueva propuesta disponible</h2>
        </div>
        <p style="color: #333333;">Hola <strong>${escapeHtml(clientName)}</strong>,</p>
        <p style="color: #333333;">Hemos preparado una propuesta para tu caso <strong>${escapeHtml(caseTitle)}</strong> (${escapeHtml(caseCode)}).</p>
        <div style="background-color: #0a2a6e; background-image: linear-gradient(#0a2a6e, #0a2a6e); border-radius: 8px; padding: 16px; margin: 16px 0;">
          ${valueLine ? `<p style="margin: 4px 0; color: #ffffff;"><strong>${escapeHtml(valueLine)}</strong></p>` : ''}
          ${validLine ? `<p style="margin: 4px 0; color: #ffffff;">${escapeHtml(validLine)}</p>` : ''}
        </div>
        <p style="color: #333333;">Puedes revisarla y aprobarla o rechazarla desde el <a href="${portalUrl}" style="color: #1b5697;">portal de clientes</a>.</p>
        <hr style="border: none; border-top: 1px solid #e4e4e7; margin: 24px 0;" />
        <p style="color: #999999; font-size: 12px;">Este es un correo autom&aacute;tico del sistema CNP | Peritus.</p>
      </div>
    `,
  });

  if (error) {
    console.error('[email] Error sending quote sent email:', error);
    return null;
  }
  return data;
}

/**
 * Correo al cliente final sobre su caso (documentos solicitados, devueltos,
 * nuevas actuaciones, cambios de estado). Texto neutro: nunca menciona peritos
 * ni información interna; eso lo garantiza quien lo invoca.
 */
export async function sendClientCaseEmail({
  to,
  clientName,
  caseCode,
  caseTitle,
  subject,
  body,
  highlights,
  ctaLabel,
  ctaUrl,
}: {
  to: string | string[];
  clientName: string;
  caseCode: string;
  caseTitle: string;
  subject: string;
  body: string;
  highlights?: string[];
  ctaLabel?: string;
  ctaUrl?: string;
}) {
  if (!process.env.RESEND_API_KEY) {
    console.warn('[email] RESEND_API_KEY not configured, skipping email');
    return null;
  }

  const emailFrom = process.env.EMAIL_FROM || 'CNP Portal <noreply@cnp.com.co>';
  const replyTo = process.env.EMAIL_REPLY_TO || 'soporte@cnp.com.co';
  const label = ctaLabel || 'Abrir mi portal';
  const items = (highlights ?? []).filter((line) => line.trim());
  const textItems = items.length ? `\n${items.map((line) => `  • ${line}`).join('\n')}\n` : '';

  const { data, error } = await getResend().emails.send({
    from: emailFrom,
    to,
    replyTo,
    subject: `${subject} — ${caseCode}`,
    text: `Hola ${clientName},\n\n${body}\n${textItems}\nCaso: ${caseTitle} (${caseCode})${ctaUrl ? `\n\n${label}: ${ctaUrl}` : ''}\n\nCNP | Peritus`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background-color: #0a2a6e; background-image: linear-gradient(#0a2a6e, #0a2a6e); border-radius: 8px; padding: 18px 24px; margin-bottom: 20px;">
          <h2 style="color: #ffffff; margin: 0; font-size: 18px;">${escapeHtml(subject)}</h2>
          <p style="color: #c7d4ee; margin: 6px 0 0; font-size: 13px;">${escapeHtml(caseTitle)} &middot; ${escapeHtml(caseCode)}</p>
        </div>
        <p style="color: #333333;">Hola <strong>${escapeHtml(clientName)}</strong>,</p>
        <p style="color: #333333; white-space: pre-line;">${escapeHtml(body)}</p>
        ${items.length ? `
        <div style="background-color: #f4f6fb; background-image: linear-gradient(#f4f6fb, #f4f6fb); border-left: 4px solid #0a2a6e; border-radius: 6px; padding: 12px 16px; margin: 16px 0;">
          ${items.map((line) => `<p style="margin: 4px 0; color: #1a1a1a;">&bull; ${escapeHtml(line)}</p>`).join('')}
        </div>` : ''}
        ${ctaUrl ? `<p style="margin: 20px 0;"><a href="${escapeHtml(ctaUrl)}" style="background-color: #0a2a6e; background-image: linear-gradient(#0a2a6e, #0a2a6e); color: #ffffff; padding: 10px 18px; border-radius: 6px; text-decoration: none;">${escapeHtml(label)}</a></p>` : ''}
        <hr style="border: none; border-top: 1px solid #e4e4e7; margin: 24px 0;" />
        <p style="color: #999999; font-size: 12px;">Este es un correo autom&aacute;tico del sistema CNP | Peritus. Si tienes dudas, responde a este mensaje.</p>
      </div>
    `,
  });

  if (error) {
    console.error('[email] Error sending client case email:', error);
    return null;
  }
  return data;
}

// El nombre viene de un formulario público: escapar antes de interpolarlo en el HTML.
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendWebFormConfirmationEmail({
  to,
  nombre,
  origen,
}: {
  to: string;
  nombre?: string;
  origen: 'landing' | 'abogados' | 'empresas' | 'jueces' | 'masterclass';
}) {
  if (!process.env.RESEND_API_KEY) {
    console.warn('[email] RESEND_API_KEY not configured, skipping email');
    return null;
  }

  const emailFrom = process.env.EMAIL_FROM || 'CNP Portal <noreply@cnp.com.co>';
  const replyTo = process.env.EMAIL_REPLY_TO || 'soporte@cnp.com.co';

  const esMasterclass = origen === 'masterclass';
  const saludo = nombre ? `Hola ${nombre.trim()},` : 'Hola,';
  const subject = esMasterclass
    ? 'Recibimos tu reserva de cupo — MasterClass CNP + Peritus'
    : 'Recibimos tu solicitud — Centro Nacional de Pruebas';
  const recibido = esMasterclass
    ? 'hemos recibido tu solicitud de reserva de cupo para la próxima MasterClass.'
    : 'hemos recibido tu solicitud a través de nuestro sitio web.';
  const whatsappUrl = 'https://wa.me/573164071992?text=quiero%20hablar%20con%20un%20agente%20de%20CNP';

  const { data, error } = await getResend().emails.send({
    from: emailFrom,
    to,
    replyTo,
    subject,
    text: `${saludo}\n\nGracias por escribirnos: ${recibido}\n\nUn miembro de nuestro equipo te contactara en un maximo de 24 horas.\n\nSi tu consulta es urgente, puedes escribirnos por WhatsApp: ${whatsappUrl}\n\nCNP | Peritus\nhttps://cnp.com.co`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <!-- background-image (gradient) fija el navy: los clientes en modo oscuro
             (Gmail) invierten background-color pero no background-image, así las
             letras blancas siempre quedan sobre fondo oscuro. -->
        <div style="background-color: #0a2a6e; background-image: linear-gradient(#0a2a6e, #0a2a6e); border-radius: 8px; padding: 18px 24px; margin-bottom: 20px;">
          <h2 style="color: #ffffff; margin: 0; font-size: 20px;">${esMasterclass ? 'Reserva recibida' : 'Solicitud recibida'}</h2>
        </div>
        <p style="color: #333333;">${escapeHtml(saludo)}</p>
        <p style="color: #333333;">Gracias por escribirnos: ${recibido}</p>
        <div style="background-color: #0a2a6e; background-image: linear-gradient(#0a2a6e, #0a2a6e); border-radius: 8px; padding: 16px; margin: 16px 0;">
          <p style="margin: 0; color: #ffffff;"><strong>Un miembro de nuestro equipo te contactar&aacute; en un m&aacute;ximo de 24 horas.</strong></p>
        </div>
        <p style="color: #666666; font-size: 14px;">Si tu consulta es urgente, tambi&eacute;n puedes <a href="${whatsappUrl}" style="color: #1b5697;">escribirnos por WhatsApp</a>.</p>
        <hr style="border: none; border-top: 1px solid #e4e4e7; margin: 24px 0;" />
        <p style="color: #999999; font-size: 12px;">Este es un correo autom&aacute;tico del sistema CNP | Peritus. No es necesario responderlo.</p>
      </div>
    `,
  });

  if (error) {
    console.error('[email] Error sending web-form confirmation email:', error);
    return null;
  }

  return data;
}

/** Código de 6 dígitos para recuperar la contraseña (vale 15 minutos). */
export async function sendPasswordResetCodeEmail({ to, name, code }: { to: string; name: string; code: string }) {
  if (!process.env.RESEND_API_KEY) {
    console.warn('[email] RESEND_API_KEY not configured, skipping password reset email');
    return null;
  }
  const emailFrom = process.env.EMAIL_FROM || 'CNP Portal <noreply@cnp.com.co>';
  const replyTo = process.env.EMAIL_REPLY_TO || 'soporte@cnp.com.co';
  const { data, error } = await getResend().emails.send({
    from: emailFrom,
    to,
    replyTo,
    subject: 'Tu código para recuperar la contraseña',
    text: `Hola ${name},\n\nTu código de verificación es: ${code}\n\nVale 15 minutos. Si no lo pediste tú, ignora este mensaje: tu contraseña sigue igual.\n\nCNP | Peritus`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #0d1b3e;">Recuperar contrase&ntilde;a</h2>
        <p style="color: #333333;">Hola <strong>${name}</strong>, usa este c&oacute;digo para verificar tu identidad:</p>
        <div style="background-color: #0f2d6e; background-image: linear-gradient(#0f2d6e, #0f2d6e); border-radius: 10px; padding: 18px; margin: 16px 0; text-align: center;">
          <span style="color: #ffffff; font-size: 30px; letter-spacing: 8px; font-weight: bold;">${code}</span>
        </div>
        <p style="color: #666666; font-size: 14px;">El c&oacute;digo vale 15 minutos. Si no lo pediste t&uacute;, ignora este mensaje: tu contrase&ntilde;a sigue igual.</p>
        <hr style="border: none; border-top: 1px solid #e4e4e7; margin: 24px 0;" />
        <p style="color: #999999; font-size: 12px;">Correo autom&aacute;tico de CNP | Peritus.</p>
      </div>
    `,
  });
  if (error) {
    console.error('[email] Error sending password reset email:', error);
    return null;
  }
  return data;
}
