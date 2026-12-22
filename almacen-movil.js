// En el celular: guarda dentro del teléfono o en la carpeta Baul de una memoria USB. Mismo contrato que almacen-compu.js.
import { hacerZip, leerZip, sacar, sacarTexto } from './zip.js';
import { huella, abrirPdf } from './lector.js';
import { miniDeImagen, miniDeLienzo } from './imagen.js';
import { diaLocal } from './motor.js';
const puente = globalThis.Android;
globalThis.BAUL_MOVIL = true;
let db, C = null;
// Versión empresarial: todo lo que se guarda pasa por la capa de cifrado (boveda.js) y va a otra base de datos.
export function usarBoveda(capa) { C = capa; }
const eI = it => C ? C.item(it) : it, dI = r => C ? C.deItem(r) : r;
const eT = t => C ? C.texto(t) : t, dT = c => C && c != null ? C.deTexto(c) : c;
const eB = b => C ? C.blob(b) : b, dB = (c, tipo) => C && c ? C.deBlob(c, tipo) : c;
const abrirDB = () => db ??= new Promise((ok, mal) => {
  const r = indexedDB.open(C ? 'notas-boveda' : 'baul', 2);
  r.onupgradeneeded = () => { const d = r.result, hay = n => d.objectStoreNames.contains(n); if (!hay('items')) d.createObjectStore('items', { keyPath: 'id' }); for (const n of ['textos', 'archivos', 'minis']) if (!hay(n)) d.createObjectStore(n); };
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
// Un respaldo se divide en partes de hasta ~1.9 GB: un .zip normal no puede pasar de 4 GB y el iPhone sufre con archivos enormes.
const PARTE = () => globalThis.BAUL_PARTE || 1.9e9;
function agrupar(items) {
  const grupos = [[]]; let peso = 0;
  for (const i of items) {
    if (i.tam >= 0xffffffff - 1e6) continue; // más de 4 GB: no cabe en un .zip
    if (peso + i.tam > PARTE() && grupos.at(-1).length) { grupos.push([]); peso = 0; }
    grupos.at(-1).push(i); peso += i.tam;
  }
  return grupos;
}
async function entregarPartes(partes, listo, nota) {
  if (partes.length > 1 && globalThis.baulPartes) { globalThis.baulPartes(partes.map(p => ({ ...p, guardar: () => entregar(p.blob, p.nombre, 'guardar') })), nota); return null; }
  await entregar(partes[0].blob, partes[0].nombre, 'guardar');
  return listo + nota;
}
const grande = n => n ? ` ${n} archivo(s) de más de 4 GB no caben en un .zip; guárdalos aparte con «Guardar una copia».` : '';
async function respaldo(A, avance) {
  const items = (await A.lista()).items.filter(i => !i.borrado && !i.perdido), tx = await A.textos(), grupos = agrupar(items);
  const fecha = diaLocal(Date.now()), partes = [];
  for (const [n, g] of grupos.entries()) {
    const e = [];
    for (const i of g) { e.push({ nombre: 'archivos/' + i.id, blob: await A.blob(i.id) }); if (tx[i.id]) e.push({ nombre: `textos/${i.id}.txt`, blob: new Blob([tx[i.id]]) }); }
    e.push({ nombre: 'baul.json', blob: new Blob([JSON.stringify({ formato: 'baul', version: 1, parte: n + 1, partes: grupos.length, items: g.map(({ fis, fmod, cambio, perdido, ...r }) => r) })]) });
    partes.push({ blob: await hacerZip(e, (a, b) => avance?.(a + n * 1000, b + (grupos.length - 1) * 1000)), nombre: grupos.length > 1 ? `Baul-respaldo-${fecha}-parte${n + 1}de${grupos.length}.zip` : `Baul-respaldo-${fecha}.zip` });
  }
  return entregarPartes(partes, puente ? 'Elige dónde guardar el respaldo: el teléfono o una USB conectada.' : 'Respaldo listo. Guárdalo en Archivos o pásalo a otro dispositivo.', grande(items.length - grupos.flat().length));
}

// Exportar: tus archivos con su nombre real, en carpetas por tipo, más un índice que se abre en cualquier navegador.
const CARPETA = { foto: 'Fotos', imagen: 'Imágenes', pdf: 'PDF', documento: 'Documentos', tabla: 'Tablas de datos', presentacion: 'Presentaciones', audio: 'Audio', video: 'Video', otro: 'Otros' };
const TIPO = { foto: 'Foto', imagen: 'Imagen', pdf: 'PDF', documento: 'Documento', tabla: 'Tabla de datos', presentacion: 'Presentación', audio: 'Audio', video: 'Video', otro: 'Otro' };
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nombreSeguro = t => (t.replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_').replace(/^[. ]+|[. ]+$/g, '').slice(0, 120) || 'Sin nombre');
async function exportar(A, avance) {
  const items = (await A.lista()).items.filter(i => !i.borrado && !i.perdido).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), grupos = agrupar(items);
  const usados = new Set(), ruta = new Map(), parteDe = new Map(), fecha = diaLocal(Date.now()), np = grupos.length, tx = await A.textos();
  grupos.forEach((g, n) => g.forEach(i => {
    const base = `${CARPETA[i.tipo] || 'Otros'}/${nombreSeguro(i.nombre)}`, ext = i.ext ? '.' + i.ext : '';
    let r = base + ext, k = 2; while (usados.has(r.toLowerCase())) r = `${base} (${k++})${ext}`;
    usados.add(r.toLowerCase()); ruta.set(i.id, r); parteDe.set(i.id, n + 1);
  }));
  const zona = z => ['municipio', 'estado', 'pais', 'region', 'continente'].map(k => z?.[k]).filter(Boolean).join(', ');
  const indice = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Índice de Baúl</title>
<style>body{font:15px/1.45 system-ui,sans-serif;margin:24px;color:#15231f}h1{margin:0 0 4px}p{color:#54645e}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:7px 9px;border-bottom:1px solid #d5dcd4;vertical-align:top}th{background:#eef1ec;position:sticky;top:0}a{color:#14524a}</style>
<h1>Índice de Baúl</h1><p>Exportado el ${esc(fecha)} · ${items.length} archivos${np > 1 ? ` en ${np} partes` : ''}. Toca un nombre para abrir el archivo (descomprime todas las partes en la misma carpeta).</p>
<table><tr><th>Nombre</th><th>Qué es</th><th>Fecha</th><th>Zona</th><th>Etiquetas</th><th>Descripción</th>${np > 1 ? '<th>Parte</th>' : ''}</tr>
${items.filter(i => ruta.has(i.id)).map(i => `<tr><td><a href="${esc(encodeURI(ruta.get(i.id)))}">${esc(i.nombre)}</a>${i.imp ? ' ★' : ''}</td><td>${esc(TIPO[i.tipo] || 'Otro')}</td><td>${esc(i.fecha || diaLocal(i.creado))}</td><td>${esc(zona(i.zona))}</td><td>${esc((i.etiquetas || []).join(', '))}</td><td>${esc(i.desc)}</td>${np > 1 ? `<td>${parteDe.get(i.id)}</td>` : ''}</tr>`).join('\n')}
</table></html>`;
  const partes = [];
  for (const [n, g] of grupos.entries()) {
    const e = [{ nombre: 'Índice de Baúl.html', blob: new Blob([indice], { type: 'text/html' }) }];
    for (const i of g) e.push({ nombre: ruta.get(i.id), blob: await A.blob(i.id) });
    // Para que Baúl pueda buscar en la USB: datos de todos los archivos y el texto de los de esta parte.
    e.push({ nombre: 'Baúl (no borrar)/datos.json', blob: new Blob([JSON.stringify({ formato: 'baul-exportado', version: 1, parte: n + 1, partes: np, fecha,
      items: items.filter(i => ruta.has(i.id)).map(({ fis, fmod, cambio, perdido, ...r }) => ({ ...r, ruta: ruta.get(r.id), parte: parteDe.get(r.id) })),
      textos: Object.fromEntries(g.filter(i => tx[i.id]).map(i => [i.id, tx[i.id]])) })], { type: 'application/json' }) });
    partes.push({ blob: await hacerZip(e, (a, b) => avance?.(a + n * 1000, b + (np - 1) * 1000)), nombre: np > 1 ? `Baul-exportado-${fecha}-parte${n + 1}de${np}.zip` : `Baul-exportado-${fecha}.zip` });
  }
  return entregarPartes(partes, 'Listo. Elige «Guardar en Archivos» y luego tu memoria USB.', grande(items.length - grupos.flat().length));
}
const urls = new Map(), minis = new Map();
// Memoria USB: se leen los .zip exportados directo de la memoria; nada se copia a Baúl hasta que lo pidas.
const enUsb = new Map();
async function deUsb(id) {
  const u = enUsb.get(id);
  if (!u.e) throw new Error(`Este archivo está en la parte ${u.parte} de la exportación. Ábrela también desde «Memoria USB».`);
  try { const b = await sacar(u.e); return u.fk ? await C.desBlob(u.fk, b) : u.ek ? await C.desBlob(u.ek, b) : b; } catch { throw new Error('No se pudo leer el archivo de la memoria USB. Revisa que siga conectada.'); }
}
async function abrirUsb(files) {
  const items = new Map(), textos = {}; let malos = 0;
  for (const f of files) {
    try {
      const z = await leerZip(f), d = JSON.parse(await sacarTexto(z.get('Baúl (no borrar)/datos.json')));
      if (d.formato !== 'baul-exportado' || !Array.isArray(d.items)) throw 0;
      for (const i of d.items) {
        if (!i || !/^[a-z0-9]{16}$/.test(i.id) || typeof i.nombre !== 'string') continue;
        const e = z.get(i.ruta), v = items.get(i.id);
        if (!v || (!v.e && e)) items.set(i.id, { it: i, e, parte: i.parte });
      }
      for (const [k, t] of Object.entries(d.textos || {})) if (typeof t === 'string') textos[k] = t;
    } catch { malos++; }
  }
  for (const [id, u] of items) enUsb.set('U' + id, u);
  return { lista: [...items.values()].map(u => ({ ...u.it, falta: !u.e })), textos, malos };
}
// --- Versión empresarial: copias cifradas para USB, vinculadas a uno o más «dispositivos main». ---
// La copia (.zip) trae cada archivo con su propia llave. El archivo «Renglon-llaves» (pequeño, junto a la copia)
// guarda quién es main y los permisos de 1 minuto para ver archivos en otro dispositivo.
const nombreLlaves = id => `Renglon-llaves-${id.slice(0, 6)}.json`;
const MAX_MAINS = 3, VENTANA = 60000;
let copia = null; // { ll, nombre, s, ek, modo, textos, mudar, permiso }
async function copiaCifrada(A, avance) {
  const items = (await A.lista()).items.filter(i => !i.borrado && !i.perdido), grupos = agrupar(items), tx = await A.textos();
  const fecha = diaLocal(Date.now()), np = grupos.length, c = await C.nuevaCopia2('Dispositivo main'), id = id16(), parteDe = new Map(), fks = {};
  grupos.forEach((g, n) => g.forEach(i => parteDe.set(i.id, n + 1)));
  const lista = items.filter(i => parteDe.has(i.id)).map(({ fis, fmod, cambio, perdido, ...r }) => ({ ...r, parte: parteDe.get(r.id) })), partes = [];
  for (const [n, g] of grupos.entries()) {
    const e = [{ nombre: 'cabecera.json', blob: new Blob([JSON.stringify({ formato: 'baul-cifrado', version: 2, id, parte: n + 1, partes: np, fecha })]) },
      { nombre: 'indice', blob: new Blob([await C.cifJSON(c.ek, { items: lista, textos: Object.fromEntries(g.filter(i => tx[i.id]).map(i => [i.id, tx[i.id]])) })]) }];
    for (const i of g) { const f = await C.llaveArchivo(); fks[i.id] = C.b64(f.raw); e.push({ nombre: 'a/' + i.id, blob: await C.cifBlob(f.k, await A.blob(i.id)) }); }
    partes.push({ blob: await hacerZip(e, (a, b) => avance?.(a + n * 1000, b + (np - 1) * 1000)), nombre: np > 1 ? `Renglon-copia-${fecha}-parte${n + 1}de${np}.zip` : `Renglon-copia-${fecha}.zip` });
  }
  const ll = { formato: 'baul-llaves', version: 2, id, fecha, partes: np, prueba: c.prueba, mains: [c.main], archivos: C.b64(await C.cifJSON(c.ek, fks)), permisos: [] };
  partes.push({ blob: new Blob([JSON.stringify(ll)], { type: 'application/json' }), nombre: nombreLlaves(id) });
  return entregarPartes(partes, '', `Guarda ${partes.length === 2 ? 'los 2 archivos' : `los ${partes.length} archivos`} en la misma carpeta de tu memoria USB.${grande(items.length - grupos.flat().length)}`);
}
const vigentes = l => (l || []).filter(p => Math.abs(Date.now() - p.creado) < 5 * 60000);
async function abrirCifrada(files, o = {}) {
  const zips = [], lls = [];
  for (const f of files) {
    if (/\.json$/i.test(f.name) || f.type === 'application/json') { try { const j = JSON.parse(await f.text()); if (j.formato === 'baul-llaves') lls.push({ j, nombre: f.name }); } catch { } continue; }
    try { const z = await leerZip(f), cab = JSON.parse(await sacarTexto(z.get('cabecera.json'))); if (cab.formato !== 'baul-cifrado') throw 0; zips.push({ z, cab }); } catch { }
  }
  if (!zips.length && !lls.length) return { malos: files.length };
  if (zips.some(x => x.cab.version !== 2) && !lls.length) return abrirCifradaV1(files, o.rec);
  if (!lls.length) return { faltaLlaves: true };
  if (!zips.length) return { faltaCopia: true };
  const { j: ll, nombre } = lls.find(x => zips.some(z => z.cab.id === x.j.id)) || lls[0];
  const mias = zips.filter(z => z.cab.id === ll.id);
  let acceso = await C.comoMain(ll), modo = acceso && 'main', carga = null, permiso = null;
  if (!acceso && o.rec) { acceso = await C.conRecuperacion(ll, o.rec); if (acceso) modo = 'rec'; else return { necesita: true, recMal: true }; }
  if (!acceso && o.codigo) {
    const enTiempo = [...(ll.permisos || [])].sort((a, b) => b.creado - a.creado).filter(p => { const t = Date.now() - p.creado; return t <= VENTANA + 5000 && t >= -30000; });
    if (!enTiempo.length) return { necesita: true, vencido: true };
    for (const p of enTiempo) { carga = await C.abrirPermiso(p, o.codigo, o.pasos); if (carga) { permiso = p; break; } }
    if (!carga) return { necesita: true, codigoMal: true };
    if (permiso.tipo === 'main') { acceso = await C.verificar(ll, C.deB64(carga.s)); if (!acceso) return { necesita: true, codigoMal: true }; modo = 'alta'; }
    else modo = 'ver';
  }
  if (!modo) return { necesita: true };
  let items = [], textos = {}, fks = {};
  if (modo === 'ver') { items = carga.items || []; textos = carga.textos || {}; fks = carga.fks || {}; }
  else {
    fks = await C.desJSON(acceso.ek, C.deB64(ll.archivos)); const vistos = new Set();
    for (const { z } of mias) { try { const d = await C.desJSON(acceso.ek, new Uint8Array(await (await sacar(z.get('indice'))).arrayBuffer())); for (const i of d.items || []) if (!vistos.has(i.id)) { vistos.add(i.id); items.push(i); } Object.assign(textos, d.textos || {}); } catch { } }
  }
  const lista = [];
  for (const i of items) {
    if (!i || !/^[a-z0-9]{16}$/.test(i.id) || typeof i.nombre !== 'string' || !fks[i.id]) continue;
    const z = mias.find(x => x.z.has('a/' + i.id)), soloVer = modo === 'ver';
    enUsb.set('U' + i.id, { it: i, e: z?.z.get('a/' + i.id), fk: await C.importar(C.deB64(fks[i.id])), parte: i.parte, soloVer });
    lista.push({ ...i, falta: !z, soloVer });
  }
  copia = { ll, nombre, s: acceso?.s, ek: acceso?.ek, modo, textos, mudar: carga?.mudar || null, permiso };
  return { lista, textos, modo, malos: 0 };
}
// Información para la pantalla de dispositivos main.
async function infoCopia() {
  if (!copia) return null; const yo = await C.miDisp();
  return { modo: copia.modo, mains: (copia.ll.mains || []).map(m => ({ disp: m.disp, nombre: m.nombre, alta: m.alta, esEste: m.disp === yo })), max: MAX_MAINS, esMain: (copia.ll.mains || []).some(m => m.disp === yo) };
}
const puedeTodo = () => copia && ['main', 'rec', 'alta'].includes(copia.modo);
// Los cambios al archivo de llaves se guardan al tocar un botón (iOS pide un toque para abrir «Guardar en Archivos»).
const paraGuardar = (hacer, despues) => ({ guardar: async () => { const ll = hacer(); await entregar(new Blob([JSON.stringify(ll)], { type: 'application/json' }), copia.nombre, 'guardar'); copia.ll = ll; despues?.(); } });
// Permiso para VER archivos elegidos en otro dispositivo: código de 1 minuto + 4 pasos de entrega.
async function permisoVer(ids, pasos) {
  if (!puedeTodo()) throw new Error('Solo un dispositivo main puede compartir.');
  const fks = await C.desJSON(copia.ek, C.deB64(copia.ll.archivos)), sel = ids.map(id => enUsb.get('U' + id)).filter(Boolean);
  const carga = { items: sel.map(u => u.it), textos: Object.fromEntries(sel.filter(u => copia.textos[u.it.id]).map(u => [u.it.id, copia.textos[u.it.id]])), fks: Object.fromEntries(sel.map(u => [u.it.id, fks[u.it.id]])) };
  const codigo = C.codigoCorto(), p = { tipo: 'ver', id: id16(), creado: 0, ...await C.permiso(codigo, pasos, carga) };
  return { codigo, get creado() { return p.creado; }, ...paraGuardar(() => { p.creado = Date.now(); return { ...copia.ll, permisos: [...vigentes(copia.ll.permisos), p] }; }) };
}
// Permiso para registrar OTRO dispositivo como main (o mudar: el nuevo reemplaza a este).
async function permisoMain(pasos, mudar) {
  if (!puedeTodo()) throw new Error('Solo un dispositivo main puede hacer esto.');
  if (!mudar && (copia.ll.mains || []).length >= MAX_MAINS) throw new Error(`Ya hay ${MAX_MAINS} dispositivos main. Elimina uno antes de agregar otro.`);
  const codigo = C.codigoCorto(), p = { tipo: 'main', id: id16(), creado: 0, ...await C.permiso(codigo, pasos, { s: C.b64(copia.s), mudar: mudar ? await C.miDisp() : null }) };
  return { codigo, get creado() { return p.creado; }, ...paraGuardar(() => { p.creado = Date.now(); return { ...copia.ll, permisos: [...vigentes(copia.ll.permisos), p] }; }) };
}
// Este dispositivo queda registrado como main (después de un permiso de alta o con la llave de recuperación).
async function registrarMain(nombre) {
  if (!puedeTodo()) throw new Error('No tienes permiso para registrarte como main.');
  const e = await C.entradaMain(copia.s, nombre), mudar = copia.mudar;
  const mains = (copia.ll.mains || []).filter(m => m.disp !== e.disp && m.disp !== mudar);
  if (mains.length >= MAX_MAINS) throw new Error(`Ya hay ${MAX_MAINS} dispositivos main. Pide que eliminen uno.`);
  return paraGuardar(() => ({ ...copia.ll, mains: [...mains, e], permisos: vigentes(copia.ll.permisos).filter(p => p.id !== copia.permiso?.id) }), () => { copia.modo = 'main'; copia.mudar = null; });
}
async function eliminarMain(disp) {
  if (!puedeTodo()) throw new Error('Solo un dispositivo main puede hacer esto.');
  return paraGuardar(() => ({ ...copia.ll, mains: (copia.ll.mains || []).filter(m => m.disp !== disp) }));
}
// Copias hechas antes de esta versión (formato 1): se siguen abriendo igual que antes.
async function abrirCifradaV1(files, codigo) {
  const items = new Map(), textos = {}; let malos = 0, falta = 0;
  for (const f of files) {
    let z, cab;
    try { z = await leerZip(f); cab = JSON.parse(await sacarTexto(z.get('cabecera.json'))); if (cab.formato !== 'baul-cifrado') throw 0; } catch { malos++; continue; }
    const llave = await C.abrirCopia(cab, codigo);
    if (!llave) { falta++; continue; }
    try {
      const d = await C.desJSON(llave.ek, new Uint8Array(await (await sacar(z.get('indice'))).arrayBuffer()));
      for (const i of d.items || []) {
        if (!i || !/^[a-z0-9]{16}$/.test(i.id) || typeof i.nombre !== 'string') continue;
        const e = z.get('a/' + i.id), v = items.get(i.id);
        if (!v || (!v.e && e)) items.set(i.id, { it: i, e, ek: e ? llave.ek : null, parte: i.parte });
      }
      Object.assign(textos, d.textos || {});
    } catch { malos++; }
  }
  if (!items.size && falta) return { necesita: true, v1: true, recMal: !!codigo };
  for (const [id, u] of items) enUsb.set('U' + id, u);
  copia = null;
  return { lista: [...items.values()].map(u => ({ ...u.it, falta: !u.e })), textos, malos, modo: 'main' };
}
function cerrarUsb() { copia = null; for (const id of enUsb.keys()) { const u = urls.get(id); if (u) URL.revokeObjectURL(u); urls.delete(id); soltarMini(id); } enUsb.clear(); }
const soltarMini = id => { const p = minis.get(id); minis.delete(id); p?.then(u => URL.revokeObjectURL(u)).catch(() => { }); };
// Las miniaturas se hacen de una en una, para no llenar la memoria del iPhone.
let cola = Promise.resolve();
const enCola = f => { const p = cola.then(f, f); cola = p.catch(() => { }); return p; };
const IMG = /^(jpe?g|jfif|png|gif|webp|avif|bmp|heic|heif)$/;
async function hacerMini(it, blob) {
  try {
    if (IMG.test(it.ext)) return await miniDeImagen(blob);
    if (it.ext === 'pdf') {
      const tarea = await abrirPdf(blob);
      try { const p = await (await tarea.promise).getPage(1), v = p.getViewport({ scale: 1 }), e = 480 / Math.max(v.width, v.height), vv = p.getViewport({ scale: e }), c = document.createElement('canvas'); c.width = vv.width; c.height = vv.height; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await p.render({ canvasContext: g, viewport: vv }).promise; return await miniDeLienzo(c); }
      finally { tarea.destroy(); }
    }
  } catch (e) { console.warn('miniatura', e); }
  return null;
}
const tel = {
  movil: true,
  lista: async () => { navigator.storage?.persist?.(); return { items: (await Promise.all((await trans(['items'], 'readonly', t => t.objectStore('items').getAll())).map(dI))).sort((a, b) => a.creado - b.creado) }; },
  textos: async () => { const r = {}; await trans(['textos'], 'readonly', t => { t.objectStore('textos').openCursor().onsuccess = e => { const c = e.target.result; if (c) { r[c.key] = c.value; c.continue(); } }; }); if (C) for (const k in r) r[k] = await dT(r[k]); return r; },
  guardar: async (blob, meta, texto) => {
    const it = { ...meta, id: meta.id || id16(), tam: blob.size, hash: await huella(blob), creado: meta.creado || Date.now() };
    it.mod ||= it.creado; delete it.fis; delete it.fmod;
    const limpio = new Blob([blob], { type: blob.type }); urls.delete(it.id); soltarMini(it.id);
    const m = await hacerMini(it, blob), [ri, rt, ra, rm] = [await eI(it), await eT(texto), await eB(limpio), m && await eB(m)];
    await trans(['items', 'textos', 'archivos', 'minis'], 'readwrite', t => { t.objectStore('items').put(ri); t.objectStore('textos').put(rt, it.id); t.objectStore('archivos').put(ra, it.id); if (rm) t.objectStore('minis').put(rm, it.id); else t.objectStore('minis').delete(it.id); });
    return it;
  },
  // Miniatura pequeña: la lista nunca carga la foto completa.
  mini: async it => {
    if (minis.has(it.id)) return minis.get(it.id);
    const p = (async () => {
      const u = enUsb.has(it.id); let b = u ? null : await dB(await trans(['minis'], 'readonly', t => t.objectStore('minis').get(it.id)), 'image/jpeg');
      if (!b) { b = await enCola(async () => hacerMini(it, await tel.blob(it.id))); if (b && !u) { const g = await eB(b); await trans(['minis'], 'readwrite', t => { t.objectStore('minis').put(g, it.id); }).catch(() => { }); } }
      if (!b) throw new Error('sin miniatura');
      return URL.createObjectURL(b);
    })();
    minis.set(it.id, p); p.catch(() => minis.delete(it.id));
    return p;
  },
  texto: async (id, texto, lectura, extra = {}) => {
    const r = await trans(['items'], 'readonly', t => t.objectStore('items').get(id));
    if (!r) throw new Error('No existe');
    const it = { ...(await dI(r)), ...extra, lectura }, ri = await eI(it), rt = await eT(texto);
    await trans(['items', 'textos'], 'readwrite', t => { t.objectStore('items').put(ri); t.objectStore('textos').put(rt, id); });
    return it;
  },
  uso: async () => { try { const e = await navigator.storage.estimate(); return { usado: e.usage || 0, cupo: e.quota || 0 }; } catch { return null; } },
  ocr: !puente,
  meta: async l => { const g = await Promise.all(l.map(eI)); return trans(['items'], 'readwrite', t => { g.forEach(i => t.objectStore('items').put(i)); }); },
  borrar: ids => { ids.forEach(soltarMini); return trans(['items', 'textos', 'archivos', 'minis'], 'readwrite', t => { for (const i of ids) for (const s of ['items', 'textos', 'archivos', 'minis']) t.objectStore(s).delete(i); }); },
  blob: async id => { if (enUsb.has(id)) return deUsb(id); const b = await trans(['archivos'], 'readonly', t => t.objectStore('archivos').get(id)); if (!b) throw new Error('El archivo ya no está.'); return dB(b); },
  url: async (it, mime) => { if (!urls.has(it.id)) { const b = await tel.blob(it.id); urls.set(it.id, URL.createObjectURL(mime ? new Blob([b], { type: mime }) : b)); } return urls.get(it.id); },
  abrir: async it => entregar(await tel.blob(it.id), nombreDe(it), 'abrir'),
  copia: async it => entregar(await tel.blob(it.id), nombreDe(it), 'guardar'),
  respaldo: avance => C ? copiaCifrada(tel, avance) : respaldo(tel, avance),
  get exportar() { return C ? undefined : avance => exportar(tel, avance); },
  get boveda() { return !!C; },
  abrirUsb: (f, o) => C ? abrirCifrada(f, o || {}) : abrirUsb(f), cerrarUsb,
  usb: { info: () => infoCopia(), permisoVer, permisoMain, registrarMain, eliminarMain, puedeTodo: () => !!puedeTodo() },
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
