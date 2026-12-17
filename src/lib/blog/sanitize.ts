import sanitizeHtml from 'sanitize-html';

/**
 * Limpia el HTML de los artículos del blog antes de guardarlo y antes de mostrarlo.
 * Lista blanca: texto, listas, citas, enlaces http(s)/mailto, imágenes https y los iconos SVG simples que ya usan los
 * artículos. Se descartan <script>, <iframe>, manejadores on*, javascript: y cualquier atributo/etiqueta no listada,
 * de modo que un contenido manipulado nunca pueda ejecutar código en el navegador de los visitantes.
 */
const SVG_ATTRS = ['viewBox', 'width', 'height', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'aria-hidden', 'class', 'd', 'cx', 'cy', 'r', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'points', 'transform', 'rx', 'ry', 'xmlns'];

export function sanitizeBlogHtml(html: unknown): string {
  if (typeof html !== 'string') return '';
  return sanitizeHtml(html, {
    allowedTags: [
      'p', 'br', 'hr', 'div', 'span', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b', 'em', 'i', 'u', 's', 'small', 'sub', 'sup',
      'ul', 'ol', 'li', 'blockquote', 'cite', 'q', 'code', 'pre', 'a', 'img', 'figure', 'figcaption',
      'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
      'svg', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'g',
    ],
    allowedAttributes: {
      '*': ['class', 'id', 'aria-hidden', 'aria-label', 'role', 'title', 'lang'],
      a: ['href', 'target', 'rel', 'name'],
      img: ['src', 'alt', 'width', 'height', 'loading'],
      td: ['colspan', 'rowspan'],
      th: ['colspan', 'rowspan', 'scope'],
      svg: SVG_ATTRS,
      path: SVG_ATTRS,
      circle: SVG_ATTRS,
      rect: SVG_ATTRS,
      line: SVG_ATTRS,
      polyline: SVG_ATTRS,
      polygon: SVG_ATTRS,
      g: SVG_ATTRS,
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['https', 'http', 'data'] },
    allowProtocolRelative: false,
    // Los nombres de atributos SVG distinguen mayúsculas (viewBox).
    parser: { lowerCaseAttributeNames: false },
    transformTags: {
      a: (tag, attribs) => ({
        tagName: tag,
        attribs: { ...attribs, ...(attribs.target === '_blank' ? { rel: 'noopener noreferrer' } : {}) },
      }),
    },
  });
}
