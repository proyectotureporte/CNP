/**
 * Almacén de archivos en el disco del servidor (reemplaza a Sanity). Solo servidor.
 *
 *   ARCHIVOS_DIR   (/srv/archivos)       contenido:  files/<espacio>/<sha1>.<ext>  ·  images/<espacio>/<sha1>-<ancho>x<alto>.<ext>
 *   ARCHIVOS_META  (/srv/archivos-meta)  nombre original, tipo, peso y fecha: <espacio>/<id>.json
 *   ARCHIVOS_CLAVE                       clave con la que se firman los enlaces; nginx la comprueba (secure_link)
 *
 * nginx entrega los bytes directo del disco: Node no interviene al abrir un archivo.
 * Este fichero es idéntico en Restaurar (panel y worker), CNP, Peritus y GEFI; lo único que cambia es ESPACIO en ./referencia.
 */
import { createHash, randomUUID } from 'node:crypto'
import { constants, promises as fs } from 'node:fs'
import path from 'node:path'
import { Readable } from 'node:stream'
import { ESPACIO, normalizarId, rutaDesdeId } from './referencia'

export type TipoArchivo = 'file' | 'image'
export type Contenido = Buffer | Uint8Array | ArrayBuffer | Blob | NodeJS.ReadableStream

/** Mismos campos que devolvía Sanity, para no cambiar a quienes ya los leen. */
export interface ArchivoGuardado {
  _id: string
  _type: 'sanity.fileAsset' | 'sanity.imageAsset'
  _createdAt: string
  url: string
  originalFilename: string
  extension: string
  mimeType: string
  size: number
  sha1hash: string
}

export interface OpcionesGuardar {
  filename?: string
  contentType?: string
}

const CONTENIDO = () => process.env.ARCHIVOS_DIR || '/srv/archivos'
const META = () => process.env.ARCHIVOS_META || '/srv/archivos-meta'

const MIME_POR_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  csv: 'text/csv', txt: 'text/plain', xml: 'application/xml', zip: 'application/zip',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', heic: 'image/heic', tif: 'image/tiff', tiff: 'image/tiff',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg', aac: 'audio/aac', webm: 'audio/webm',
  mp4: 'video/mp4', mov: 'video/quicktime',
}
const EXT_POR_MIME: Record<string, string> = {
  ...Object.fromEntries(Object.entries(MIME_POR_EXT).map(([e, m]) => [m, e])),
  'image/jpeg': 'jpg', 'image/tiff': 'tif', 'audio/ogg': 'ogg', 'video/webm': 'webm', 'audio/x-m4a': 'm4a', 'audio/x-wav': 'wav', 'audio/mp3': 'mp3',
}

/* ------------------------------------------------------------- Enlaces firmados */

const TRAMO = 12 * 60 * 60

/**
 * Enlace que abre sin sesión hasta que caduca (entre 24 y 36 horas). El vencimiento avanza por tramos de 12 horas para que el
 * enlace de un mismo archivo sea igual durante el tramo y el navegador lo reabra desde su caché.
 */
export function enlaceFirmado(ref: string | null | undefined, ahora = Date.now()): string {
  const id = ref ? normalizarId(ref) : null
  if (!id) return ref && /^https?:\/\//.test(ref) ? ref : ''
  return firmar(id, (Math.floor(ahora / 1000 / TRAMO) + 3) * TRAMO)
}

/** Enlace que no caduca (vence en 2100). Solo para imágenes que se publican en una página abierta, como las del blog. */
export function enlacePublico(ref: string): string {
  const id = normalizarId(ref)
  if (!id?.startsWith('image-')) throw new Error('Solo se publican imágenes')
  return firmar(id, 4102444800)
}

function firmar(id: string, vence: number): string {
  const uri = `/archivos/${rutaDesdeId(id)}`
  const clave = process.env.ARCHIVOS_CLAVE
  if (!clave) return uri
  const firma = createHash('md5').update(`${vence}${uri} ${clave}`).digest('base64url')
  return `${uri}?e=${vence}&f=${firma}`
}

/* ------------------------------------------------------------- Lectura */

function rutaMeta(id: string): string {
  return path.join(META(), ESPACIO, `${id}.json`)
}

/** Ruta en disco de un archivo a partir de su id o enlace. Lanza si no pertenece a esta aplicación. */
export function rutaEnDisco(ref: string): string {
  const id = normalizarId(ref)
  if (!id) throw new Error('El archivo no pertenece al almacenamiento de esta aplicación')
  return path.join(CONTENIDO(), rutaDesdeId(id) as string)
}

type Meta = { nombre: string; mime: string; creado: string }

function armar(id: string, size: number, meta: Meta): ArchivoGuardado {
  const partes = id.split('-')
  return {
    _id: id,
    _type: id.startsWith('image-') ? 'sanity.imageAsset' : 'sanity.fileAsset',
    _createdAt: meta.creado,
    url: enlaceFirmado(id),
    originalFilename: meta.nombre,
    extension: partes[partes.length - 1],
    mimeType: meta.mime,
    size,
    sha1hash: partes[1],
  }
}

/** Datos de un archivo (nombre original, tipo, peso, fecha y enlace). `null` si no existe. */
export async function obtenerArchivo(ref: string): Promise<ArchivoGuardado | null> {
  const id = normalizarId(ref)
  if (!id) return null
  let info
  try {
    info = await fs.stat(rutaEnDisco(id))
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw err
  }
  let meta: Meta
  try {
    meta = JSON.parse(await fs.readFile(rutaMeta(id), 'utf8')) as Meta
  } catch {
    const ext = id.slice(id.lastIndexOf('-') + 1)
    meta = { nombre: `archivo.${ext}`, mime: MIME_POR_EXT[ext] || 'application/octet-stream', creado: info.mtime.toISOString() }
  }
  return armar(id, info.size, meta)
}

export async function obtenerArchivos(refs: string[]): Promise<ArchivoGuardado[]> {
  const unicos = [...new Set(refs.filter(Boolean))]
  const salida: ArchivoGuardado[] = []
  for (let i = 0; i < unicos.length; i += 64) {
    for (const a of await Promise.all(unicos.slice(i, i + 64).map(obtenerArchivo))) if (a) salida.push(a)
  }
  return salida
}

/** Contenido completo de un archivo, directo del disco. */
export async function leerArchivo(ref: string, maxBytes = Infinity): Promise<Buffer> {
  const ruta = rutaEnDisco(ref)
  const { size } = await fs.stat(ruta).catch(() => {
    throw new Error('El archivo no existe en el almacenamiento')
  })
  if (size > maxBytes) throw new Error('El archivo es demasiado grande')
  return fs.readFile(ruta)
}

/* ------------------------------------------------------------- Escritura */

async function* trozos(c: Contenido): AsyncGenerator<Uint8Array> {
  if (c instanceof Uint8Array) yield c
  else if (c instanceof ArrayBuffer) yield new Uint8Array(c)
  else if (typeof Blob !== 'undefined' && c instanceof Blob) yield* Readable.fromWeb(c.stream() as never) as AsyncIterable<Uint8Array>
  else for await (const t of c as NodeJS.ReadableStream) yield typeof t === 'string' ? Buffer.from(t) : t
}

/** Formato y medidas reales de una imagen según su contenido (no según el nombre). */
export function medirImagen(b: Buffer): { ext: string; mime: string; ancho: number; alto: number } | null {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { ext: 'png', mime: 'image/png', ancho: b.readUInt32BE(16), alto: b.readUInt32BE(20) }
  if (b.length > 10 && b.toString('latin1', 0, 4) === 'GIF8') return { ext: 'gif', mime: 'image/gif', ancho: b.readUInt16LE(6), alto: b.readUInt16LE(8) }
  if (b.length > 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const tipo = b.toString('latin1', 12, 16)
    if (tipo === 'VP8X') return { ext: 'webp', mime: 'image/webp', ancho: b.readUIntLE(24, 3) + 1, alto: b.readUIntLE(27, 3) + 1 }
    if (tipo === 'VP8L') {
      const n = b.readUInt32LE(21)
      return { ext: 'webp', mime: 'image/webp', ancho: (n & 0x3fff) + 1, alto: ((n >>> 14) & 0x3fff) + 1 }
    }
    return { ext: 'webp', mime: 'image/webp', ancho: b.readUInt16LE(26) & 0x3fff, alto: b.readUInt16LE(28) & 0x3fff }
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue }
      const m = b[i + 1]
      if (m === 0xff) { i++; continue }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { ext: 'jpg', mime: 'image/jpeg', ancho: b.readUInt16BE(i + 7), alto: b.readUInt16BE(i + 5) }
      if (m === 0x01 || (m >= 0xd0 && m <= 0xd9)) { i += 2; continue }
      i += 2 + b.readUInt16BE(i + 2)
    }
  }
  return null
}

function extensionDe(nombre: string, mime: string): string {
  const m = /\.([A-Za-z0-9]{1,8})$/.exec(nombre)
  return m ? m[1].toLowerCase() : EXT_POR_MIME[mime] || 'bin'
}

async function sincronizarCarpeta(carpeta: string): Promise<void> {
  const d = await fs.open(carpeta, constants.O_RDONLY)
  try { await d.sync() } finally { await d.close() }
}

/**
 * Guarda un archivo y devuelve sus datos. Se escribe primero en un temporal, se confirma en disco y solo entonces pasa a su lugar:
 * un corte a mitad de la subida nunca deja un archivo a medias. Una imagen que no se reconoce se guarda como archivo normal.
 */
export async function guardarArchivo(tipo: TipoArchivo, contenido: Contenido, opciones: OpcionesGuardar = {}): Promise<ArchivoGuardado> {
  const esArchivoWeb = typeof Blob !== 'undefined' && contenido instanceof Blob
  const nombre = (opciones.filename || (esArchivoWeb && (contenido as File).name) || 'archivo').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 300)
  const carpetaTmp = path.join(META(), 'temporal')
  await fs.mkdir(carpetaTmp, { recursive: true })
  const tmp = path.join(carpetaTmp, randomUUID())
  try {
    const sha = createHash('sha1')
    let size = 0
    let cabecera = Buffer.alloc(0)
    const f = await fs.open(tmp, 'wx+', 0o644)
    try {
      for await (const t of trozos(contenido)) {
        sha.update(t)
        size += t.byteLength
        await f.appendFile(t)
      }
      if (size === 0) throw new Error(`El archivo «${nombre}» está vacío`)
      if (tipo === 'image') {
        cabecera = Buffer.alloc(Math.min(size, 4 * 1024 * 1024))
        await f.read(cabecera, 0, cabecera.length, 0)
      }
      await f.sync()
    } finally {
      await f.close()
    }
    const huella = sha.digest('hex')
    const declarado = (opciones.contentType || (esArchivoWeb && (contenido as Blob).type) || '').split(';')[0].trim().toLowerCase()
    const img = tipo === 'image' ? medirImagen(cabecera) : null
    const ext = img ? img.ext : extensionDe(nombre, declarado)
    const id = img ? `image-${huella}-${img.ancho}x${img.alto}-${ext}` : `file-${huella}-${ext}`

    // Mismo contenido ya guardado: se devuelve el existente (igual que hacía Sanity).
    const previo = await obtenerArchivo(id)
    if (previo && previo.size === size) return previo

    const destino = rutaEnDisco(id)
    const meta: Meta = { nombre, mime: img?.mime || declarado || MIME_POR_EXT[ext] || 'application/octet-stream', creado: new Date().toISOString() }
    await fs.mkdir(path.dirname(destino), { recursive: true })
    await fs.mkdir(path.dirname(rutaMeta(id)), { recursive: true })
    const tmpMeta = `${tmp}.json`
    await fs.writeFile(tmpMeta, JSON.stringify(meta), { mode: 0o640, flush: true } as never)
    await fs.rename(tmpMeta, rutaMeta(id))
    await fs.rename(tmp, destino)
    await sincronizarCarpeta(path.dirname(destino))
    return armar(id, size, meta)
  } finally {
    await fs.rm(tmp, { force: true })
  }
}

/** Borra un archivo. No falla si ya no existe. */
export async function borrarArchivo(ref: string): Promise<void> {
  const id = normalizarId(ref)
  if (!id) return
  await fs.rm(rutaEnDisco(id), { force: true })
  await fs.rm(rutaMeta(id), { force: true })
}
