/**
 * Referencias a los archivos guardados en el servidor. Sin dependencias de Node: lo usan el navegador y el servidor.
 *
 * El id conserva el formato con el que ya están guardados en PostgreSQL («file-<huella>-pdf», «image-<huella>-800x600-jpg»),
 * por eso ninguna fila cambió al dejar Sanity. La huella es el SHA-1 del contenido: el mismo archivo se guarda una sola vez.
 */

/** Carpeta de esta aplicación dentro del almacén. Cada empresa tiene la suya y no puede leer la de otra. */
export const ESPACIO = 'fbva5pcb/production'

const RE_ARCHIVO = /^file-([A-Za-z0-9]+)-([A-Za-z0-9]+)$/
const RE_IMAGEN = /^image-([A-Za-z0-9]+)-(\d+x\d+)-([A-Za-z0-9]+)$/
const RE_NOMBRE_ARCHIVO = /^files\/([A-Za-z0-9]+)\.([A-Za-z0-9]+)$/
const RE_NOMBRE_IMAGEN = /^images\/([A-Za-z0-9]+)-(\d+x\d+)\.([A-Za-z0-9]+)$/
const RE_ENLACE = /^(?:https?:\/\/[^/?#]+)?(\/archivos)?\/(files|images)\/([a-z0-9]+\/[a-z0-9]+)\/([^/?#]+)(?:[?#].*)?$/
const RE_CDN_SANITY = /^https?:\/\/cdn\.sanity\.io\//

/** «file-abc-pdf» → «files/<espacio>/abc.pdf». `null` si no es un id válido. */
export function rutaDesdeId(id: string): string | null {
  const a = RE_ARCHIVO.exec(id)
  if (a) return `files/${ESPACIO}/${a[1]}.${a[2]}`
  const i = RE_IMAGEN.exec(id)
  if (i) return `images/${ESPACIO}/${i[1]}-${i[2]}.${i[3]}`
  return null
}

/** Enlace propio («/archivos/…», con o sin dominio) o antiguo de cdn.sanity.io → id. `null` si no es de este espacio. */
export function idDesdeEnlace(enlace: string): string | null {
  const m = RE_ENLACE.exec(enlace)
  if (!m || m[3] !== ESPACIO) return null
  if (!m[1] && !RE_CDN_SANITY.test(enlace)) return null
  const nombre = `${m[2]}/${m[4]}`
  const a = RE_NOMBRE_ARCHIVO.exec(nombre)
  if (a) return `file-${a[1]}-${a[2]}`
  const i = RE_NOMBRE_IMAGEN.exec(nombre)
  if (i) return `image-${i[1]}-${i[2]}-${i[3]}`
  return null
}

/** Id o enlace → id. */
export function normalizarId(ref: string): string | null {
  return rutaDesdeId(ref) ? ref : idDesdeEnlace(ref)
}

/**
 * Enlace del archivo en el mismo dominio, SIN firma: solo abre con la sesión de quien tiene permiso.
 * Los enlaces que entrega la API van firmados (ver `enlaceFirmado` en ./almacen).
 */
export function enlaceArchivo(ref: string | null | undefined): string | null {
  if (!ref) return null
  const id = normalizarId(ref)
  if (id) return `/archivos/${rutaDesdeId(id)}`
  return /^https?:\/\//.test(ref) ? ref : null
}

/** Añade al enlace la orden de descargar con ese nombre en vez de abrirlo en el navegador. */
export function enlaceDescarga(url: string, nombre?: string): string {
  if (!idDesdeEnlace(url)) return url
  return `${url}${url.includes('?') ? '&' : '?'}dl=${encodeURIComponent(nombre || 'archivo')}`
}
