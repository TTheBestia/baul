// En el celular: guarda dentro del teléfono o en la carpeta Baul de una memoria USB. Mismo contrato que almacen-compu.js.
import { hacerZip } from './zip.js';
import { huella } from './lector.js';
import { diaLocal } from './motor.js';
const puente = globalThis.Android;
globalThis.BAUL_MOVIL = true;
let db;
const abrirDB = () => db ??= new Promise((ok, mal) => {
  const r = indexedDB.open('baul', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('items', { keyPath: 'id' }); r.result.createObjectStore('textos'); r.result.createObjectStore('archivos'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
});
const trans = async (ts, modo, f) => {
  const d = await abrirDB();
  return new Promise((ok, mal) => {
    const t = d.transaction(ts, modo, modo === 'readwrite' ? { durability: 'strict' } : undefined); let r;
    t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => mal(new Error(t.error?.name === 'QuotaExceededError' ? 'No hay espacio suficiente en el teléfono.' : 'No se pudo guardar: ' + (t.error?.message || 'error'))); r = f(t);
  });
};
const id16 = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
const nombreDe = it => (it.nombre + (it.ext ? '.' + it.ext : '')).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_');

// Pasa un archivo a Android por partes para no llenar la memoria.
async function pasar(blob, nombre, accion) {
  const k = puente.empezar(nombre);
  if (k < 0) throw new Error('No hay espacio para preparar el archivo.');
  for (let i = 0; i < blob.size; i += 786432) {
    const b = new Uint8Array(await blob.slice(i, i + 786432).arrayBuffer()); let s = '';
    for (let j = 0; j < b.length; j += 8192) s += String.fromCharCode.apply(null, b.subarray(j, j + 8192));
    if (!puente.escribir(k, btoa(s))) throw new Error('No hay espacio suficiente en el teléfono.');
  }
  if (!puente.terminar(k, accion)) throw new Error('Ninguna app del teléfono puede abrir este archivo.');
}
async function entregar(blob, nombre, accion) {
  if (puente) return pasar(blob, nombre, accion);
  // iPhone: se usa el menú Compartir (Guardar en Archivos, abrir con otra app, AirDrop…).
  const f = new File([blob], nombre, { type: blob.type || 'application/octet-stream' });
  if (navigator.canShare?.({ files: [f] })) {
    const compartir = () => navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') throw e; });
    try { return await compartir(); }
    catch (e) {
      // Si tardó en prepararse, iOS pide un toque nuevo para abrir el menú.
      if (e.name === 'NotAllowedError' && globalThis.baulAccion) return globalThis.baulAccion('Listo.', accion === 'abrir' ? 'Abrir' : 'Guardar', compartir);
      throw e;
    }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function respaldo(A, avance) {
  const items = (await A.lista()).items.filter(i => !i.borrado && !i.perdido), tx = await A.textos(), e = [];
  for (const i of items) { e.push({ nombre: 'archivos/' + i.id, blob: await A.blob(i.id) }); if (tx[i.id]) e.push({ nombre: `textos/${i.id}.txt`, blob: new Blob([tx[i.id]]) }); }
  e.push({ nombre: 'baul.json', blob: new Blob([JSON.stringify({ formato: 'baul', version: 1, items: items.map(({ fis, fmod, cambio, perdido, ...r }) => r) })]) });
  await entregar(await hacerZip(e, avance), `Baul-respaldo-${diaLocal(Date.now())}.zip`, 'guardar');
  return puente ? 'Elige dónde guardar el respaldo: el teléfono o una USB conectada.' : 'Respaldo listo. Guárdalo en Archivos o pásalo a otro dispositivo.';
}
const urls = new Map();
const tel = {
  movil: true,
  lista: async () => { navigator.storage?.persist?.(); return { items: (await trans(['items'], 'readonly', t => t.objectStore('items').getAll())).sort((a, b) => a.creado - b.creado) }; },
  textos: async () => { const r = {}; await trans(['textos'], 'readonly', t => { t.objectStore('textos').openCursor().onsuccess = e => { const c = e.target.result; if (c) { r[c.key] = c.value; c.continue(); } }; }); return r; },
  guardar: async (blob, meta, texto) => {
    const it = { ...meta, id: meta.id || id16(), tam: blob.size, hash: await huella(blob), creado: meta.creado || Date.now() };
    it.mod ||= it.creado; delete it.fis; delete it.fmod;
    const limpio = new Blob([blob], { type: blob.type }); urls.delete(it.id);
    await trans(['items', 'textos', 'archivos'], 'readwrite', t => { t.objectStore('items').put(it); t.objectStore('textos').put(texto, it.id); t.objectStore('archivos').put(limpio, it.id); });
    return it;
  },
  meta: l => trans(['items'], 'readwrite', t => { l.forEach(i => t.objectStore('items').put(i)); }),
  borrar: ids => trans(['items', 'textos', 'archivos'], 'readwrite', t => { for (const i of ids) for (const s of ['items', 'textos', 'archivos']) t.objectStore(s).delete(i); }),
  blob: async id => { const b = await trans(['archivos'], 'readonly', t => t.objectStore('archivos').get(id)); if (!b) throw new Error('El archivo ya no está.'); return b; },
  url: async (it, mime) => { if (!urls.has(it.id)) { const b = await tel.blob(it.id); urls.set(it.id, URL.createObjectURL(mime ? new Blob([b], { type: mime }) : b)); } return urls.get(it.id); },
  abrir: async it => entregar(await tel.blob(it.id), nombreDe(it), 'abrir'),
  copia: async it => entregar(await tel.blob(it.id), nombreDe(it), 'guardar'),
  respaldo: avance => respaldo(tel, avance),
  vigilar: () => { },
};

// --- Memoria USB: mismos archivos que usa el programa de la compu (Baul/Datos) ---
const RESERV = /^(con|prn|aux|nul|com\d|lpt\d)$/i;
function limpiarNombre(s) {
  s = s.replace(/[\u0000-\u001f\u007f-\u009f<>:"/\\|?*]/g, '_').replace(/^[. ]+|[. ]+$/g, '');
  const r = [...s]; if (r.length > 80) s = r.slice(0, 80).join('').replace(/[. ]+$/, '');
  if (!s || RESERV.test(s)) s = 'archivo_' + s;
  return s;
}
const SIN_USB = 'No se pudo usar la memoria USB. Revisa que siga conectada y tenga espacio.';
const leerJSON = p => { const t = puente.usbLeerTexto(p); if (t == null) return null; try { return JSON.parse(t); } catch { return undefined; } };
let IDX = null;
function cargarIdx() {
  let l = leerJSON('indice.json');
  if (!Array.isArray(l)) {
    const b = leerJSON('indice.json.bak');
    if (Array.isArray(b)) l = b;
    else if (l === null && b == null) l = [];
    else throw new Error('El índice de la USB está dañado. Abre la USB una vez en la compu para repararlo.');
  }
  IDX = l.filter(i => i && /^[a-z0-9]{16}$/.test(i.id) && i.fis);
}
function persistir() {
  const viejo = puente.usbLeerTexto('indice.json');
  if (viejo) { try { JSON.parse(viejo); puente.usbEscribirTexto('indice.json.bak', viejo); } catch { } }
  if (!puente.usbEscribirTexto('indice.json', JSON.stringify(IDX, null, 1))) throw new Error(SIN_USB);
}
const EDITABLES = ['nombre', 'tipo', 'desc', 'zona', 'fecha', 'imp', 'etiquetas', 'lectura', 'mod', 'borrado'];
const aplicar = (d, n) => { for (const k of EDITABLES) d[k] = n[k]; d.etiquetas ||= []; };
async function escribirUsb(ruta, blob) {
  const k = puente.usbEmpezar(ruta);
  if (k < 0) throw new Error(SIN_USB);
  for (let i = 0; i < blob.size; i += 786432) {
    const b = new Uint8Array(await blob.slice(i, i + 786432).arrayBuffer()); let s = '';
    for (let j = 0; j < b.length; j += 8192) s += String.fromCharCode.apply(null, b.subarray(j, j + 8192));
    if (!puente.escribir(k, btoa(s))) throw new Error(SIN_USB);
  }
  if (!puente.usbTerminar(k)) throw new Error(SIN_USB);
  return JSON.parse(puente.usbInfo(ruta));
}
const urlsUsb = new Map();
const usb = {
  movil: true,
  lista: async () => {
    cargarIdx();
    const fs = new Map(JSON.parse(puente.usbListar('archivos') || '[]').map(f => [f.n, f]));
    return { items: IDX.map(i => { const c = { ...i, etiquetas: i.etiquetas || [], zona: i.zona || {} }, f = fs.get(i.fis); if (!f) c.perdido = true; else { const d = Math.round(f.m / 1000) - i.fmod; c.cambio = f.s !== i.tam || d > 3 || d < -3; } return c; }) };
  },
  textos: async () => {
    if (!IDX) cargarIdx();
    const r = {}, ids = new Set(IDX.map(i => i.id));
    for (const f of JSON.parse(puente.usbListar('textos') || '[]')) {
      const id = f.n.replace(/\.txt$/, '');
      if (ids.has(id) && f.s > 0) { const t = puente.usbLeerTexto('textos/' + f.n); if (t) r[id] = t; }
    }
    return r;
  },
  guardar: async (blob, meta, texto) => {
    const it = { id: /^[a-z0-9]{16}$/.test(meta.id) ? meta.id : id16(), ext: /^[a-z0-9_]{1,12}$/.test(meta.ext) ? meta.ext : '', creado: meta.creado || Date.now() };
    aplicar(it, meta); it.mod ||= it.creado; it.hash = await huella(blob);
    it.fis = limpiarNombre(it.nombre) + ' [' + id16().slice(0, 6) + ']' + (it.ext ? '.' + it.ext : '');
    const inf = await escribirUsb('archivos/' + it.fis, blob);
    if (!inf) throw new Error(SIN_USB);
    it.tam = inf.s; it.fmod = Math.round(inf.m / 1000);
    if (!puente.usbEscribirTexto('textos/' + it.id + '.txt', texto)) { puente.usbBorrar('archivos/' + it.fis); throw new Error(SIN_USB); }
    const k = IDX.findIndex(x => x.id === it.id), viejo = IDX[k];
    if (viejo) IDX[k] = it; else IDX.push(it);
    try { persistir(); } catch (e) { if (viejo) IDX[k] = viejo; else IDX.pop(); puente.usbBorrar('archivos/' + it.fis); throw e; }
    if (viejo && viejo.fis !== it.fis) puente.usbBorrar('archivos/' + viejo.fis);
    urlsUsb.delete(it.id);
    return it;
  },
  meta: async l => {
    const antes = [];
    for (const n of l) { const i = IDX.find(x => x.id === n.id); if (i) { antes.push([i, { ...i }]); aplicar(i, n); } }
    try { persistir(); } catch (e) { for (const [i, v] of antes) Object.assign(i, v); throw e; }
  },
  texto: async (id, t, lectura) => {
    const i = IDX.find(x => x.id === id); if (!i) throw new Error('No existe');
    const b = await usb.blob(id), inf = JSON.parse(puente.usbInfo('archivos/' + i.fis));
    Object.assign(i, { hash: await huella(b), tam: inf.s, fmod: Math.round(inf.m / 1000), lectura, mod: Date.now() });
    if (!puente.usbEscribirTexto('textos/' + id + '.txt', t)) throw new Error(SIN_USB);
    persistir(); return { ...i };
  },
  borrar: async ids => {
    const quitar = IDX.filter(i => ids.includes(i.id) && i.borrado > 0), antes = IDX;
    IDX = IDX.filter(i => !quitar.includes(i));
    try { persistir(); } catch (e) { IDX = antes; throw e; }
    for (const i of quitar) { puente.usbBorrar('archivos/' + i.fis); puente.usbBorrar('textos/' + i.id + '.txt'); }
  },
  blob: async id => {
    const i = IDX.find(x => x.id === id), k = i ? puente.usbAbrirLectura('archivos/' + i.fis) : -1;
    if (k < 0) throw new Error('El archivo ya no está en la memoria USB.');
    const partes = [];
    for (; ;) {
      const s = puente.usbLeerTrozo(k, 786432);
      if (s == null) throw new Error('Se perdió la conexión con la memoria USB.');
      if (!s) break;
      const t = atob(s), b = new Uint8Array(t.length); for (let j = 0; j < t.length; j++) b[j] = t.charCodeAt(j);
      partes.push(b); await null;
    }
    return new Blob(partes);
  },
  url: async (it, mime) => { if (!urlsUsb.has(it.id)) { const b = await usb.blob(it.id); urlsUsb.set(it.id, URL.createObjectURL(mime ? new Blob([b], { type: mime }) : b)); } return urlsUsb.get(it.id); },
  abrir: async it => { const i = IDX.find(x => x.id === it.id); if (!i || !puente.usbAbrirDoc('archivos/' + i.fis, nombreDe(it))) throw new Error('Ninguna app del teléfono puede abrir este archivo.'); },
  copia: async it => entregar(await usb.blob(it.id), nombreDe(it), 'guardar'),
  respaldo: avance => respaldo(usb, avance),
  vigilar: () => { },
};

let estado = null;
try { estado = puente?.usbEstado ? JSON.parse(puente.usbEstado() || 'null') : null; } catch { }
export const almacen = estado?.activo ? usb : tel;
almacen.donde = puente?.usbEstado ? { tipo: estado?.activo ? 'usb' : 'telefono', nombre: estado?.nombre || 'USB', falta: !!estado && !estado.activo } : null;
almacen.elegirUSB = () => puente.usbElegir();
almacen.usarTelefono = () => puente.usbSoltar();
