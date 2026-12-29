import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { NextResponse } from 'next/server';
import { leerArchivo, rutaEnDisco } from '@/lib/archivos/almacen';
import { normalizarId } from '@/lib/archivos/referencia';
import { getOfficePreviewPdf, isOfficeDocument } from './officePreview';

function safeDownloadName(value: string): string {
  return value.replace(/[\r\n"\\/]/g, '_').slice(0, 180) || 'archivo';
}

/**
 * Lee el archivo del almacén del servidor y lo transmite. El navegador nunca recibe un
 * enlace permanente, por lo que cada descarga vuelve a validar rol,
 * pertenencia al caso y estado del documento.
 */
// Tipos que el navegador puede mostrar sin riesgo desde nuestro origen.
const INLINE_SAFE_TYPES = new Set([
  'application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'text/plain',
]);

export async function proxyStoredAsset(input: {
  fileUrl: string | null;
  fileName?: string | null;
  mimeType?: string | null;
}, options: {
  inline?: boolean;
  /** Con `inline`, un Word/Excel/PowerPoint se convierte a PDF (LibreOffice) y se muestra en línea. */
  officePreviewKey?: string;
} = {}): Promise<Response> {
  if (!input.fileUrl) {
    return NextResponse.json({ success: false, error: 'Archivo no disponible' }, { status: 404 });
  }

  const id = normalizarId(input.fileUrl);
  if (!id) {
    return NextResponse.json({ success: false, error: 'Origen de archivo no permitido' }, { status: 403 });
  }

  if (options.inline && options.officePreviewKey && isOfficeDocument(input.fileName, input.mimeType)) {
    try {
      const pdf = await getOfficePreviewPdf({
        cacheKey: options.officePreviewKey,
        fileName: input.fileName || 'documento.bin',
        fetchSource: () => leerArchivo(id),
      });
      const pdfName = safeDownloadName((input.fileName || 'documento').replace(/\.[^.]+$/, '') + '.pdf');
      return new Response(new Uint8Array(pdf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `inline; filename="${pdfName}"; filename*=UTF-8''${encodeURIComponent(pdfName)}`,
          'Cache-Control': 'private, no-store, max-age=0',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch (err) {
      console.error('[preview] Conversión a PDF fallida, se entrega el original:', err);
      // Sin vista previa posible: cae a la descarga normal del original.
    }
  }

  const ruta = rutaEnDisco(id);
  const info = await stat(ruta).catch(() => null);
  if (!info?.isFile()) {
    return NextResponse.json({ success: false, error: 'No fue posible descargar el archivo' }, { status: 502 });
  }

  const fileName = safeDownloadName(input.fileName || 'archivo');
  const contentType = input.mimeType || 'application/octet-stream';
  const disposition = options.inline && INLINE_SAFE_TYPES.has(contentType.split(';')[0].trim().toLowerCase())
    ? 'inline'
    : 'attachment';
  return new Response(Readable.toWeb(createReadStream(ruta)) as ReadableStream, {
    status: 200,
    headers: {
      'Content-Length': String(info.size),
      'Content-Type': contentType,
      'Content-Disposition': `${disposition}; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
