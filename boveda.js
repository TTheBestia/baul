// Versión empresarial: llaves y cifrado. Nada de esto sale del dispositivo.
//
// Llave de datos (DK): cifra todos los archivos, textos y miniaturas. Solo existe en memoria con la app desbloqueada.
// La DK se guarda envuelta dos veces:
//   · con la combinación (Argon2id, lento a propósito) y además con una llave del dispositivo que nunca sale de él;
//   · con la llave de recuperación, que solo tiene el usuario (impresa o anotada).
// Cada copia exportada a USB lleva su propio secreto S, envuelto con la DK y con la llave de recuperación.
// Compartir una copia = pasar S (QR o código); no da acceso a nada más.

const enc = new TextEncoder(), dec = new TextDecoder();
export const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const S = crypto.subtle;

/* ---------- bases ---------- */
export async function cif(k, datos) {
  const iv = rnd(12), c = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, k, datos)), r = new Uint8Array(12 + c.length);
  r.set(iv); r.set(c, 12); return r;
}
export async function des(k, datos) {
  const d = datos instanceof Uint8Array ? datos : new Uint8Array(datos);
  return new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: d.subarray(0, 12) }, k, d.subarray(12)));
}
const aes = raw => S.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function hkdf(raw, info) {
  const b = await S.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
  return S.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode(info) }, b, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
// Archivos grandes: se cifran por trozos de 1 MB para no cargar todo en memoria de golpe.
const TROZO = 1 << 20;
export async function cifBlob(k, b) {
  const partes = [];
  for (let i = 0; ; i += TROZO) { partes.push(await cif(k, new Uint8Array(await b.slice(i, i + TROZO).arrayBuffer()))); if (i + TROZO >= b.size) break; }
  return new Blob(partes);
}
export async function desBlob(k, c, tipo = '') {
  const partes = [], T = TROZO + 28;
  for (let i = 0; i < c.size; i += T) partes.push(await des(k, new Uint8Array(await c.slice(i, i + T).arrayBuffer())));
  return new Blob(partes, { type: tipo });
}
export const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
export const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

/* ---------- códigos que lee una persona (base32, grupos de 4) ---------- */
const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function aCodigo(u) {
  let bits = 0, v = 0, s = '';
  for (const b of u) { v = (v << 8) | b; bits += 8; while (bits >= 5) { s += AB[(v >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits) s += AB[(v << (5 - bits)) & 31];
  return s.match(/.{1,4}/g).join('-');
}
export function deCodigo(t) {
  const s = String(t).toUpperCase().replace(/[^A-Z2-7]/g, '').replace(/0/g, 'O').replace(/1/g, 'I');
  if (s.length !== 32) return null;
  const out = []; let bits = 0, v = 0;
  for (const ch of s) { v = (v << 5) | AB.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
  return new Uint8Array(out.slice(0, 20));
}
export const pareceCodigo = t => /^\s*[A-Za-z2-7]{4}(\s*-?\s*[A-Za-z2-7]{4}){7}\s*$/.test(t);

/* ---------- Argon2id en segundo plano (no traba la pantalla) ---------- */
let obrero, pend = new Map(), sig = 0;
function argon(clave, sal) {
  obrero ??= Object.assign(new Worker('argon.js'), { onmessage: e => { const p = pend.get(e.data.id); pend.delete(e.data.id); e.data.h ? p.ok(e.data.h) : p.mal(new Error(e.data.error)); } });
  return new Promise((ok, mal) => { const id = ++sig; pend.set(id, { ok, mal }); obrero.postMessage({ id, clave, sal }); });
}

/* ---------- registro de llaves en el dispositivo ---------- */
let db;
const abrirDB = () => db ??= new Promise((ok, mal) => { const r = indexedDB.open('notas-llaves', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
const leerReg = async () => { const d = await abrirDB(); return new Promise((ok, mal) => { const r = d.transaction('k').objectStore('k').get('boveda'); r.onsuccess = () => ok(r.result || null); r.onerror = () => mal(r.error); }); };
const ponerReg = async v => { const d = await abrirDB(); return new Promise((ok, mal) => { const t = d.transaction('k', 'readwrite', { durability: 'strict' }); t.objectStore('k').put(v, 'boveda'); t.oncomplete = ok; t.onerror = t.onabort = () => mal(t.error); }); };

export const MINIMO = 8, MAXIMO = 15, RESCATE_PASOS = 4, CLAVE_MIN = 4, CLAVE_MAX = 15, CLAVE_SUGERIDA = 9;
// Contraseñas que se adivinan al instante: no se aceptan.
const OBVIAS = new Set(['1234', '4321', '0000', '1111', '2222', '1212', '6969', '12345', '54321', '00000', '11111', '123456', '1234567', '12345678', '123456789', '1234567890', '654321', '111111', '000000', '121212', '123123', 'qwerty', 'qwerty123', 'abc123', 'abcdef', 'password', 'contraseña', 'contrasena', 'iloveyou', 'teamo', 'mexico', 'admin', 'renglon', 'renglón', 'baul', 'baúl', 'hola123', 'notas123']);
export function revisarClave(c) {
  const t = String(c);
  if ([...t].length < CLAVE_MIN) return { ok: false, msg: `Debe tener al menos ${CLAVE_MIN} caracteres.` };
  if ([...t].length > CLAVE_MAX) return { ok: false, msg: `Puede tener máximo ${CLAVE_MAX} caracteres.` };
  const b = t.toLowerCase();
  const seguida = [...b].every((ch, i, a) => !i || ch.charCodeAt(0) - a[i - 1].charCodeAt(0) === b.charCodeAt(1) - b.charCodeAt(0)) && Math.abs(b.charCodeAt(1) - b.charCodeAt(0)) <= 1;
  if (OBVIAS.has(b) || seguida) return { ok: false, msg: 'Es muy fácil de adivinar. Usa otra.' };
  return { ok: true, debil: [...t].length < CLAVE_SUGERIDA, msg: [...t].length < CLAVE_SUGERIDA ? 'Se recomienda que tenga más de 8 caracteres.' : '' };
}
let reg = null, interior = null, DK = null, K = null;
const secuencia = pasos => pasos.join('');

export async function hay() { reg = await leerReg(); return !!reg; }
export const pasos = () => reg?.n || 0;
// Al abrir Notas se quita la capa del dispositivo una sola vez; queda la de la combinación.
export async function preparar() { reg ??= await leerReg(); if (reg && !interior) interior = await des(reg.devk, reg.porComb); }

async function envolverComb(dk, p) {
  const sal = rnd(16), k1 = await aes(await argon(secuencia(p), sal));
  const devk = reg?.devk || await S.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const dentro = await cif(k1, dk);
  return { sal, n: p.length, devk, porComb: await cif(devk, dentro), dentro };
}
async function abrirCon(dk) { DK = dk; K = await aes(dk); return K; }

export async function crear(p) {
  const dk = rnd(32), rk = rnd(20), e = await envolverComb(dk, p);
  reg = { v: 1, sal: e.sal, n: e.n, devk: e.devk, porComb: e.porComb, porRec: await cif(await hkdf(rk, 'baul-recuperacion'), dk), creado: Date.now() };
  await ponerReg(reg); interior = e.dentro; await abrirCon(dk);
  return aCodigo(rk);
}
// Se llama con los últimos pasos tocados; regresa true si abrió.
export async function probar(p) {
  if (!reg || p.length !== reg.n) return false;
  await preparar();
  try { await abrirCon(await des(await aes(await argon(secuencia(p), reg.sal)), interior)); return true; } catch { return false; }
}
export async function recuperar(codigo) {
  const rk = deCodigo(codigo); if (!rk || !reg) return false;
  try { await abrirCon(await des(await hkdf(rk, 'baul-recuperacion'), reg.porRec)); return true; } catch { return false; }
}
export async function cambiarComb(p) {
  if (!DK) throw new Error('Bloqueada');
  const e = await envolverComb(DK, p);
  reg = { ...reg, sal: e.sal, n: e.n, porComb: e.porComb, mod: Date.now() }; await ponerReg(reg); interior = e.dentro;
}
export async function nuevaRecuperacion() {
  if (!DK) throw new Error('Bloqueada');
  const rk = rnd(20); reg = { ...reg, porRec: await cif(await hkdf(rk, 'baul-recuperacion'), DK), recMod: Date.now() }; await ponerReg(reg);
  return aCodigo(rk);
}
export const abierta = () => !!K;

/* ---------- contraseña de rescate + mini combinación (solo en este dispositivo) ---------- */
export const hayRescate = () => !!reg?.porRes;
export async function crearRescate(clave, p) {
  if (!DK) throw new Error('Bloqueada');
  const sal = rnd(16), kr = await aes(await argon(clave + '\u0000' + secuencia(p), sal));
  reg = { ...reg, salRes: sal, porRes: await cif(reg.devk, await cif(kr, DK)), intentos: 0, esperaHasta: 0, resMod: Date.now() }; await ponerReg(reg);
}
// Regresa 'ok', 'mal' o 'espera' (demasiados intentos seguidos).
export async function probarRescate(clave, p) {
  reg ??= await leerReg(); if (!reg?.porRes) return 'mal';
  if (Date.now() < (reg.esperaHasta || 0)) return 'espera';
  try {
    const dentro = await des(reg.devk, reg.porRes), kr = await aes(await argon(clave + '\u0000' + secuencia(p), reg.salRes));
    await abrirCon(await des(kr, dentro)); reg = { ...reg, intentos: 0, esperaHasta: 0 }; await ponerReg(reg); return 'ok';
  } catch {
    const n = (reg.intentos || 0) + 1, espera = n >= 5 ? Math.min(24 * 3600e3, 30e3 * 2 ** (n - 5)) : 0;
    reg = { ...reg, intentos: n, esperaHasta: espera ? Date.now() + espera : 0 }; await ponerReg(reg); return 'mal';
  }
}

/* ---------- capa que usa el almacén para cifrar lo que guarda ---------- */
export const capa = {
  item: async it => ({ id: it.id, c: await cif(K, enc.encode(JSON.stringify(it))) }),
  deItem: async r => JSON.parse(dec.decode(await des(K, r.c))),
  texto: async t => cif(K, enc.encode(t || '')),
  deTexto: async c => dec.decode(await des(K, c)),
  blob: b => cifBlob(K, b),
  deBlob: (c, tipo) => desBlob(K, c, tipo),
  // Copias para USB: cada una con su secreto; se puede abrir con este dispositivo, con la llave de recuperación o con el código compartido.
  async nuevaCopia() {
    const s = rnd(20), ek = await hkdf(s, 'baul-copia');
    // porRec es la llave de datos envuelta con la llave de recuperación (la misma que guarda este dispositivo).
    return { ek, s, cabecera: { porMi: b64(await cif(K, s)), porRec: b64(reg.porRec), prueba: b64(await cif(ek, enc.encode('baul'))) } };
  },
  // Busca el secreto de una copia: primero con este dispositivo, luego con el código que dé la persona.
  async abrirCopia(cab, codigo) {
    const ok = async s => { const ek = await hkdf(s, 'baul-copia'); try { await des(ek, deB64(cab.prueba)); return { ek, s }; } catch { return null; } };
    if (K && cab.porMi) try { const r = await ok(await des(K, deB64(cab.porMi))); if (r) return r; } catch { }
    const u = codigo && deCodigo(codigo); if (!u) return null;
    const r = await ok(u); if (r) return r; // código compartido
    if (cab.porRec) try { const dk = await des(await hkdf(u, 'baul-recuperacion'), deB64(cab.porRec)); return await ok(await des(await aes(dk), deB64(cab.porMi))); } catch { } // llave de recuperación
    return null;
  },
  codigoDe: s => aCodigo(s),
  b64, deB64,
  // --- Copias v2: vinculadas a dispositivos main, con llave por archivo y permisos de 1 minuto ---
  async miDisp() { if (!reg.disp) { reg = { ...reg, disp: b64(rnd(9)) }; await ponerReg(reg); } return reg.disp; },
  async desdeS(s) { return { s, ek: await hkdf(s, 'baul-copia') }; },
  async entradaMain(s, nombre) { return { disp: await capa.miDisp(), nombre: nombre || 'Dispositivo', alta: Date.now(), porMi: b64(await cif(K, s)), porRec: b64(reg.porRec) }; },
  async nuevaCopia2(nombre) { const s = rnd(20), ek = await hkdf(s, 'baul-copia'); return { s, ek, prueba: b64(await cif(ek, enc.encode('baul'))), main: await capa.entradaMain(s, nombre) }; },
  async verificar(ll, s) { const ek = await hkdf(s, 'baul-copia'); try { await des(ek, deB64(ll.prueba)); return { s, ek }; } catch { return null; } },
  // Este dispositivo es main si alguna entrada se abre con su llave de datos.
  async comoMain(ll) {
    const yo = reg?.disp;
    for (const m of [...(ll.mains || [])].sort((a, b) => (b.disp === yo) - (a.disp === yo))) { try { const r = await capa.verificar(ll, await des(K, deB64(m.porMi))); if (r) return { ...r, disp: m.disp }; } catch { } }
    return null;
  },
  async conRecuperacion(ll, codigo) {
    const u = deCodigo(codigo); if (!u) return null; const kr = await hkdf(u, 'baul-recuperacion');
    for (const m of ll.mains || []) { try { const dk = await des(kr, deB64(m.porRec)); const r = await capa.verificar(ll, await des(await aes(dk), deB64(m.porMi))); if (r) return { ...r, disp: m.disp }; } catch { } }
    return null;
  },
  async llaveArchivo() { const raw = rnd(32); return { raw, k: await aes(raw) }; },
  importar: raw => aes(raw),
  codigoCorto: () => aCodigo(rnd(5)).slice(0, 9), // 8 caracteres: XXXX-XXXX
  async permiso(codigo, pasos, carga) {
    const sal = rnd(16), k = await aes(await argon(String(codigo).toUpperCase().replace(/[^A-Z2-7]/g, '') + '\u0000' + secuencia(pasos), sal));
    return { sal: b64(sal), carga: b64(await cif(k, enc.encode(JSON.stringify(carga)))) };
  },
  async abrirPermiso(p, codigo, pasos) {
    try { const k = await aes(await argon(String(codigo).toUpperCase().replace(/[^A-Z2-7]/g, '') + '\u0000' + secuencia(pasos), deB64(p.sal))); return JSON.parse(dec.decode(await des(k, deB64(p.carga)))); } catch { return null; }
  },
  cifJSON: async (k, o) => cif(k, enc.encode(JSON.stringify(o))),
  desJSON: async (k, u) => JSON.parse(dec.decode(await des(k, u))),
  cifBlob, desBlob,
};
