// Lector y escritor ZIP mínimos. El lector solo lee los trozos que necesita.
const TABLA = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const u8 = async b => new Uint8Array(await b.arrayBuffer());

export async function crc32(blob) {
  let c = 0xffffffff;
  for (let i = 0; i < blob.size; i += 4 << 20) { const b = await u8(blob.slice(i, i + (4 << 20))); for (let k = 0; k < b.length; k++) c = TABLA[(c ^ b[k]) & 255] ^ (c >>> 8); }
  return (c ^ 0xffffffff) >>> 0;
}

export async function leerZip(blob) {
  const ini = Math.max(0, blob.size - 66000), cola = await u8(blob.slice(ini)), v = new DataView(cola.buffer);
  let p = cola.length - 22;
  while (p >= 0 && v.getUint32(p, true) !== 0x06054b50) p--;
  if (p < 0) throw new Error('No es un ZIP válido o está incompleto');
  let n = v.getUint16(p + 10, true), tam = v.getUint32(p + 12, true), dir = v.getUint32(p + 16, true);
  if (n === 0xffff || tam === 0xffffffff || dir === 0xffffffff) {
    const q = p - 20;
    if (q >= 0 && v.getUint32(q, true) === 0x07064b50) {
      const o = Number(v.getBigUint64(q + 8, true)), b = new DataView((await u8(blob.slice(o, o + 56))).buffer);
      n = Number(b.getBigUint64(32, true)); tam = Number(b.getBigUint64(40, true)); dir = Number(b.getBigUint64(48, true));
    }
  }
  const c = await u8(blob.slice(dir, dir + tam)), d = new DataView(c.buffer), dec = new TextDecoder(), res = new Map();
  for (let i = 0, k = 0; k < n && i + 46 <= c.length && d.getUint32(i, true) === 0x02014b50; k++) {
    const nl = d.getUint16(i + 28, true), xl = d.getUint16(i + 30, true), cl = d.getUint16(i + 32, true);
    const e = { blob, metodo: d.getUint16(i + 10, true), crc: d.getUint32(i + 16, true), comp: d.getUint32(i + 20, true), tam: d.getUint32(i + 24, true), pos: d.getUint32(i + 42, true) };
    e.nombre = dec.decode(c.subarray(i + 46, i + 46 + nl));
    for (let x = i + 46 + nl, fin = x + xl; x + 4 <= fin;) {
      const id = d.getUint16(x, true), l = d.getUint16(x + 2, true); let y = x + 4;
      if (id === 1) for (const k of ['tam', 'comp', 'pos']) if (e[k] === 0xffffffff) { e[k] = Number(d.getBigUint64(y, true)); y += 8; }
      x += 4 + l;
    }
    res.set(e.nombre, e); i += 46 + nl + xl + cl;
  }
  return res;
}

export async function sacar(e, max = Infinity) {
  if (e.tam > max) throw new Error('Demasiado grande');
  const h = new DataView((await u8(e.blob.slice(e.pos, e.pos + 30))).buffer);
  if (h.getUint32(0, true) !== 0x04034b50) throw new Error('ZIP dañado');
  const a = e.pos + 30 + h.getUint16(26, true) + h.getUint16(28, true), b = e.blob.slice(a, a + e.comp);
  if (b.size !== e.comp) throw new Error('ZIP incompleto');
  if (e.metodo === 0) return b;
  if (e.metodo !== 8) throw new Error('Compresión no admitida');
  const r = b.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), partes = []; let t = 0;
  for (; ;) { const { done, value } = await r.read(); if (done) break; t += value.length; if (t > max) { r.cancel(); throw new Error('Demasiado grande'); } partes.push(value); }
  return new Blob(partes);
}
export const sacarTexto = async (e, max) => (await sacar(e, max)).text();

// entradas: [{nombre, blob}] — guarda sin comprimir (fotos y PDF ya vienen comprimidos).
export async function hacerZip(entradas, avance) {
  const partes = [], dir = [], enc = new TextEncoder(); let pos = 0, i = 0;
  for (const { nombre, blob } of entradas) {
    avance?.(++i, entradas.length);
    if (blob.size >= 0xffffffff || pos >= 0xffffffff) throw new Error('El respaldo pasa de 4 GB');
    const n = enc.encode(nombre), crc = await crc32(blob), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x21, true);
    h.setUint32(14, crc, true); h.setUint32(18, blob.size, true); h.setUint32(22, blob.size, true); h.setUint16(26, n.length, true);
    partes.push(h.buffer, n, blob);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true); c.setUint32(20, blob.size, true); c.setUint32(24, blob.size, true); c.setUint16(28, n.length, true); c.setUint32(42, pos, true);
    dir.push(c.buffer, n); pos += 30 + n.length + blob.size;
  }
  if (pos >= 0xffffffff || entradas.length >= 0xffff) throw new Error('El respaldo pasa de 4 GB');
  const dt = dir.reduce((a, b) => a + b.byteLength, 0), f = new DataView(new ArrayBuffer(22));
  f.setUint32(0, 0x06054b50, true); f.setUint16(8, entradas.length, true); f.setUint16(10, entradas.length, true); f.setUint32(12, dt, true); f.setUint32(16, pos, true);
  return new Blob([...partes, ...dir, f.buffer], { type: 'application/zip' });
}
