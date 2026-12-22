// Motor de búsqueda. No depende de la pantalla ni de internet.

export const TIPOS = [
  ['foto', 'Fotos'], ['imagen', 'Imágenes'], ['pdf', 'PDF'], ['documento', 'Documentos'], ['tabla', 'Tablas de datos'],
  ['presentacion', 'Presentaciones'], ['audio', 'Audio'], ['video', 'Video'], ['otro', 'Otros'],
];
export const UNO = { foto: 'Foto', imagen: 'Imagen', pdf: 'PDF', documento: 'Documento', tabla: 'Tabla de datos', presentacion: 'Presentación', audio: 'Audio', video: 'Video', otro: 'Otro' };
export const NIVELES = ['continente', 'region', 'pais', 'estado', 'municipio'];

// Deja el texto en una sola línea y une palabras cortadas por guion al final del renglón.
export function limpiar(s) {
  return s.normalize('NFC').replace(/[\u00ad\u200b-\u200f\ufeff\u0000]/g, '')
    .replace(/(\p{Ll})-[ \t]*\r?\n[ \t]*(\p{Ll})/gu, '$1$2').replace(/\s+/g, ' ').trim();
}

const base = {};
for (let c = 0xc0; c < 0x250; c++) {
  const ch = String.fromCharCode(c), b = ch.toLowerCase().normalize('NFD')[0];
  if (b.length === 1) base[ch] = b;
}
Object.assign(base, { '“': '"', '”': '"', '«': '"', '»': '"', '‘': "'", '’': "'", '–': '-', '—': '-' });

// Minúsculas y sin acentos. Conserva el largo, así una posición aquí es la misma en el original.
export function norm(s) {
  return s.replace(/[\u00c0-\u024f“”«»‘’–—]/g, c => base[c] ?? c).replace(/[A-Z]+/g, c => c.toLowerCase())
    .replace(/[\u0370-\u052f]/g, c => { const l = c.toLowerCase(); return l.length === 1 ? l : c; });
}
const ALNUM = /[\p{L}\p{N}]/u;
export const palabras = s => norm(s.normalize('NFC')).match(/[\p{L}\p{N}]+/gu) || [];
const VACIAS = new Set('a al ante con de del e el en es la las lo los o para por que se sin su sus u un una y'.split(' '));

// Distancia de edición con intercambio de letras vecinas; corta al pasar de max.
export function distancia(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2 = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let m = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      c.push(v); if (v < m) m = v;
    }
    if (m > max) return max + 1;
    p2 = p; p = c;
  }
  return p[b.length];
}
const margen = t => t.length >= 8 ? 2 : t.length >= 4 ? 1 : 0;

function parecida(t, w) {
  const m = margen(t);
  if (!m || /^\d+$/.test(t)) return false;
  if (distancia(t, w, m) <= m) return true;
  return t.length >= 5 && w.length > t.length && distancia(t, w.slice(0, t.length), 1) <= 1;
}

// Posiciones donde empieza la palabra t dentro de s.
function inicios(s, t, max) {
  const r = [];
  for (let i = s.indexOf(t); i >= 0 && r.length < max; i = s.indexOf(t, i + t.length))
    if (i === 0 || !ALNUM.test(s[i - 1])) r.push(i);
  return r;
}

// La frase se busca por palabras seguidas: no importan comas, saltos de línea ni acentos.
function reFrase(ts) {
  return new RegExp('(?<![\\p{L}\\p{N}])' + ts.join('[^\\p{L}\\p{N}]+'), 'gu');
}

export function fragmento(texto, pos, largo, ts) {
  const a = Math.max(0, pos - 60), b = Math.min(texto.length, pos + largo + 110);
  let i = a, f = b;
  if (a > 0) { const e = texto.indexOf(' ', a); if (e >= 0 && e < pos) i = e + 1; }
  if (b < texto.length) { const e = texto.lastIndexOf(' ', b); if (e > pos + largo) f = e; }
  const t = texto.slice(i, f), n = norm(t), m = [];
  if (largo) m.push([pos - i, pos - i + largo]);
  else for (const x of ts) for (const p of inicios(n, x, 6)) m.push([p, p + x.length]);
  m.sort((x, y) => x[0] - y[0]);
  const u = [];
  for (const x of m) { const l = u[u.length - 1]; if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else u.push(x); }
  return { texto: t, marcas: u, antes: i > 0, despues: f < texto.length };
}

export class Motor {
  constructor() { this.items = new Map(); this.doc = new Map(); this.vocab = null; }

  poner(item, texto) {
    const v = this.doc.get(item.id);
    const d = texto === undefined && v ? { texto: v.texto, tn: v.tn } : {};
    if (texto !== undefined || !v) { d.texto = texto || ''; d.tn = norm(d.texto); }
    d.nombre = norm(item.nombre.normalize('NFC')); d.pn = palabras(item.nombre);
    if (item.ext) d.pn.push(item.ext);
    d.etq = item.etiquetas.flatMap(palabras);
    d.zona = NIVELES.flatMap(n => palabras(item.zona?.[n] || ''));
    d.desc = limpiar(item.desc || ''); d.dn = norm(d.desc);
    d.tipo = palabras(UNO[item.tipo] || '');
    this.items.set(item.id, item); this.doc.set(item.id, d); this.vocab = null;
  }
  quitar(id) { this.items.delete(id); this.doc.delete(id); this.vocab = null; }

  pasa(it, f) {
    if (!!it.borrado !== !!f.papelera) return false;
    if (f.tipo && it.tipo !== f.tipo) return false;
    if (f.imp && !it.imp) return false;
    if (f.usb && !it.usb) return false;
    if (f.etiqueta && !it.etiquetas.some(e => norm(e) === norm(f.etiqueta))) return false;
    for (const n of NIVELES) if (f.zona?.[n] && norm(it.zona?.[n] || '') !== norm(f.zona[n])) return false;
    const fe = fechaDe(it);
    if (f.desde && fe < f.desde) return false;
    if (f.hasta && fe > f.hasta) return false;
    return true;
  }

  // modo: 'todo' | 'nombre' | 'frase'
  buscar(q, modo, f = {}, corregir = true) {
    const ts = palabras(q), res = [];
    if (!ts.length) {
      for (const it of this.items.values()) if (this.pasa(it, f)) res.push({ it, p: 0 });
      return { res, aprox: false };
    }
    if (modo === 'frase') return this.#frase(ts, f);
    let utiles = ts.filter((t, i) => !VACIAS.has(t) || i === ts.length - 1 && ts.length > 1 && !VACIAS.has(t));
    if (!utiles.length) utiles = ts;
    const entera = ts.join(' '), re = ts.length > 1 && modo === 'todo' ? reFrase(ts) : null;
    for (const it of this.items.values()) {
      if (!this.pasa(it, f)) continue;
      const d = this.doc.get(it.id);
      let p = 0, en = null, ok = true, fallas = 0;
      const pn = d.pn.join(' ');
      if (pn === entera || d.nombre === norm(q.trim())) p += 100; else if (pn.startsWith(entera)) p += 60;
      for (const t of utiles) {
        let m = 0;
        if (d.pn.includes(t)) m = 60; else if (d.pn.some(w => w.startsWith(t))) m = 45; else if (t.length >= 3 && d.nombre.includes(t)) m = 30;
        if (modo === 'todo') {
          if (d.etq.some(w => w.startsWith(t))) m = Math.max(m, 35);
          if (d.zona.some(w => w.startsWith(t))) m = Math.max(m, 30);
          if (d.tipo.some(w => w.startsWith(t))) m = Math.max(m, 12);
          if (inicios(d.dn, t, 1).length) { m = Math.max(m, 25); en ??= { d: 1, t }; }
          if (d.tn.includes(t)) {
            const pos = inicios(d.tn, t, 12);
            if (pos.length) { m = Math.max(m, 10) + Math.min(pos.length, 12); if (!en || en.d) en = { pos: pos[0], t }; }
          }
        }
        if (!m) {
          const campo = modo === 'todo' ? [...d.pn, ...d.etq, ...d.zona, ...palabras(d.desc)] : d.pn;
          if (campo.some(w => parecida(t, w))) { m = 8; fallas++; }
        }
        if (!m) { ok = false; break; }
        p += m;
      }
      if (!ok) continue;
      const r = { it, p: p + (it.imp ? 4 : 0), parecido: fallas > 0 };
      if (re) {
        re.lastIndex = 0; const x = re.exec(d.tn);
        if (x) { r.p += 40; r.frag = fragmento(d.texto, x.index, x[0].length, utiles); }
      }
      if (!r.frag && en) r.frag = en.d ? fragmento(d.desc, Math.max(0, d.dn.indexOf(en.t)), 0, utiles) : fragmento(d.texto, en.pos, 0, utiles);
      if (en?.d) r.enNota = true;
      res.push(r);
    }
    res.sort(orden);
    return { res, aprox: false, corregida: res.length || !corregir ? null : this.corregir(ts) };
  }

  #frase(ts, f) {
    const re = reFrase(ts), larga = ts.reduce((a, b) => b.length > a.length ? b : a), exactos = [];
    const lista = [...this.items.values()].filter(it => this.pasa(it, f));
    for (const it of lista) {
      const d = this.doc.get(it.id);
      let veces = 0, frag = null, enNota = false;
      for (const [txt, n, nota] of [[d.texto, d.tn, false], [d.desc, d.dn, true]]) {
        if (!n.includes(larga)) continue;
        re.lastIndex = 0;
        for (let x; veces < 99 && (x = re.exec(n));) { if (!frag) { frag = fragmento(txt, x.index, x[0].length, ts); enNota = nota; } veces++; }
      }
      if (veces) exactos.push({ it, p: veces, veces, frag, enNota });
    }
    exactos.sort(orden);
    if (exactos.length || ts.length < 2) return { res: exactos, aprox: false, corregida: exactos.length ? null : this.corregir(ts) };
    // Nadie tiene la frase tal cual: se ofrecen los que tienen todas las palabras, o casi.
    const ut = ts.filter(t => !VACIAS.has(t)); const us = ut.length ? ut : ts;
    const minimo = us.length <= 3 ? us.length : Math.ceil(us.length * .75), res = [];
    for (const it of lista) {
      const d = this.doc.get(it.id);
      let h = 0, raro = null;
      for (const t of us) {
        const p = inicios(d.tn, t, 30);
        if (p.length) { h++; if (!raro || p.length < raro.length) raro = p; } else if (inicios(d.dn, t, 1).length) h++;
      }
      if (h >= minimo) res.push({ it, p: h * 10, frag: raro ? fragmento(d.texto, raro[0], 0, us) : fragmento(d.desc, 0, 0, us), enNota: !raro });
    }
    res.sort(orden);
    return { res, aprox: res.length > 0, corregida: res.length ? null : this.corregir(ts) };
  }

  vocabulario() {
    if (this.vocab) return this.vocab;
    const v = new Map();
    const sumar = w => { if (w.length > 2 && w.length < 30) v.set(w, (v.get(w) || 0) + 1); };
    for (const [id, d] of this.doc) {
      if (this.items.get(id).borrado) continue;
      [...d.pn, ...d.etq, ...d.zona, ...palabras(d.desc)].forEach(sumar);
      if (v.size < 400000) for (const w of d.tn.match(/[\p{L}\p{N}]+/gu) || []) sumar(w);
    }
    return this.vocab = v;
  }

  // «Quizás quisiste decir…»
  corregir(ts) {
    const v = this.vocabulario(); let cambio = false;
    const n = ts.map(t => {
      if (v.has(t) || t.length < 4) return t;
      const m = margen(t); let mejor = null, md = m + 1, mc = 0;
      for (const [w, c] of v) {
        if (Math.abs(w.length - t.length) > m) continue;
        const d = distancia(t, w, m);
        if (d < md || d === md && d <= m && c > mc) { mejor = w; md = d; mc = c; }
      }
      if (mejor && md <= m) { cambio = true; return mejor; }
      return t;
    });
    return cambio ? n.join(' ') : null;
  }

  // Lo que aparece debajo de la barra mientras se escribe.
  sugerir(q, modo, f = {}, recientes = []) {
    const nq = palabras(q).join(' '), s = [];
    if (!nq) return recientes.slice(0, 6).map(t => ({ c: 'reciente', t }));
    const visto = new Set([nq]);
    for (const t of recientes) { const n = palabras(t).join(' '); if (n.startsWith(nq) && !visto.has(n)) { visto.add(n); s.push({ c: 'reciente', t }); if (s.length === 2) break; } }
    if (modo !== 'frase') for (const r of this.buscar(q, 'nombre', f, false).res.slice(0, modo === 'nombre' ? 8 : 4)) s.push({ c: 'archivo', it: r.it, t: r.it.nombre });
    if (modo === 'todo') {
      const e = new Set(), z = new Map();
      for (const it of this.items.values()) {
        if (it.borrado) continue;
        for (const x of it.etiquetas) if (norm(x).startsWith(nq)) e.add(x);
        for (const n of NIVELES) if (it.zona?.[n] && norm(it.zona[n]).startsWith(nq)) z.set(n + it.zona[n], { c: 'zona', n, t: it.zona[n] });
      }
      [...e].slice(0, 2).forEach(t => s.push({ c: 'etiqueta', t }));
      [...z.values()].slice(0, 2).forEach(x => s.push(x));
    }
    if (modo !== 'nombre' && nq.length >= 2) for (const t of this.completar(nq, f, modo === 'frase' ? 8 : 4)) if (!visto.has(norm(t))) s.push({ c: 'frase', t });
    return s.slice(0, 10);
  }

  // Completa lo escrito con lo que de verdad dicen los archivos.
  completar(nq, f, max) {
    const re = reFrase(nq.split(' ')), c = new Map(), corta = nq.split(' ').reduce((a, b) => b.length > a.length ? b : a); let n = 0;
    for (const it of this.items.values()) {
      if (n > 400) break;
      if (!this.pasa(it, f)) continue;
      const d = this.doc.get(it.id);
      for (const [txt, tn] of [[d.texto, d.tn], [d.desc, d.dn]]) {
        if (!tn.includes(corta)) continue;
        re.lastIndex = 0;
        for (let x, k = 0; k < 25 && (x = re.exec(tn)); k++, n++) {
          const cola = txt.slice(x.index, x.index + x[0].length + 60);
          const m = cola.slice(x[0].length).match(/^[\p{L}\p{N}]*(?:[ ,]+[\p{L}\p{N}]+){0,3}/u);
          let t = cola.slice(0, x[0].length) + (m ? m[0] : '');
          t = t.replace(/(?:[ ,]+(?:a|al|con|de|del|e|el|en|la|las|lo|los|o|para|por|que|se|su|un|una|y))+$/i, '');
          const key = norm(t); if (key.length <= nq.length) continue;
          const o = c.get(key); if (o) o.n++; else c.set(key, { t, n: 1 });
        }
      }
    }
    return [...c.values()].sort((a, b) => b.n - a.n || a.t.length - b.t.length).slice(0, max).map(o => o.t);
  }
}
const orden = (a, b) => b.p - a.p || b.it.mod - a.it.mod;
export function fechaDe(it) {
  if (it.fecha) return it.fecha;
  return diaLocal(it.creado);
}
export function diaLocal(ms) {
  const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
