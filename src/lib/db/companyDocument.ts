import { query, queryOne, newId } from './pool';

export type CompanyDocKind = 'rut' | 'camara_comercio' | 'cert_bancaria';
export const COMPANY_DOC_KINDS: CompanyDocKind[] = ['rut', 'camara_comercio', 'cert_bancaria'];
export const COMPANY_DOC_LABELS: Record<CompanyDocKind, string> = {
  rut: 'RUT de CNP',
  camara_comercio: 'Cámara de Comercio vigente',
  cert_bancaria: 'Certificación bancaria de CNP',
};

export interface CompanyDocument {
  id: string; kind: CompanyDocKind; period: string | null; fileName: string | null;
  mimeType: string | null; fileSize: number | null; createdAt: string;
}

const SELECT = `id, kind, period, file_name AS "fileName", mime_type AS "mimeType", file_size AS "fileSize", created_at AS "createdAt"`;

/** Documento vigente de cada tipo (null si Gerencia aún no lo ha cargado). */
export async function listCurrent(): Promise<Record<CompanyDocKind, CompanyDocument | null>> {
  const rows = await query<CompanyDocument>(
    `SELECT DISTINCT ON (kind) ${SELECT} FROM company_document
     WHERE is_current AND file_url IS NOT NULL ORDER BY kind, created_at DESC`,
  );
  return {
    rut: rows.find((r) => r.kind === 'rut') ?? null,
    camara_comercio: rows.find((r) => r.kind === 'camara_comercio') ?? null,
    cert_bancaria: rows.find((r) => r.kind === 'cert_bancaria') ?? null,
  };
}

/** Versiones anteriores de la Cámara de Comercio (más reciente primero). */
export async function listHistory(kind: CompanyDocKind, limit = 12): Promise<CompanyDocument[]> {
  return query<CompanyDocument>(
    `SELECT ${SELECT} FROM company_document WHERE kind = $1 AND NOT is_current AND file_url IS NOT NULL ORDER BY created_at DESC LIMIT $2`,
    [kind, limit]);
}

/** Reemplaza el documento vigente: el anterior queda en el histórico (is_current = false). */
export async function replaceCurrent(input: {
  kind: CompanyDocKind; period?: string | null; fileUrl: string; fileAssetId: string; fileName: string;
  mimeType: string; fileSize: number; uploadedById: string | null;
}): Promise<CompanyDocument | null> {
  await query(`UPDATE company_document SET is_current = FALSE WHERE kind = $1 AND is_current`, [input.kind]);
  const id = newId();
  await query(
    `INSERT INTO company_document (id, kind, period, file_url, file_asset_id, file_name, mime_type, file_size, uploaded_by_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [id, input.kind, input.period ?? null, input.fileUrl, input.fileAssetId, input.fileName, input.mimeType, input.fileSize, input.uploadedById],
  );
  return queryOne<CompanyDocument>(`SELECT ${SELECT} FROM company_document WHERE id = $1`, [id]);
}

export async function getAssetRow(id: string) {
  return queryOne<{ fileUrl: string | null; fileName: string | null; mimeType: string | null }>(
    `SELECT file_url AS "fileUrl", file_name AS "fileName", mime_type AS "mimeType" FROM company_document WHERE id = $1`, [id]);
}
