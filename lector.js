// Saca el texto de los archivos y adivina su tipo.
import { leerZip, sacarTexto } from './zip.js';
import { limpiar, diaLocal } from './motor.js';

const POR_EXT = {
  pdf: 'pdf', imagen: 'jpg jpeg jfif png gif webp bmp svg avif tif tiff ico psd', foto: 'heic heif raw cr2 cr3 nef arw dng',
  documento: 'doc docx odt rtf txt md log epub html htm tex pages', tabla: 'xls xlsx xlsm ods csv tsv json xml numbers db sqlite parquet',
  presentacion: 'ppt pptx pps ppsx odp key', audio: 'mp3 m4a wav ogg opus flac aac wma', video: 'mp4 m4v mov webm avi mkv wmv 3gp',
};
const EXT = {}; for (const t in POR_EXT) for (const e of POR_EXT[t].split(' ')) EXT[e] = t;
const PLANO = new Set('txt md log csv tsv json xml tex srt vtt ini yaml yml sql py js ts java c cpp h css pine mq5 mq4 ps1 sh'.split(' '));
const MAX = 3e6, MAXARCH = 300 << 20;

export const extDe = n => { const i = n.lastIndexOf('.'), e = i > 0 ? n.slice(i + 1).toLowerCase() : ''; return /^[a-z0-9_]{1,12}$/.test(e) ? e : ''; };
export const sinExt = n => { const e = extDe(n); return e ? n.slice(0, -e.length - 1) : n; };

const ent = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', iquest: '¿', iexcl: '¡' };
const car = n => n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
const desent = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#' ? car(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1))) : ent[e] ?? m);
const pelar = s => desent(s.replace(/<[^>]*>/g, ''));

async function plano(b) {
  const a = new Uint8Array(await b.slice(0, 24 << 20).arrayBuffer());
  if (a[0] === 0xff && a[1] === 0xfe) return new TextDecoder('utf-16le').decode(a);
  if (a[0] === 0xfe && a[1] === 0xff) return new TextDecoder('utf-16be').decode(a);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b.size > a.length ? a.subarray(0, a.lastIndexOf(10) + 1 || a.length) : a); }
  catch { return new TextDecoder('windows-1252').decode(a); }
}
const html = s => pelar(s.replace(/<(script|style|head)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<!--[\s\S]*?-->/g, '').replace(/<\/?(p|div|br|li|tr|h\d|td|th|section|article)\b[^>]*>/gi, '\n$&'));

async function docx(z) {
  const ns = [...z.keys()].filter(n => /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/.test(n)).sort((a, b) => (b === 'word/document.xml') - (a === 'word/document.xml'));
  let t = '';
  for (const n of ns) t += '\n' + pelar((await sacarTexto(z.get(n), 80 << 20)).replace(/<w:(delText|instrText)\b[\s\S]*?<\/w:\1>/g, '').replace(/<\/w:p>|<w:br\b[^>]*>|<w:cr\/>/g, '\n').replace(/<w:tab\/>|<\/w:tc>/g, ' '));
  return t;
}
async function xlsx(z) {
  const ss = []; const s = z.get('xl/sharedStrings.xml');
  if (s) for (const m of (await sacarTexto(s, 80 << 20)).matchAll(/<si>([\s\S]*?)<\/si>/g)) ss.push(pelar(m[1].replace(/<rPh\b[\s\S]*?<\/rPh>/g, '')));
  let t = ''; const wb = z.get('xl/workbook.xml');
  if (wb) for (const m of (await sacarTexto(wb, 8 << 20)).matchAll(/<sheet\b[^>]*?\bname="([^"]*)"/g)) t += desent(m[1]) + '\n';
  for (const n of [...z.keys()].filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort(numerico)) {
    for (const f of (await sacarTexto(z.get(n), 120 << 20)).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      for (const c of f[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        if (!c[2]) continue;
        const ti = /\bt="(\w+)"/.exec(c[1])?.[1], v = /<v[^>]*>([\s\S]*?)<\/v>/.exec(c[2])?.[1];
        t += (ti === 's' ? ss[+v] ?? '' : ti === 'inlineStr' ? pelar(c[2]) : desent(v ?? '')) + ' ';
      }
      t += '\n'; if (t.length > MAX) return t;
    }
  }
  return t;
}
const numerico = (a, b) => a.localeCompare(b, 'en', { numeric: true });
async function pptx(z) {
  let t = '';
  for (const n of [...z.keys()].filter(n => /^ppt\/(slides\/slide|notesSlides\/notesSlide)\d+\.xml$/.test(n)).sort((a, b) => b.includes('/slides/') - a.includes('/slides/') || numerico(a, b)))
    t += pelar((await sacarTexto(z.get(n), 30 << 20)).replace(/<\/a:p>|<a:br\b[^>]*>/g, '\n')) + '\n';
  return t;
}
async function odf(z) { const e = z.get('content.xml'); if (!e) throw new Error('vacío'); return pelar((await sacarTexto(e, 80 << 20)).replace(/<text:(s|tab)\b[^>]*>/g, ' ').replace(/<\/(text:p|text:h)>|<text:line-break\/>/g, '\n')); }
async function epub(z) { let t = ''; for (const n of [...z.keys()].filter(n => /\.x?html?$/i.test(n)).sort(numerico)) { t += html(await sacarTexto(z.get(n), 30 << 20)) + '\n'; if (t.length > MAX) break; } return t; }
function rtf(s) {
  const d = new TextDecoder('windows-1252'), FUERA = /^(fonttbl|colortbl|stylesheet|info|pict|listtable|listoverridetable|generator|themedata|latentstyles|datastore|fldinst|xmlnstbl|rsidtbl)$/;
  let out = '', salta = false, uc = 1, resto = 0; const pila = [];
  for (const m of s.matchAll(/\\([a-z]+)(-?\d+)? ?|\\'([0-9a-f]{2})|\\([^a-z])|([{}])|([^\\{}\r\n]+)|[\r\n]/gi)) {
    if (m[5] === '{') { pila.push([salta, uc]); resto = 0; } else if (m[5]) { [salta, uc] = pila.pop() || [false, 1]; resto = 0; }
    else if (m[1]) {
      const w = m[1], n = +m[2];
      if (FUERA.test(w)) salta = true; else if (w === 'uc') uc = n;
      else if (w === 'u') { if (!salta) out += car((n + 65536) % 65536); resto = uc; }
      else if (!salta) out += /^(par|line|row|sect|page)$/.test(w) ? '\n' : /^(tab|cell|emspace|enspace)$/.test(w) ? ' ' : ({ lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”', endash: '–', emdash: '—' })[w] || '';
    } else if (m[3]) { if (resto) resto--; else if (!salta) out += d.decode(new Uint8Array([parseInt(m[3], 16)])); }
    else if (m[4]) { if (m[4] === '*') salta = true; else if (!salta && '\\{}'.includes(m[4])) out += m[4]; else if (!salta && m[4] === '~') out += ' '; }
    else if (m[6]) { let t = m[6]; if (resto) { const k = Math.min(resto, t.length); t = t.slice(k); resto -= k; } if (!salta) out += t; }
  }
  return out;
}

let pdfjs;
async function cargarPdfjs() {
  if (!pdfjs) {
    pdfjs = await import('./pdf.mjs');
    if (globalThis.BAUL_MOVIL) globalThis.pdfjsWorker = await import('./pdf.worker.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.mjs', import.meta.url).href;
  }
  return pdfjs;
}
// Para mostrar un PDF dentro de la app. Devuelve la tarea (con .promise y .destroy()).
export async function abrirPdf(blob) {
  await cargarPdfjs();
  const tarea = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false, cMapUrl: new URL('./cmaps/', import.meta.url).href, cMapPacked: true, standardFontDataUrl: new URL('./fuentes_pdf/', import.meta.url).href, verbosity: 0 });
  tarea.onPassword = () => { tarea.destroy(); };
  return tarea;
}
async function pdf(blob, avance) {
  await cargarPdfjs();
  const tarea = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false, cMapUrl: new URL('./cmaps/', import.meta.url).href, cMapPacked: true, standardFontDataUrl: new URL('./fuentes_pdf/', import.meta.url).href, verbosity: 0 });
  tarea.onPassword = () => { tarea.destroy(); };
  const doc = await tarea.promise; let t = '';
  try {
    for (let i = 1; i <= doc.numPages && t.length < MAX; i++) {
      const p = await doc.getPage(i), c = await p.getTextContent();
      for (const x of c.items) t += (x.str || '') + (x.hasEOL ? '\n' : '');
      t += '\n'; p.cleanup(); avance?.(i, doc.numPages);
    }
  } finally { tarea.destroy(); }
  return t;
}

// lectura: si = se puede buscar por dentro · vacio = es imagen o está en blanco · no = formato sin lectura · error
export async function leerTexto(blob, ext, avance) {
  const con = { pdf: () => pdf(blob, avance), docx: async () => docx(await leerZip(blob)), xlsx: async () => xlsx(await leerZip(blob)), xlsm: async () => xlsx(await leerZip(blob)), pptx: async () => pptx(await leerZip(blob)), ppsx: async () => pptx(await leerZip(blob)), odt: async () => odf(await leerZip(blob)), ods: async () => odf(await leerZip(blob)), odp: async () => odf(await leerZip(blob)), epub: async () => epub(await leerZip(blob)), rtf: async () => rtf(await plano(blob)), html: async () => html(await plano(blob)), htm: async () => html(await plano(blob)) }[ext] || (PLANO.has(ext) ? () => plano(blob) : null);
  if (!con) return { texto: '', lectura: 'no' };
  if (blob.size > MAXARCH) return { texto: '', lectura: 'error' };
  try { const texto = limpiar(await con()).slice(0, MAX); return { texto, lectura: texto.length > 1 ? 'si' : 'vacio' }; }
  catch (e) { console.warn('No se pudo leer el texto:', e); return { texto: '', lectura: 'error' }; }
}

// Cámara y fecha guardadas dentro de un JPG.
async function exif(b) {
  const v = new DataView(await b.slice(0, 131072).arrayBuffer());
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return {};
  for (let p = 2; p + 10 < v.byteLength;) {
    if (v.getUint8(p) !== 0xff) break;
    const m = v.getUint8(p + 1), l = v.getUint16(p + 2);
    if (m === 0xe1 && v.getUint32(p + 4) === 0x45786966) {
      const o = p + 10, le = v.getUint16(o) === 0x4949, r = {};
      const ifd = q => { const n = v.getUint16(q, le); for (let i = 0; i < n; i++) { const e = q + 2 + i * 12, t = v.getUint16(e, le), c = v.getUint32(e + 4, le), w = v.getUint32(e + 8, le); if (t === 0x010f) r.camara = true; if (t === 0x8769) ifd(o + w); if (t === 0x9003 && c >= 10) { let s = ''; for (let k = 0; k < 10; k++) s += String.fromCharCode(v.getUint8(o + w + k)); if (/^(19|20)\d\d:\d\d:\d\d$/.test(s)) r.fecha = s.replace(/:/g, '-'); } } };
      ifd(o + v.getUint32(o + 4, le)); return r;
    }
    if (m === 0xda) break; p += 2 + l;
  }
  return {};
}
export async function adivinar(file) {
  const ext = extDe(file.name); let tipo = EXT[ext] || 'otro', fecha = file.lastModified ? diaLocal(file.lastModified) : '';
  if (tipo === 'imagen') {
    let x = {}; try { x = await exif(file); } catch { }
    if (x.fecha) fecha = x.fecha;
    if (!/screenshot|captura|pantalla/i.test(file.name) && (x.camara || file.deCamara || /^(IMG|DSC|PXL|MVIMG|DCIM)[-_ ]?\d|WhatsApp Image|^(19|20)\d{6}_\d{6}/i.test(file.name))) tipo = 'foto';
  }
  return { ext, tipo, fecha };
}
export async function huella(blob) {
  if (blob.size > MAXARCH || !crypto.subtle) return '';
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');
}
