import { borrarArchivo, guardarArchivo } from '@/lib/archivos/almacen';
import { enlaceArchivo } from '@/lib/archivos/referencia';

export interface UploadedAsset {
  assetId: string;
  /** Enlace estable, sin firma: es el que se guarda en PostgreSQL. Al mostrarlo se firma con `enlaceFirmado`. */
  url: string;
  originalFilename: string | null;
  size: number | null;
  mimeType: string | null;
}

/** Guarda un archivo en el almacén del servidor (antes Sanity) y devuelve los metadatos que se guardan en PostgreSQL. */
export async function uploadFile(
  buffer: Buffer,
  filename: string,
  contentType = 'application/octet-stream',
): Promise<UploadedAsset> {
  const asset = await guardarArchivo('file', buffer, { filename, contentType });
  return {
    assetId: asset._id,
    url: enlaceArchivo(asset._id) as string,
    originalFilename: filename,
    size: asset.size,
    mimeType: asset.mimeType,
  };
}

/** Borra un archivo por su id. No bloqueante. */
export async function deleteAsset(assetId: string): Promise<void> {
  try {
    await borrarArchivo(assetId);
  } catch {
    // no bloqueante
  }
}
