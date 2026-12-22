// Notas: app de notas que funciona de verdad. Es la cara visible de la versión empresarial de Baúl.
// Los archivos de Baúl se abren al tocar las secciones de abajo en el orden de la combinación de cada usuario.
import * as V from './boveda.js';

const $ = s => document.querySelector(s);
function h(tag, at, ...hijos) {
  const [t, ...cl] = tag.split('.'), e = document.createElement(t);
  if (cl.length) e.className = cl.join(' ');
  if (at && (typeof at !== 'object' || at instanceof Node || Array.isArray(at))) { hijos.unshift(at); at = null; }
  for (const [k, v] of Object.entries(at || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); }
  for (const c of hijos.flat(9)) if (c != null && c !== false) e.append(c instanceof Node ? c : String(c));
  return e;
}
const svg = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = d; return s; };
export const SECCIONES = [
  ['n', 'Notas', '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>'],
  ['f', 'Favoritas', '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'],
  ['c', 'Carpetas', '<path d="M3 6h6l2 2h10v11H3z"/>'],
  ['b', 'Buscar', '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'],
  ['p', 'Papelera', '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'],
  ['a', 'Ajustes', '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'],
];

/* ---------- notas guardadas (sin cifrar: son la fachada) ---------- */
let db;
const abrirDB = () => db ??= new Promise((ok, mal) => { const r = indexedDB.open('notas', 1); r.onupgradeneeded = () => r.result.createObjectStore('n', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
const todas = async () => { const d = await abrirDB(); return new Promise(ok => { const r = d.transaction('n').objectStore('n').getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => ok([]); }); };
const guardarNota = async n => { const d = await abrirDB(); return new Promise(ok => { const t = d.transaction('n', 'readwrite'); t.objectStore('n').put(n); t.oncomplete = ok; t.onerror = ok; }); };
const quitarNota = async id => { const d = await abrirDB(); return new Promise(ok => { const t = d.transaction('n', 'readwrite'); t.objectStore('n').delete(id); t.oncomplete = ok; t.onerror = ok; }); };
let NOTAS = [];
// Notas que vienen con la app. Abrir una cuenta como paso de la combinación (escribir dentro no cuenta). No se pueden borrar.
export const FIJAS = [
  ['1', 'Lista del súper', 'Leche\nHuevo\nTortillas\nCafé\nFruta'],
  ['2', 'Pendientes', 'Pagar la luz\nRenovar la licencia\nLlamar al dentista'],
  ['3', 'Ideas', 'Organizar fotos del viaje\nAprender a cocinar algo nuevo'],
  ['4', 'Teléfonos útiles', 'Emergencias: 911\nDoctor:\nPlomero:'],
  ['5', 'Recetas', 'Agua de jamaica: 1 taza de flor por litro, hervir 10 minutos, colar y endulzar.'],
];
async function asegurarFijas() {
  const ahora = Date.now();
  for (const [k, titulo, texto] of FIJAS) if (!NOTAS.some(n => n.id === 'fija-' + k)) { const n = { id: 'fija-' + k, fija: k, titulo, texto, fav: 0, carpeta: k === '1' || k === '4' ? 'Personal' : '', creada: ahora - k * 3600e3, mod: ahora - k * 3600e3 }; await guardarNota(n); NOTAS.push(n); }
}
const AJ = (() => { try { return { letra: 'normal', tema: 'sistema', orden: 'fecha', ...JSON.parse(localStorage.getItem('notas.ajustes') || '{}') }; } catch { return { letra: 'normal', tema: 'sistema', orden: 'fecha' }; } })();
const ponerAJ = () => { try { localStorage.setItem('notas.ajustes', JSON.stringify(AJ)); } catch { } aplicarAJ(); };
const aplicarAJ = () => { const b = document.body; b.classList.remove('letra-chica', 'letra-grande', 'oscuro', 'sistema'); if (AJ.letra !== 'normal') b.classList.add('letra-' + AJ.letra); b.classList.add(AJ.tema === 'oscuro' ? 'oscuro' : AJ.tema === 'sistema' ? 'sistema' : 'claro'); };
const fecha = ms => { const d = new Date(ms), hoy = new Date(); return d.toDateString() === hoy.toDateString() ? d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: d.getFullYear() === hoy.getFullYear() ? undefined : 'numeric' }); };
const ordenar = l => l.sort(AJ.orden === 'titulo' ? (a, b) => (a.titulo || '').localeCompare(b.titulo || '', 'es') : (a, b) => b.mod - a.mod);
const resumen = n => (n.texto || '').split('\n').find(x => x.trim()) || 'Sin texto adicional';

/* ---------- pantallas ---------- */
let sec = 'n', carpeta = null, q = '';
function pintar() {
  const cuerpo = h('div.n-cuerpo'), vivas = NOTAS.filter(n => !n.borrada);
  const lista = (l, vacio) => l.length ? h('div.n-lista', ordenar(l).map(n => h('button.n-nota' + (n.fav ? '.fav' : ''), { onclick: () => editar(n) }, h('b', n.titulo || 'Nota sin título'), h('small', resumen(n)), h('div.pie', h('span', (n.fav ? '★ ' : '') + fecha(n.mod)), n.carpeta && h('span.chipc', n.carpeta))))) : h('p.n-vacio', vacio);
  let titulo = SECCIONES.find(s => s[0] === sec)[1], accion = null;
  if (sec === 'n') { cuerpo.append(lista(vivas, 'Aún no tienes notas. Toca + para escribir la primera.')); }
  else if (sec === 'f') cuerpo.append(lista(vivas.filter(n => n.fav), 'Marca una nota con ★ para verla aquí.'));
  else if (sec === 'c') {
    const nombres = [...new Set(['Personal', 'Trabajo', ...vivas.map(n => n.carpeta).filter(Boolean), ...(AJ.carpetas || [])])];
    if (carpeta) { titulo = carpeta; accion = h('button.accion', { onclick: () => { carpeta = null; pintar(); } }, 'Carpetas'); cuerpo.append(lista(vivas.filter(n => n.carpeta === carpeta), 'Esta carpeta está vacía.')); }
    else { accion = h('button.accion', { onclick: async () => { const n = await preguntar('Nueva carpeta', 'Nombre de la carpeta'); if (n) { AJ.carpetas = [...new Set([...(AJ.carpetas || []), n.trim()])]; ponerAJ(); pintar(); } } }, 'Nueva');
      cuerpo.append(h('div.n-carpetas', nombres.map(c => { const k = vivas.filter(n => n.carpeta === c).length; return h('button.n-carpeta', { onclick: () => { carpeta = c; pintar(); } }, h('i'), h('b', c), h('span', k === 1 ? '1 nota' : k + ' notas')); }))); }
  } else if (sec === 'b') {
    const campo = h('input.n-buscar', { type: 'search', placeholder: 'Buscar en tus notas', value: q, autocomplete: 'off', oninput: () => { q = campo.value; pintarRes(); }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); intentarLlave(campo.value); } } });
    const res = h('div'), pintarRes = () => { const t = q.trim().toLowerCase(); res.replaceChildren(t ? lista(vivas.filter(n => (n.titulo + ' ' + n.texto).toLowerCase().includes(t)), 'No hay notas con eso.') : h('p.n-vacio', 'Escribe para buscar en el título y el texto.')); };
    cuerpo.append(h('form', { onsubmit: e => { e.preventDefault(); intentarLlave(campo.value); } }, campo), res); pintarRes();
  } else if (sec === 'p') {
    const borr = NOTAS.filter(n => n.borrada);
    if (borr.length) accion = h('button.accion', { onclick: async () => { if (await confirmar('Vaciar papelera', 'Las notas se borrarán para siempre.', 'Vaciar')) { for (const n of borr) await quitarNota(n.id); NOTAS = NOTAS.filter(n => !n.borrada); pintar(); } } }, 'Vaciar');
    cuerpo.append(borr.length ? h('div.n-lista', borr.map(n => h('button.n-nota', { onclick: async () => { n.borrada = 0; n.mod = Date.now(); await guardarNota(n); pintar(); } }, h('b', n.titulo || 'Nota sin título'), h('small', 'Toca para recuperar')))) : h('p.n-vacio', 'La papelera está vacía.'));
  } else if (sec === 'a') {
    const sel = (k, ops) => { const s = h('select', { onchange: () => { AJ[k] = s.value; ponerAJ(); } }, ops.map(([v, t]) => h('option', { value: v }, t))); s.value = AJ[k]; return s; };
    cuerpo.append(h('p.n-grupo', 'Pantalla'), h('div.n-caja',
      h('label.n-fila', 'Tamaño de letra', sel('letra', [['chica', 'Chica'], ['normal', 'Normal'], ['grande', 'Grande']])),
      h('label.n-fila', 'Tema', sel('tema', [['sistema', 'Como el teléfono'], ['claro', 'Claro'], ['oscuro', 'Oscuro']])),
      h('label.n-fila', 'Ordenar notas', sel('orden', [['fecha', 'Por fecha'], ['titulo', 'Por título']]))),
      h('p.n-grupo', 'Información'), h('div.n-caja', h('div.n-fila', 'Notas guardadas', h('span', String(vivas.length))), h('div.n-fila', 'Versión', h('span', '0.9 (prueba)')),
        h('button.n-fila', { onclick: licencias }, 'Licencias de código abierto', h('span', '›'))));
  }
  const cab = h('header.n-cab', h('div.tit', h('span.marca', 'Renglón'), h('h1', titulo)), accion);
  const barra = h('nav.n-barra', { 'aria-label': 'Secciones' }, SECCIONES.map(([k, t, d]) => h('button', { 'aria-current': String(sec === k), onclick: () => tocar(k) }, svg(d), t)));
  const mas = (sec === 'n' || sec === 'f' || (sec === 'c' && carpeta)) ? h('button.n-mas', { 'aria-label': 'Nueva nota', onclick: () => editar(null) }, '＋ Nueva') : null;
  $('#app').replaceChildren(...[cab, cuerpo, mas, barra].filter(Boolean));
}
let editorAbierto = null;
function editar(n) {
  const nueva = !n; if (n?.fija) paso(n.fija); n ??= { id: crypto.randomUUID(), titulo: '', texto: '', fav: sec === 'f' ? 1 : 0, carpeta: sec === 'c' ? carpeta : '', creada: Date.now(), mod: Date.now() };
  const t = h('input', { value: n.titulo, placeholder: 'Título', 'aria-label': 'Título' }), x = h('textarea', { value: n.texto, placeholder: 'Escribe aquí…', 'aria-label': 'Texto' });
  const fav = h('button', { onclick: () => { n.fav = n.fav ? 0 : 1; fav.textContent = n.fav ? '★' : '☆'; } }, n.fav ? '★' : '☆');
  let cerrado = false;
  const cerrar = async () => { if (cerrado) return; cerrado = true; editorAbierto = null; n.titulo = t.value.trim(); n.texto = x.value; if (n.titulo || n.texto.trim()) { n.mod = Date.now(); await guardarNota(n); if (nueva) NOTAS.push(n); } ed.remove(); pintar(); };
  const ed = h('div.n-editor', { role: 'dialog', 'aria-label': 'Nota' }, h('header', h('button', { onclick: cerrar }, '← Volver'), h('span.esp'), fav,
    h('button', { onclick: async () => { const c = await preguntar('Mover a carpeta', 'Nombre de la carpeta', n.carpeta || ''); if (c != null) n.carpeta = c.trim(); } }, 'Carpeta'),
    !nueva && !n.fija && h('button', { onclick: async () => { cerrado = true; editorAbierto = null; n.borrada = Date.now(); n.mod = Date.now(); await guardarNota(n); ed.remove(); pintar(); } }, 'Borrar')), t, h('p.meta', n.carpeta ? 'En ' + n.carpeta : ''), x);
  editorAbierto = cerrar; document.body.append(ed); if (!n.fija) (nueva ? t : x).focus();
}

/* ---------- diálogos simples ---------- */
function dlg(titulo, cuerpo, botones) {
  const d = h('dialog.n-dlg.notas', h('div.in', h('h2', titulo), cuerpo), h('div.pie', botones(() => d.close())));
  d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); return d;
}
const confirmar = (t, p, si) => new Promise(ok => { let r = false; const d = dlg(t, h('p', p), c => [h('button.n-btn', { onclick: c }, 'Cancelar'), h('button.n-btn.fuerte', { onclick: () => { r = true; c(); } }, si)]); d.addEventListener('close', () => ok(r)); });
const preguntar = (t, l, v = '') => new Promise(ok => { let r = null; const i = h('input.n-buscar', { value: v, 'aria-label': l, placeholder: l }); const d = dlg(t, i, c => [h('button.n-btn', { onclick: c }, 'Cancelar'), h('button.n-btn.fuerte', { onclick: () => { r = i.value; c(); } }, 'Listo')]); d.addEventListener('close', () => ok(r)); setTimeout(() => i.focus(), 50); });

/* ---------- combinación ---------- */
let grabando = null, ultimos = [], cola = [], revisando = false;
function tocar(k) { sec = k; carpeta = null; pintar(); scrollTo(0, 0); paso(k); }
// Un paso: tocar una sección de abajo o abrir una de las notas que vienen con la app.
function paso(k) {
  if (grabando) return grabando.paso(k);
  if (rescate) { if (Date.now() > rescate.hasta) rescate = null; else { rescate.pasos.push(k); if (rescate.pasos.length === V.RESCATE_PASOS) probarRescate(); return; } }
  const n = V.pasos(); if (!n) return;
  ultimos.push(k); if (ultimos.length > n) ultimos.shift();
  if (ultimos.length === n) { cola.push([...ultimos]); if (cola.length > 4) cola.shift(); revisar(); }
}
async function revisar() {
  if (revisando) return; revisando = true;
  try { while (cola.length) { const p = cola.shift(); if (await V.probar(p)) { cola = []; ultimos = []; return abrirBaul(); } } }
  finally { revisando = false; }
}
// Graba una combinación con la barra de abajo (o con la réplica, dentro de Baúl). Pide repetirla para confirmar.
// fijo: número exacto de pasos (sin elegir). sinConfirmar: para escribir una combinación, no para crearla.
function grabar({ titulo, enBaul, fijo, sinConfirmar, ayuda }) {
  return new Promise(fin => {
    let p = [], primera = null, total = fijo || 10;
    const cuantos = h('select', { 'aria-label': 'Cuántos pasos', onchange: () => { total = +cuantos.value; p = p.slice(0, total); act(); } }, Array.from({ length: V.MAXIMO - V.MINIMO + 1 }, (_, i) => h('option', { value: V.MINIMO + i }, String(V.MINIMO + i))));
    cuantos.value = total;
    const elegir = h('label.cuantos', '¿Cuántos pasos? ', cuantos);
    const puntos = h('div.puntos'), info = h('span'), listo = h('button.fuerte', { disabled: true }), borrar = h('button', 'Borrar');
    const caja = h('div.n-grabando.notas' + (enBaul ? '' : '.abajo'), { role: 'status' }, h('b', titulo), elegir, info, puntos, h('div.acc', h('button', { onclick: () => terminar(null) }, 'Cancelar'), borrar, listo));
    const act = () => {
      puntos.textContent = '●'.repeat(p.length) + '○'.repeat(Math.max(0, (primera ? primera.length : total) - p.length));
      elegir.hidden = !!primera || !!fijo;
      info.textContent = ayuda && !primera ? `${ayuda} Pasos: ${p.length} de ${total}.` : primera ? `Repítela para confirmar (${p.length} de ${primera.length}).` : p.length >= total ? 'Listo. Toca «Siguiente».' : `Toca secciones de abajo o abre notas que vienen con la app (escribir dentro no cuenta). Pasos: ${p.length} de ${total}.`;
      listo.textContent = primera || sinConfirmar ? 'Confirmar' : 'Siguiente'; listo.disabled = p.length !== (primera ? primera.length : total);
    };
    borrar.onclick = () => { p = []; act(); };
    listo.onclick = () => {
      if (sinConfirmar) return terminar(p);
      if (!primera) { primera = p; p = []; return act(); }
      if (p.join('') !== primera.join('')) { primera = null; p = []; act(); info.textContent = 'No coincidió. Empieza de nuevo.'; return; }
      terminar(p);
    };
    const terminar = r => { grabando = null; caja.remove(); rep?.remove(); fin(r); };
    grabando = { paso: k => { if (p.length < (primera ? primera.length : total)) p.push(k); act(); } };
    let rep = null;
    if (enBaul) { // dentro de Baúl no está la barra de Notas: se muestra una igual
      rep = h('div.n-grabando.notas', { style: 'top:auto;bottom:calc(env(safe-area-inset-bottom) + 10px)' }, h('div.replica', SECCIONES.map(([k, t, d]) => h('button', { type: 'button', onclick: () => grabando?.paso(k) }, svg(d), t))),
        h('p', { style: 'margin:6px 0 4px;font-size:13px;opacity:.8' }, 'Notas que vienen con la app:'), h('div.replica.notasfijas', FIJAS.map(([k]) => h('button', { type: 'button', onclick: () => grabando?.paso(k) }, '📄 ' + (NOTAS.find(n => n.id === 'fija-' + k)?.titulo || FIJAS.find(f => f[0] === k)[1])))));
      document.body.append(rep);
    }
    document.body.append(caja); act();
  });
}
// Pide la contraseña de rescate dos veces. Regresa el texto o null.
function pedirClave(titulo = 'Contraseña de rescate') {
  return new Promise(ok => {
    let r = null;
    const a = h('input.n-buscar', { type: 'password', autocomplete: 'new-password', maxLength: V.CLAVE_MAX, placeholder: `De ${V.CLAVE_MIN} a ${V.CLAVE_MAX} letras, números o símbolos`, 'aria-label': 'Contraseña de rescate' });
    const b = h('input.n-buscar', { type: 'password', autocomplete: 'new-password', maxLength: V.CLAVE_MAX, placeholder: 'Escríbela otra vez', 'aria-label': 'Repetir contraseña' });
    const ver = h('input', { type: 'checkbox', onchange: () => { a.type = b.type = ver.checked ? 'text' : 'password'; } });
    const msg = h('p.aviso'), boton = h('button.n-btn.fuerte', { disabled: true }, 'Continuar');
    const act = () => { const v = V.revisarClave(a.value); msg.textContent = !a.value ? 'Se recomienda que tenga más de 8 caracteres.' : !v.ok ? v.msg : b.value && b.value !== a.value ? 'No coinciden.' : v.msg || 'Buena contraseña.'; boton.disabled = !v.ok || a.value !== b.value; };
    a.oninput = b.oninput = act;
    const d = dlg(titulo, [h('p', 'Sirve si olvidas tu combinación, solo en este teléfono. Después crearás 4 pasos de rescate que se tocan al final.'), a, b, h('label.n-check', ver, h('span', 'Mostrar')), msg], c => [h('button.n-btn', { onclick: c }, 'Cancelar'), boton]);
    boton.onclick = () => { r = a.value; d.close(); }; d.addEventListener('close', () => ok(r)); act(); setTimeout(() => a.focus(), 50);
  });
}
// Contraseña + 4 pasos de rescate. Regresa {clave, pasos} o null.
async function crearRescate(enBaul) {
  const clave = await pedirClave(); if (!clave) return null;
  const pasos = await grabar({ titulo: 'Tus 4 pasos de rescate', enBaul, fijo: V.RESCATE_PASOS, ayuda: 'Toca 4 secciones o notas que vienen con la app. Úsalas después de escribir tu contraseña en Buscar.' });
  return pasos ? { clave, pasos } : null;
}
async function mostrarLlave(codigo, nueva) {
  return new Promise(ok => {
    const chk = h('input', { type: 'checkbox' }), boton = h('button.n-btn.fuerte', { disabled: true }, 'Continuar');
    chk.onchange = () => { boton.disabled = !chk.checked; };
    const d = dlg(nueva ? 'Tu nueva llave de recuperación' : 'Tu llave de recuperación', [
      h('p', 'Anótala en papel o guárdala en otro lugar seguro. Sirve si olvidas tu combinación, si cambias de teléfono o para abrir tus copias de la USB.'),
      h('p.n-llave', codigo),
      h('p.aviso', 'No la guardes en este mismo teléfono ni la mandes por mensaje. Sin la combinación y sin esta llave, tus archivos no se pueden recuperar.'),
      h('label.n-check', chk, h('span', 'Ya la anoté en un lugar seguro.'))], () => [boton]);
    boton.onclick = () => d.close(); d.addEventListener('cancel', e => e.preventDefault()); d.addEventListener('close', ok);
  });
}
// Contraseña de rescate: se escribe en Buscar, se toca Buscar y luego se hacen los 4 pasos de rescate.
let rescate = null;
async function probarRescate() {
  const r = rescate; rescate = null;
  if (await V.probarRescate(r.clave, r.pasos) !== 'ok') return;
  const p = await grabar({ titulo: 'Crea tu combinación nueva' }); if (!p) return location.reload();
  await V.cambiarComb(p); abrirBaul();
}
async function intentarLlave(texto) {
  if (!V.pasos()) return;
  if (!V.pareceCodigo(texto)) { const n = [...texto].length; if (V.hayRescate() && n >= V.CLAVE_MIN && n <= V.CLAVE_MAX) rescate = { clave: texto, pasos: [], hasta: Date.now() + 120000 }; return; }
  if (!await V.recuperar(texto)) return;
  // Llave de recuperación correcta: se crea una combinación nueva y se entra.
  const p = await grabar({ titulo: 'Crea tu combinación nueva' }); if (!p) return location.reload();
  await V.cambiarComb(p); abrirBaul();
}

/* ---------- aviso y guía (primera vez) ---------- */
function guia() {
  const d = dlg('Versión empresarial de Baúl', [
    h('p', 'Esta app se llama Renglón y funciona como una app de notas de verdad. Tus archivos de Baúl quedan escondidos y cifrados: solo se abren con tu combinación.'),
    h('p', h('b', 'Cómo funciona:')),
    h('ol', h('li', 'Creas una combinación de 8 a 15 pasos, tú eliges cuántos. Cada paso es tocar una sección de abajo (Notas, Favoritas, Carpetas, Buscar, Papelera, Ajustes) o abrir una de las notas que vienen con la app (Lista del súper, Pendientes, Ideas, Teléfonos útiles, Recetas). No es una contraseña: es un recorrido.'),
      h('li', 'Escribir dentro de una nota no cuenta para la combinación. Las notas que vienen con la app puedes editarlas, pero no borrarlas.'),
      h('li', 'Cada vez que quieras entrar a tus archivos, repites ese recorrido. Si te equivocas, sigue tocando: la app solo revisa tus últimos pasos.'),
      h('li', 'Al salir de la app o tocar «Bloquear», todo vuelve a esconderse.'),
      h('li', 'Crearás una contraseña de rescate (de 4 a 15 caracteres; se recomienda más de 8) y 4 pasos de rescate. Si olvidas tu combinación: escribe la contraseña en «Buscar», toca Buscar y haz tus 4 pasos. Solo funciona en este teléfono.'),
      h('li', 'Te daremos una llave de recuperación. Guárdala: es la única forma de entrar si olvidas tu combinación.')),
    h('p.aviso', 'Usa esta versión para proteger información confidencial (por ejemplo, contra robo o pérdida del teléfono). No está hecha para ocultar información que la ley o una autoridad te pidan entregar. Mientras ves un archivo, alguien podría tomar una captura de pantalla: cuida quién está cerca.')],
    c => [h('button.n-btn.fuerte', { onclick: async () => { c(); const p = await grabar({ titulo: 'Crea tu combinación' }); if (!p) return guia(); const r = await crearRescate(); if (!r) return guia(); const codigo = await V.crear(p); await V.crearRescate(r.clave, r.pasos); await mostrarLlave(codigo); listoPrimera(); } }, 'Crear mi combinación')]);
  d.addEventListener('cancel', e => e.preventDefault());
}
function listoPrimera() {
  dlg('Todo listo', [h('p', 'Desde ahora la app se verá como Renglón, una app de notas. Para entrar a tus archivos, repite tu combinación en la barra de abajo.'), h('p', 'Si olvidas la combinación: escribe tu contraseña de rescate en «Buscar», toca Buscar y haz tus 4 pasos. También puedes escribir ahí tu llave de recuperación.')],
    c => [h('button.n-btn.fuerte', { onclick: () => { c(); abrirBaul(); } }, 'Entrar a mis archivos')]);
}

/* ---------- Baúl adentro ---------- */
async function abrirBaul() {
  // Si la combinación terminó abriendo una nota, se cierra (y se guarda) antes de entrar.
  await editorAbierto?.(); document.querySelectorAll('.n-editor, .n-grabando, dialog').forEach(e => e.remove());
  const { usarBoveda } = await import('./almacen-movil.js');
  usarBoveda(V.capa);
  globalThis.BAUL_BOVEDA = { bloquear: () => location.reload(), seguridad, qr, leerQR,
    // Para compartir y dispositivos main: grabar una combinación de entrega (con confirmación) o escribirla (sin confirmación).
    entrega: titulo => grabar({ titulo, enBaul: true, fijo: 4, ayuda: 'Toca 4 secciones o notas. Díselos en persona a quien recibe.' }),
    pasos4: titulo => grabar({ titulo, enBaul: true, fijo: 4, sinConfirmar: true, ayuda: 'Toca los 4 pasos que te dijeron.' }) };
  document.title = 'Renglón';
  document.body.className = '';
  document.head.append(h('link', { rel: 'stylesheet', href: 'estilo.css' }));
  $('#app').replaceChildren(h('p.cargando', 'Abriendo…'));
  await import('./app.js');
}
function seguridad() {
  const d = h('dialog', { 'aria-label': 'Seguridad' }, h('header', h('h2', 'Seguridad'), h('button.ic', { 'aria-label': 'Cerrar', onclick: () => d.close() }, '×')),
    h('div.lista-op',
      h('p.nota', `Tu combinación tiene ${V.pasos()} pasos.`),
      h('button.b', { onclick: async () => { d.close(); const p = await grabar({ titulo: 'Combinación nueva', enBaul: true }); if (!p) return; await V.cambiarComb(p); globalThis.baulAviso?.('Listo. Desde ahora usa tu combinación nueva.'); } }, h('span', 'Cambiar la combinación', h('small', 'Tus archivos siguen igual; solo cambia el recorrido para entrar'))),
      h('button.b', { onclick: async () => { d.close(); const r = await crearRescate(true); if (!r) return; await V.crearRescate(r.clave, r.pasos); globalThis.baulAviso?.('Listo. Tu contraseña de rescate quedó guardada.'); } }, h('span', V.hayRescate() ? 'Cambiar la contraseña de rescate' : 'Crear contraseña de rescate', h('small', 'Contraseña de 4 a 15 caracteres más 4 pasos, por si olvidas tu combinación. Solo en este teléfono'))),
      h('button.b', { onclick: async () => { d.close(); await mostrarLlave(await V.nuevaRecuperacion(), true); } }, h('span', 'Crear una llave de recuperación nueva', h('small', 'La anterior deja de servir en este dispositivo. Las copias que ya hiciste siguen abriéndose con la llave que tenían'))),
      h('button.b', { onclick: () => location.reload() }, h('span', 'Bloquear ahora', h('small', 'Vuelve a la pantalla de Renglón')))));
  d.className = 'chico'; d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
}
function licencias() {
  const pre = h('pre', 'Cargando…');
  fetch('LICENCIAS.txt').then(r => r.text()).then(t => { pre.textContent = t; }).catch(() => { pre.textContent = 'No se pudieron cargar las licencias.'; });
  dlg('Licencias de código abierto', [h('p', 'Renglón usa estos componentes de código abierto. Gracias a sus autores.'), pre], c => [h('button.n-btn.fuerte', { onclick: c }, 'Cerrar')]);
}
// QR para compartir una copia, y lectura del QR desde una foto.
let qrLib, jsqr;
function qr(texto) {
  if (!qrLib) throw new Error('QR no listo');
  const c = qrLib(0, 'M'); c.addData(texto); c.make(); return c.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}
async function leerQR(file) {
  jsqr ??= new Promise((ok, mal) => { const s = h('script', { src: 'jsQR.js' }); s.onload = () => ok(globalThis.jsQR); s.onerror = mal; document.head.append(s); });
  const leer = await jsqr, bm = await createImageBitmap(file), e = Math.min(1, 1600 / Math.max(bm.width, bm.height));
  const c = h('canvas', { width: Math.round(bm.width * e), height: Math.round(bm.height * e) }), g = c.getContext('2d'); g.drawImage(bm, 0, 0, c.width, c.height);
  const r = leer(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
  return r?.data && V.pareceCodigo(r.data) ? r.data : null;
}

/* ---------- inicio ---------- */
// Al salir de la app por más de 30 segundos, se bloquea.
let oculto = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') oculto = Date.now();
  else if (globalThis.BAUL_BOVEDA && oculto && Date.now() - oculto > 30000) location.reload();
});
(async () => {
  document.body.classList.add('notas'); aplicarAJ();
  import('./qrcode.mjs').then(m => { qrLib = m.default; }).catch(() => { });
  NOTAS = await todas(); await asegurarFijas(); pintar();
  if (await V.hay()) V.preparar().catch(() => { }); else guia();
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
