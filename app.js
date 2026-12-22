import { almacen } from './almacen.js';
import { Motor, TIPOS, UNO, NIVELES, norm, palabras, fechaDe, diaLocal } from './motor.js';
import { leerTexto, adivinar, huella, sinExt, extDe, abrirPdf } from './lector.js';
import { leerZip, sacar, sacarTexto } from './zip.js';

const $ = (s, r = document) => r.querySelector(s);
function h(sel, at, ...hijos) {
  const [tag, ...cl] = sel.split('.'), e = document.createElement(tag || 'div');
  if (cl.length) e.className = cl.join(' ');
  if (at instanceof Node || Array.isArray(at) || typeof at !== 'object' || at === null) { hijos.unshift(at); at = {}; }
  for (const k in at) { const v = at[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...hijos.flat(3).filter(x => x != null && x !== false)); return e;
}
const ICO = {
  lupa: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', candado: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', reloj: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
  mas: '<path d="M12 5v14M5 12h14"/>', estrella: '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1.100 5.900L12 16.800l-5.300 2.900 1.100-5.900L3.500 9.700l5.900-.8z"/>', todo: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  foto: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.300"/>', imagen: '<rect x="4" y="5" width="16" height="14" rx="1.500"/><path d="m4 16 4.500-4.500 4 4 2.500-2.500 5 5"/><circle cx="15" cy="9" r="1.200"/>',
  pdf: '<path d="M6 3.500h8l4 4v13H6zM14 3.500v4h4"/>', documento: '<path d="M6 3.500h8l4 4v13H6zM9 11h6M9 14h6M9 17h4"/>', tabla: '<rect x="4" y="5" width="16" height="14" rx="1.500"/><path d="M4 10h16M4 14.500h16M10 5v14"/>',
  presentacion: '<rect x="4" y="5" width="16" height="11" rx="1.500"/><path d="M12 16v4M8.500 20h7"/>', audio: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>', video: '<rect x="4" y="6" width="11" height="12" rx="1.500"/><path d="m15 11 5-3v8l-5-3"/>', otro: '<path d="M6 3.500h8l4 4v13H6z"/>',
  usb: '<path d="M9 3h6v5H9zM7 8h10v8a5 5 0 0 1-10 0z"/><path d="M11 5h.01M13 5h.01"/>', telefono: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  marcar: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8.500 12 2.500 2.500 4.500-5"/>',
  basura: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13"/>', zona: '<path d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0C18.500 15 12 21 12 21z"/><circle cx="12" cy="10" r="2.300"/>', etiqueta: '<path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8.500" cy="8.500" r="1.200"/>', frase: '<path d="M5 7h14M5 12h14M5 17h8"/>',
  filtro: '<path d="M4 7h16M7 12h10M10 17h4"/>', cuadro: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>', filas: '<path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01"/>', respaldo: '<path d="M12 4v11M8 11l4 4 4-4M5 20h14"/>', salir: '<path d="M12 4v8M7 6.500a7.500 7.500 0 1 0 10 0"/>', menu: '<path d="M12 5.500h.01M12 12h.01M12 18.500h.01"/>',
};
function ico(n, cl = '') { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i ' + cl); s.setAttribute('aria-hidden', 'true'); s.innerHTML = ICO[n]; return s; }
const leerLS = (k, d) => { try { return JSON.parse(localStorage.getItem('baul.' + k)) ?? d; } catch { return d; } };
const ponerLS = (k, v) => { if (globalThis.BAUL_BOVEDA && k === 'recientes') return; try { localStorage.setItem('baul.' + k, JSON.stringify(v)); } catch { } };
const tam = n => n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1073741824).toFixed(2) + ' GB';
const fechaBonita = f => { const [a, m, d] = f.split('-').map(Number); return new Date(a, m - 1, d).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }); };
const zonaTxt = z => [...NIVELES].reverse().map(n => z?.[n]).filter(Boolean);
const plural = (n, a, b) => `${n.toLocaleString('es-MX')} ${n === 1 ? a : b}`;

const M = new Motor();
let ZONAS = [], zonaPlana = [], E = { q: '', modo: 'todo', tipo: '', imp: false, usb: false, papelera: false, etiqueta: '', zona: {}, desde: '', hasta: '', panel: false }, tope = 120, abierto = null;
let selec = null; // Set con los archivos marcados, o null si no se está seleccionando
let vista = leerLS('vista', 'filas'), recientes = leerLS('recientes', []), orden = leerLS('orden', 'recientes');
const ORDEN = { recientes: (a, b) => b.it.creado - a.it.creado, antiguos: (a, b) => a.it.creado - b.it.creado, nombre: (a, b) => a.it.nombre.localeCompare(b.it.nombre, 'es', { numeric: true }), fecha: (a, b) => fechaDe(b.it).localeCompare(fechaDe(a.it)), tam: (a, b) => b.it.tam - a.it.tam };
const NOMORD = { recientes: 'Recientes', antiguos: 'Más antiguos', nombre: 'Nombre A–Z', fecha: 'Fecha del archivo', tam: 'Más pesados' };
const filtro = () => ({ tipo: E.tipo, imp: E.imp, usb: E.usb, papelera: E.papelera, etiqueta: E.etiqueta, zona: E.zona, desde: E.desde, hasta: E.hasta });
const NOMNIV = { continente: 'Continente', region: 'Región continental', pais: 'País', estado: 'Estado', municipio: 'Municipio' };

/* ---------- avisos ---------- */
let tt;
function tostada(t, accion, fn) {
  $('.tostada')?.remove(); clearTimeout(tt);
  const e = h('div.tostada', { role: 'status' }, h('span', t), accion && h('button', { onclick: () => { e.remove(); fn(); } }, accion));
  (document.querySelector('dialog[open]') || document.body).append(e); tt = setTimeout(() => e.remove(), accion ? 8000 : 5000);
}
const intenta = f => async (...a) => { try { return await f(...a); } catch (e) { console.error(e); tostada(e.message || 'Algo falló'); } };
function dialogo(titulo, cuerpo, pie, cl = '') {
  const d = h('dialog' + (cl && '.' + cl), { 'aria-label': titulo }, h('header', h('h2', titulo), h('button.ic', { 'aria-label': 'Cerrar', onclick: () => d.close() }, ico('x'))), cuerpo, pie && h('div.piedlg', pie));
  d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); return d;
}
const confirmar = (titulo, texto, si) => new Promise(ok => { let r = false; const d = dialogo(titulo, h('p', texto), [h('button.b', { onclick: () => d.close() }, 'Cancelar'), h('button.b.peligro', { onclick: () => { r = true; d.close(); } }, si)], 'chico'); d.addEventListener('close', () => ok(r)); });

// Avisos de espacio. Con «si» pregunta y devuelve true/false; sin «si» solo informa.
function avisoEspacio(titulo, texto, si) {
  return new Promise(ok => {
    let r = false; const d = dialogo(titulo, h('div', h('p', texto), h('p.nota', 'En el iPhone: Ajustes › General › Almacenamiento del iPhone. Si borras fotos, vacía también «Eliminado» en Fotos para que el espacio se libere.')),
      si ? [h('button.b', { onclick: () => d.close() }, 'Cancelar'), h('button.b.fuerte', { onclick: () => { r = true; d.close(); } }, si)] : [h('button.b.fuerte', { onclick: () => d.close() }, 'Entendido')], 'chico');
    d.addEventListener('close', () => ok(r));
  });
}
// Al terminar de guardar: confirma que cada archivo quedó completo y recomienda borrar los originales.
async function terminado(guardados, sinTexto) {
  let malos = 0;
  for (const g of guardados) { try { if ((await almacen.blob(g.id)).size !== g.tam) malos++; } catch { malos++; } }
  const n = guardados.length;
  if (malos) return avisoEspacio('Revisa tus archivos', `${plural(malos, 'archivo no quedó', 'archivos no quedaron')} completo${malos > 1 ? 's' : ''}. No borres los originales; vuelve a guardarlo${malos > 1 ? 's' : ''}.`);
  const d = dialogo(n === 1 ? 'Archivo guardado' : 'Archivos guardados', h('div.listo',
    h('p.grande', '✓ ', n === 1 ? 'Tu archivo ya se encuentra guardado exitosamente en Baúl.' : `Tus ${n} archivos ya se encuentran guardados exitosamente en Baúl.`),
    h('p', 'Te recomendamos borrar los originales de Fotos o Archivos para no ocupar el doble de espacio.'),
    h('p.nota', almacen.boveda ? 'Si los borras, esta app tendrá la única copia: exporta una copia cifrada a una memoria USB de vez en cuando (Copias › Exportar copia cifrada).' : 'Si los borras, Baúl tendrá la única copia: exporta a una memoria USB de vez en cuando (Respaldo › Exportar a una memoria USB).'),
    sinTexto ? h('p.nota', `${plural(sinTexto, 'PDF no tiene', 'PDF no tienen')} texto que leer.`) : null),
    [n === 1 && h('button.b', { onclick: () => { d.close(); detalle(guardados[0].id); } }, 'Ver'), h('button.b.fuerte', { onclick: () => d.close() }, 'Entendido')], 'chico');
}
// Al abrir: si Baúl ya usa más del 80 % de su espacio, avisa (una vez al día).
async function revisarEspacio() {
  const u = almacen.uso && await almacen.uso(); if (!u || !u.cupo || u.usado / u.cupo < 0.8) return;
  const hoy = new Date().toDateString(); try { if (localStorage.baulAvisoEspacio === hoy) return; localStorage.baulAvisoEspacio = hoy; } catch {}
  if (!$('dialog')) avisoEspacio('Revisa tu espacio disponible', `Baúl ya usa ${Math.round(u.usado / u.cupo * 100)} % del espacio que tiene en este dispositivo (quedan unos ${tam(Math.max(0, u.cupo - u.usado))}). Exporta a una memoria USB lo que no necesites a diario y libera espacio.`);
}

/* ---------- campos con sugerencias ---------- */
function combo(input, opciones, elegir) {
  let caja, ops = [], k = -1;
  const cerrar = () => { caja?.remove(); caja = null; k = -1; };
  const pinta = () => { [...caja.children].forEach((c, i) => c.setAttribute('aria-selected', i === k)); caja.children[k]?.scrollIntoView({ block: 'nearest' }); };
  const toma = i => { const o = ops[i]; cerrar(); if (o) elegir(o); };
  const ver = () => {
    ops = opciones(input.value); cerrar(); if (!ops.length) return;
    caja = h('div.combo', { role: 'listbox' }, ops.map((o, i) => h('div', { role: 'option', onpointerdown: e => e.preventDefault(), onclick: () => toma(i) }, o.t, o.s && h('small', o.s))));
    input.closest('.campo').append(caja);
  };
  input.autocomplete = 'off'; input.addEventListener('input', ver); input.addEventListener('focus', ver); input.addEventListener('blur', cerrar);
  input.addEventListener('keydown', e => {
    if (!caja) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); k = (k + (e.key === 'ArrowDown' ? 1 : -1) + ops.length) % ops.length; pinta(); }
    else if (e.key === 'Enter' && k >= 0) { e.preventDefault(); e.stopImmediatePropagation(); toma(k); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); }
  });
}
function prepararZonas(z) {
  ZONAS = z; const pon = (n, nivel, ruta) => zonaPlana.push({ n, nivel, ruta: { ...ruta, [nivel]: n }, k: norm(n) });
  for (const c of z) {
    const a = { continente: c.n }; pon(c.n, 'continente', {});
    for (const r of c.r) {
      const b = { ...a, region: r.n }; pon(r.n, 'region', a);
      for (const p of r.p) {
        const d = { ...b, pais: p.n }; pon(p.n, 'pais', b);
        for (const s of p.e) { const n = s.n || s; pon(n, 'estado', d); for (const m of s.m || []) pon(m, 'municipio', { ...d, estado: n }); }
      }
    }
  }
}
function buscarZona(q, max = 8) {
  const n = norm(q.trim()); if (n.length < 2) return [];
  const r = [], vis = new Set();
  const propias = [...M.items.values()].flatMap(i => NIVELES.filter(v => i.zona?.[v]).map(v => ({ n: i.zona[v], nivel: v, k: norm(i.zona[v]), ruta: Object.fromEntries(NIVELES.slice(0, NIVELES.indexOf(v) + 1).filter(x => i.zona[x]).map(x => [x, i.zona[x]])) })));
  const prioridad = { pais: 0, estado: 1, municipio: 2, region: 3, continente: 3 };
  for (const z of [...zonaPlana, ...propias]) {
    const i = z.k.indexOf(n); if (i < 0 || i && z.k[i - 1] !== ' ') continue;
    const key = z.nivel + JSON.stringify(z.ruta); if (vis.has(key)) continue; vis.add(key);
    r.push({ z, p: (z.k === n ? 0 : i === 0 ? 10 : 20) + (z.ruta.pais === 'México' ? 0 : 4) + prioridad[z.nivel] });
  }
  return r.sort((a, b) => a.p - b.p || a.z.n.length - b.z.n.length).slice(0, max).map(({ z }) => ({ t: z.n, s: [NOMNIV[z.nivel], ...zonaTxt(z.ruta).slice(1)].join(' · '), z }));
}
function opcionesNivel(nivel, val) {
  const c = ZONAS.find(x => x.n === val.continente), rs = c ? c.r : ZONAS.flatMap(x => x.r), r = rs.filter(x => !val.region || x.n === val.region), ps = r.flatMap(x => x.p), p = ps.find(x => x.n === val.pais);
  return { continente: ZONAS.map(x => x.n), region: rs.map(x => x.n), pais: ps.map(x => x.n).sort((a, b) => a.localeCompare(b, 'es')), estado: (p?.e || []).map(x => x.n || x), municipio: p?.e.find(x => x.n && x.n === val.estado)?.m || [] }[nivel];
}
function campoZona(ini) {
  let val = { ...ini }; const ins = {};
  let resumir = () => { };
  const pintar = () => { for (const n of NIVELES) ins[n].value = val[n] || ''; resumir(); };
  const rapido = h('input', { id: 'z-rapida', placeholder: 'Ej. Colima, Japón, Jalisco…', type: 'text' });
  combo(rapido, q => buscarZona(q), o => { val = { ...o.z.ruta }; rapido.value = ''; pintar(); });
  const caja = h('div.zonas', NIVELES.map(n => {
    const i = ins[n] = h('input', { type: 'text', id: 'z-' + n, oninput: () => { val[n] = i.value.trim(); resumir(); } });
    combo(i, q => { const k = norm(q.trim()), l = opcionesNivel(n, val); if (l.some(x => norm(x) === k)) return []; return l.filter(x => norm(x).includes(k)).slice(0, 60).map(t => ({ t })); }, o => {
      const c = zonaPlana.filter(z => z.nivel === n && z.n === o.t && NIVELES.slice(0, NIVELES.indexOf(n)).every(v => !val[v] || val[v] === z.ruta[v]));
      const cambia = val[n] !== o.t; val = c.length === 1 ? { ...val, ...c[0].ruta } : { ...val, [n]: o.t };
      if (cambia) for (const v of NIVELES.slice(NIVELES.indexOf(n) + 1)) delete val[v];
      pintar();
    });
    return h('div.campo', h('label', { for: 'z-' + n }, NOMNIV[n]), i);
  }));
  const txt = h('span'), quitar = h('button.chip', { type: 'button', onclick: () => { val = {}; pintar(); } }, 'Quitar ×');
  const ver = h('button.enlace', { type: 'button', 'aria-expanded': 'false', onclick: () => { caja.hidden = !caja.hidden; ver.setAttribute('aria-expanded', String(!caja.hidden)); ver.textContent = caja.hidden ? 'Elegir nivel por nivel' : 'Ocultar niveles'; } }, 'Elegir nivel por nivel');
  resumir = () => { const z = zonaTxt(val); txt.textContent = z.join(', ') || 'Sin zona'; txt.classList.toggle('nada', !z.length); quitar.hidden = !z.length; };
  caja.hidden = true; pintar();
  return { el: h('div', h('div.campo', h('label', { for: 'z-rapida' }, 'Zona del mundo ', h('em', '(escribe un lugar y lo demás se llena solo)')), rapido), h('div.zres', ico('zona'), txt, quitar, ver), caja), valor: () => Object.fromEntries(NIVELES.filter(n => val[n]?.trim()).map(n => [n, val[n].trim()])) };
}
const todasEtq = () => { const m = new Map(); for (const i of M.items.values()) if (!i.borrado) for (const e of i.etiquetas) m.set(e, (m.get(e) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).map(x => x[0]); };
function campoEtq(ini) {
  const l = [...ini], caja = h('div.etqs'), inp = h('input', { type: 'text', id: 'f-etq', placeholder: 'Escribe y presiona Enter' });
  const pon = t => { t = t.trim().replace(/^#/, '').slice(0, 40); if (t && !l.some(x => norm(x) === norm(t))) l.push(t); inp.value = ''; pintar(); };
  const pintar = () => { [...caja.querySelectorAll('.chip')].forEach(x => x.remove()); inp.before(...l.map(t => h('button.chip', { type: 'button', 'aria-label': 'Quitar ' + t, onclick: () => { l.splice(l.indexOf(t), 1); pintar(); } }, t, ' ×'))); };
  caja.append(inp); const campo = h('div.campo', h('label', { for: 'f-etq' }, 'Etiquetas'), caja);
  combo(inp, q => { const k = norm(q.trim()); return todasEtq().filter(t => !l.includes(t) && norm(t).includes(k)).slice(0, 8).map(t => ({ t })); }, o => pon(o.t));
  inp.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ',') && inp.value.trim()) { e.preventDefault(); pon(inp.value); } else if (e.key === 'Backspace' && !inp.value && l.length) { l.pop(); pintar(); } });
  inp.addEventListener('blur', () => inp.value.trim() && pon(inp.value)); pintar();
  return { el: campo, valor: () => { if (inp.value.trim()) pon(inp.value); return l; } };
}
const selTipo = (v, at = {}) => { const s = h('select', at, TIPOS.map(([k]) => h('option', { value: k }, UNO[k]))); s.value = v; return s; };
function datosForm(it, varios) {
  const desc = h('textarea', { id: 'f-desc', placeholder: 'Qué es, para qué sirve, o la frase que aparece en la foto' }); desc.value = it.desc || '';
  const etq = campoEtq(it.etiquetas || []), zona = campoZona(it.zona || {}), imp = h('input', { type: 'checkbox', id: 'f-imp' }); imp.checked = !!it.imp;
  const fecha = h('input', { type: 'date', id: 'f-fecha' }); fecha.value = it.fecha || '';
  return {
    els: [h('div.campo', h('label', { for: 'f-desc' }, 'Descripción ', h('em', '(también se busca aquí)')), desc), etq.el, zona.el,
    h('div.dos', h('div.campo', h('label', { for: 'f-fecha' }, 'Fecha ', h('em', varios ? '(vacía: la de cada archivo)' : it.id ? '' : '(vacía: la del archivo)')), fecha), h('label.imp', imp, ico('estrella', 'estre'), 'Importante'))],
    valor: () => ({ desc: desc.value.trim(), etiquetas: etq.valor(), zona: zona.valor(), fecha: fecha.value, imp: imp.checked }),
  };
}

/* ---------- agregar ---------- */
async function agregar(files) {
  files = [...files]; if (!files.length) return;
  if (files.length === 1 && /\.zip$/i.test(files[0].name)) { try { const z = await leerZip(files[0]); if (z.has('baul.json')) return importar(files[0], z); } catch { } }
  const filas = [], lista = h('div.nuevos'), datos = datosForm({}, files.length > 1), barra = h('progress', { hidden: true, 'aria-label': 'Avance' }), dice = h('p', { role: 'status' });
  const ok = h('button.b.fuerte', { type: 'submit' }); const cuenta = () => { ok.textContent = filas.length > 1 ? `Guardar ${filas.length} archivos` : 'Guardar archivo'; ok.disabled = !filas.length; };
  const form = h('form.form', { onsubmit: e => { e.preventDefault(); guardar(); } }, lista, h('p.nota', files.length > 1 ? 'Lo de abajo se aplica a todos. ' : '', 'Solo el nombre es obligatorio.'), datos.els, dice, barra, h('div.piedlg', h('button.b', { type: 'button', onclick: () => d.close() }, 'Cancelar'), ok));
  let ocupado = false; const urls = [];
  const d = dialogo(files.length > 1 ? `Agregar ${files.length} archivos` : 'Agregar archivo', form); d.addEventListener('cancel', e => ocupado && e.preventDefault()); d.addEventListener('close', () => setTimeout(() => urls.forEach(u => URL.revokeObjectURL(u)), 1000)); d.querySelector('header button').addEventListener('click', e => { if (ocupado) { e.stopImmediatePropagation(); } }, true);
  for (const f of files) {
    const nom = h('input', { type: 'text', required: true, maxlength: '180', 'aria-label': 'Nombre del archivo' }), tipo = selTipo('otro', { 'aria-label': 'Qué es' }), av = h('p.av', tam(f.size));
    nom.value = sinExt(f.name); const r = { f, nom, tipo, fecha: '', ext: '' };
    let th = ficha({ ext: extDe(f.name), tipo: 'otro' });
    if (/^image\/(jpeg|png|gif|webp|avif|bmp)$/.test(f.type) && f.size < 40e6) { const u = URL.createObjectURL(f); urls.push(u); const v = th; th = h('img.mini', { src: u, alt: '', onerror: () => th.replaceWith(th = v) }); }
    tipo.addEventListener('change', () => th.dataset && (th.dataset.t = tipo.value));
    r.el = h('div.nuevo', th, nom, tipo, h('button.ic', { type: 'button', 'aria-label': 'No agregar este', onclick: () => { if (ocupado) return; r.el.remove(); filas.splice(filas.indexOf(r), 1); cuenta(); } }, ico('x')), av); filas.push(r); lista.append(r.el);
    r.listo = (async () => {
      const a = await adivinar(f); tipo.value = a.tipo; th.dataset.t = a.tipo; r.ext = a.ext; r.fecha = a.fecha; av.textContent = [a.ext.toUpperCase(), tam(f.size)].filter(Boolean).join(' · ');
      const mismos = [...M.items.values()].filter(i => i.tam === f.size && i.hash);
      if (mismos.length) { const k = await huella(f), x = k && mismos.find(i => i.hash === k); if (x) { av.textContent = `Ya lo tienes guardado como «${x.nombre}»${x.borrado ? ', en la papelera' : ''}. Quítalo con la ×, o guárdalo otra vez.`; av.classList.add('ojo'); } }
    })().catch(() => { });
  }
  // Se conserva el nombre original: el cursor queda al final, sin seleccionar nada. En el celular no se abre el teclado solo.
  cuenta(); if (!almacen.movil) { const n = filas[0].nom; n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
  async function guardar() {
    const necesita = filas.reduce((a, r) => a + (r.f.size || 0), 0), u = almacen.uso && await almacen.uso();
    if (u && u.cupo) {
      const libre = Math.max(0, u.cupo - u.usado);
      if (necesita > libre * 0.95) return avisoEspacio('No hay espacio suficiente', `Estos archivos pesan ${tam(necesita)} y en este dispositivo solo quedan unos ${tam(libre)} para Baúl. Libera espacio o guarda menos archivos a la vez.`);
      if ((u.usado + necesita) / u.cupo > 0.8 && !await avisoEspacio('El espacio se está acabando', `Después de guardar, Baúl habrá usado ${Math.round((u.usado + necesita) / u.cupo * 100)} % del espacio que tiene disponible. Te recomendamos revisar el almacenamiento de tu dispositivo.`, 'Guardar de todos modos')) return;
    }
    ocupado = true; ok.disabled = true; barra.hidden = false; const v = datos.valor(), n = filas.length; let hechos = 0, sinTexto = 0, ult; const guardados = [];
    while (filas.length) {
      const r = filas[0]; barra.max = n; barra.value = hechos;
      try {
        await r.listo; dice.textContent = `Leyendo «${r.nom.value}»…`;
        const t = await leerTexto(r.f, r.ext, (a, b) => { dice.textContent = `Leyendo «${r.nom.value}»: página ${a} de ${b}`; });
        dice.textContent = `Guardando «${r.nom.value}»…`; const ahora = Date.now();
        ult = await almacen.guardar(r.f, { ...v, fecha: v.fecha || r.fecha, nombre: r.nom.value.trim() || 'Sin nombre', ext: r.ext, tipo: r.tipo.value, lectura: t.lectura, creado: ahora, mod: ahora, borrado: 0 }, t.texto);
        M.poner(ult, t.texto); if (ult.tipo === 'pdf' && t.lectura !== 'si' && !almacen.ocr) sinTexto++;
        hechos++; guardados.push({ id: ult.id, tam: r.f.size }); r.el.remove(); filas.shift();
      } catch (e) { console.error(e); ocupado = false; cuenta(); barra.hidden = true; dice.textContent = ''; pintar(); tostada(`No se guardó «${r.nom.value}». ${e.message}`); return; }
    }
    ocupado = false; d.close(); limpiarFiltros(true); pintar(); setTimeout(colaOCR, 300);
    if (almacen.movil) return terminado(guardados, sinTexto);
    tostada(sinTexto ? `${plural(hechos, 'archivo guardado', 'archivos guardados')}. ${plural(sinTexto, 'PDF no tiene', 'PDF no tienen')} texto que leer.` : plural(hechos, 'archivo guardado', 'archivos guardados'), hechos === 1 && 'Ver', () => detalle(ult.id));
  }
}
function elegirArchivos(camara) {
  const i = h('input', { type: 'file', multiple: !camara, hidden: true, accept: camara ? 'image/*' : null, capture: camara ? 'environment' : null });
  i.addEventListener('change', () => { const l = [...i.files]; i.remove(); if (camara) l.forEach(f => f.deCamara = true); agregar(l); }); i.addEventListener('cancel', () => i.remove()); document.body.append(i); i.click();
}
function menuAgregar() {
  if (!almacen.movil) return elegirArchivos();
  const d = dialogo('Agregar', h('div.lista-op', h('button.b', { onclick: () => { d.close(); elegirArchivos(); } }, ico('documento'), 'Elegir archivos del teléfono'), h('button.b', { onclick: () => { d.close(); elegirArchivos(true); } }, ico('foto'), 'Tomar una foto')), null, 'chico');
}

/* ---------- respaldo ---------- */
function menuDonde() {
  const D = almacen.donde, usb = D.tipo === 'usb';
  const d = dialogo('Dónde se guarda', h('div.form', h('p', 'Ahora ves lo guardado en ', h('b', usb ? `la memoria USB (${D.nombre})` : 'este teléfono'), '.'),
    h('div.lista-op',
      h('button.b', { onclick: () => { d.close(); almacen.elegirUSB(); } }, ico('usb'), h('span', usb ? 'Elegir otra memoria USB' : 'Usar la memoria USB', h('small', 'Conecta la USB y elige su carpeta Baul. Verás lo mismo que en la compu.'))),
      usb && h('button.b', { onclick: () => { d.close(); almacen.usarTelefono(); } }, ico('telefono'), h('span', 'Usar el teléfono', h('small', 'Lo guardado en el teléfono no se mezcla con la USB.')))),
    h('p.nota', 'Antes de desconectar la USB, espera a que termine de guardar. Si algo quedó a medias, la compu lo repara al abrirla.')), null, 'chico');
}
globalThis.baulPartes = (partes, nota) => {
  const d = dialogo(almacen.boveda ? 'Guarda la copia en tu USB' : `Respaldo en ${partes.length} partes`, h('div.form', h('p', almacen.boveda ? (nota || '') + ' El archivo «Renglon-llaves» es el que registra a tu dispositivo como main: sin él, la copia no se puede abrir.' : 'Tu Baúl es grande, así que el respaldo se dividió. Guarda todas las partes; para traerlo a otro dispositivo, trae cada parte.' + (nota || '')),
    h('div.lista-op', partes.map((p, i) => { const b = h('button.b', { onclick: intenta(async () => { await p.guardar(); b.querySelector('small').textContent = '✓ Guardada · ' + tam(p.blob.size); b.classList.add('hecha'); }) }, ico('respaldo'), h('span', `Guardar parte ${i + 1} de ${partes.length}`, h('small', tam(p.blob.size)))); return b; }))), null, 'chico');
};
function menuRespaldo() {
  if (almacen.boveda) return menuBoveda();
  const espacio = h('p.nota.espacio', 'Calculando espacio…'), suma = [...M.items.values()].reduce((a, i) => a + (i.tam || 0), 0);
  (almacen.uso ? almacen.uso() : Promise.resolve(null)).then(u => { espacio.textContent = u && u.cupo ? `Tus archivos ocupan ${tam(suma)}. Puedes guardar aproximadamente ${tam(Math.max(0, u.cupo - u.usado))} más en este dispositivo.` : `Tus archivos ocupan ${tam(suma)}.`; });
  const d = dialogo('Respaldo', h('div.lista-op', espacio,
    h('button.b', { onclick: intenta(async () => { d.close(); tostada('Preparando el respaldo…'); const m = await almacen.respaldo((a, b) => tostada(`Preparando el respaldo: ${Math.round(a / b * 100)} %`)); if (m) tostada(m); else $('.tostada')?.remove(); }) }, ico('respaldo'), h('span', 'Guardar un respaldo', h('small', almacen.movil ? 'Un archivo .zip con todo, menos la papelera (en partes si pesa mucho)' : 'Un solo archivo .zip con todo, menos la papelera'))),
    almacen.abrirUsb && h('button.b', { onclick: () => { d.close(); abrirMemoria(); } }, ico('usb'), h('span', 'Abrir memoria USB', h('small', 'Elige los .zip «Baul-exportado» de tu memoria para buscar en ellos sin copiarlos'))),
    almacen.abrirUsb && [...M.items.values()].some(i => i.usb) && h('button.b', { onclick: () => { d.close(); cerrarMemoria(); } }, ico('x'), h('span', 'Quitar la memoria USB', h('small', 'Deja de mostrar sus archivos para que la desconectes'))),
    almacen.exportar && h('button.b', { onclick: intenta(async () => { d.close(); tostada('Preparando la exportación…'); const m = await almacen.exportar((a, b) => tostada(`Preparando la exportación: ${Math.round(a / b * 100)} %`)); if (m) tostada(m); else $('.tostada')?.remove(); }) }, ico('usb'), h('span', 'Exportar a una memoria USB', h('small', 'Tus archivos con su nombre, en carpetas por tipo, más un índice. Se abren en cualquier compu'))),
    h('button.b', { onclick: () => { d.close(); const i = h('input', { type: 'file', hidden: true, onchange: intenta(async () => { const f = i.files[0]; i.remove(); if (f) await importar(f); }) }); document.body.append(i); i.click(); } }, ico('mas'), h('span', 'Traer un respaldo', h('small', 'Suma lo que falte; sirve para pasar archivos entre compu y celular')))), null, 'chico');
}
// Versión empresarial: copias cifradas, memoria USB cifrada y seguridad.
const B = () => globalThis.BAUL_BOVEDA;
function menuBoveda() {
  const espacio = h('p.nota.espacio', 'Calculando espacio…'), suma = [...M.items.values()].filter(i => !i.usb).reduce((a, i) => a + (i.tam || 0), 0), hayUsb = [...M.items.values()].some(i => i.usb);
  almacen.uso().then(u => { espacio.textContent = u && u.cupo ? `Tus archivos ocupan ${tam(suma)}. Puedes guardar aproximadamente ${tam(Math.max(0, u.cupo - u.usado))} más.` : `Tus archivos ocupan ${tam(suma)}.`; });
  const d = dialogo('Copias y seguridad', h('div.lista-op', espacio,
    h('button.b', { onclick: intenta(async () => { d.close(); await copiaCifrada(); }) }, ico('usb'), h('span', 'Exportar copia cifrada a una memoria USB', h('small', 'Queda ligada a este dispositivo (main). Otros solo pueden ver lo que compartas, con un código de 1 minuto'))),
    h('button.b', { onclick: () => { d.close(); abrirMemoria(); } }, ico('usb'), h('span', 'Abrir memoria USB', h('small', 'Elige la copia «Renglon-copia» (.zip) y el archivo «Renglon-llaves» de tu memoria'))),
    hayUsb && h('button.b', { onclick: () => { d.close(); cerrarMemoria(); } }, ico('x'), h('span', 'Quitar la memoria USB', h('small', 'Deja de mostrar sus archivos para que la desconectes'))),
    h('button.b', { onclick: () => { d.close(); B().seguridad(); } }, ico('marcar'), h('span', 'Seguridad', h('small', 'Combinación, contraseña de rescate y llave de recuperación')))), null, 'chico');
}
async function copiaCifrada() {
  tostada('Preparando la copia cifrada…');
  await almacen.respaldo((a, b) => tostada(`Cifrando la copia: ${Math.round(a / b * 100)} %`));
  $('.tostada')?.remove();
}
// Tres avisos antes de cambiar los dispositivos main. El último pide escribir una palabra.
async function tresAvisos(t1, t2, palabra) {
  if (!await confirmar('Aviso 1 de 3', t1, 'Continuar')) return false;
  if (!await confirmar('Aviso 2 de 3', t2, 'Sí, continuar')) return false;
  return new Promise(ok => {
    let r = false; const campo = h('input', { id: 'palabra', type: 'text', autocomplete: 'off', autocapitalize: 'characters' }), si = h('button.b.peligro', { type: 'submit', disabled: true }, 'Confirmar');
    campo.oninput = () => { si.disabled = campo.value.trim().toUpperCase() !== palabra; };
    const d = dialogo('Aviso 3 de 3', h('form.form', { onsubmit: e => { e.preventDefault(); if (si.disabled) return; r = true; d.close(); } }, h('p', `Para confirmar, escribe ${palabra}.`), h('div.campo', h('label', { for: 'palabra' }, 'Confirmación'), campo),
      h('div.piedlg', h('button.b', { type: 'button', onclick: () => d.close() }, 'Cancelar'), si)), null, 'chico');
    d.addEventListener('close', () => ok(r)); setTimeout(() => campo.focus(), 50);
  });
}
// Último paso: guardar el archivo de llaves en la USB (reemplazando el anterior).
function guardarEnUsb(r, que) {
  return new Promise(ok => {
    let hecho = false;
    const d = dialogo('Último paso: guardar en la USB', h('div.form', h('p', `Toca «Guardar en la USB», elige «Guardar en Archivos», entra a la carpeta de tu memoria y reemplaza el archivo «Renglon-llaves». ${que || ''}`)),
      [h('button.b', { onclick: () => d.close() }, 'Cancelar'), h('button.b.fuerte', { onclick: intenta(async () => { await r.guardar(); hecho = true; d.close(); }) }, 'Guardar en la USB')], 'chico');
    d.addEventListener('close', () => ok(hecho));
  });
}
// Muestra el código de 1 minuto con cuenta regresiva.
function mostrarCodigo(codigo, creado, titulo, pasos) {
  const cuenta = h('p.cuenta'), d = dialogo(titulo, h('div.compartir', h('p', 'El permiso ya quedó en tu USB. Ahora:'),
    h('ol', h('li', 'Quita la USB y conéctala al otro dispositivo.'), h('li', 'Ahí: Copias › Abrir memoria USB, y elige la copia y el archivo «Renglon-llaves».'), h('li', 'Que escriba este código y toque los 4 pasos de entrega que tú le digas en persona.')),
    h('p.codigo.grande', codigo), cuenta, h('p.nota', 'El código vence en 1 minuto. No lo mandes por mensaje.')), [h('button.b.fuerte', { onclick: () => d.close() }, 'Listo')], 'chico');
  const t = setInterval(() => { const q = Math.ceil((creado + 60000 - Date.now()) / 1000); cuenta.textContent = q > 0 ? `Vence en ${q} segundos` : 'Este código ya venció.'; if (q <= 0) clearInterval(t); }, 250);
  d.addEventListener('close', () => clearInterval(t));
}
// En otro dispositivo: pedir el código de 1 minuto + 4 pasos, o la llave de recuperación.
function pedirAcceso(res) {
  return new Promise(ok => {
    let r = null;
    const cod = h('input', { id: 'cod', type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'XXXX-XXXX' });
    const rec = h('input', { id: 'rec', type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'XXXX-XXXX-XXXX-…' });
    const d = dialogo('Esta copia es de otro dispositivo', h('div.form',
      res.vencido ? h('p.nota.mal', 'Ese código ya venció (dura 1 minuto). Pide uno nuevo al dispositivo main.') : res.codigoMal ? h('p.nota.mal', 'El código o los 4 pasos no coinciden.') : res.recMal ? h('p.nota.mal', 'Esa llave de recuperación no abre esta copia.') : null,
      h('p', h('b', 'Si te la están compartiendo:'), ' escribe el código de 1 minuto y después toca los 4 pasos de entrega.'),
      h('div.campo', h('label', { for: 'cod' }, 'Código de 1 minuto'), cod),
      h('button.b.fuerte', { type: 'button', onclick: () => { if (cod.value.replace(/[^A-Za-z2-7]/g, '').length !== 8) return tostada('El código tiene 8 letras y números.'); r = { codigo: cod.value }; d.close(); } }, 'Siguiente: 4 pasos'),
      h('p', { style: 'margin-top:14px' }, h('b', 'Si esta copia es tuya'), ' (cambiaste de teléfono): escribe tu llave de recuperación.'),
      h('div.campo', h('label', { for: 'rec' }, 'Llave de recuperación'), rec),
      h('button.b', { type: 'button', onclick: () => { if (!rec.value.trim()) return; r = { rec: rec.value }; d.close(); } }, 'Abrir con mi llave')), [h('button.b', { onclick: () => d.close() }, 'Cancelar')], 'chico');
    d.addEventListener('close', async () => { if (r?.codigo) { const pasos = await B().pasos4('Pasos de entrega'); r = pasos ? { ...r, pasos } : null; } ok(r); });
  });
}
const pedirNombre = () => new Promise(ok => {
  let r = null; const c = h('input', { id: 'nomdisp', type: 'text', maxLength: 40, value: /iPhone/.test(navigator.userAgent) ? 'iPhone' : 'Mi dispositivo' });
  const d = dialogo('Nombre de este dispositivo', h('form.form', { onsubmit: e => { e.preventDefault(); r = c.value.trim() || 'Dispositivo'; d.close(); } }, h('p', 'Así aparecerá en la lista de dispositivos main de esta USB.'), h('div.campo', h('label', { for: 'nomdisp' }, 'Nombre'), c), h('div.piedlg', h('button.b.fuerte', { type: 'submit' }, 'Guardar'))), null, 'chico');
  d.addEventListener('close', () => ok(r));
});
async function registrarEste() {
  const n = await pedirNombre(); if (!n) return;
  if (!await guardarEnUsb(await almacen.usb.registrarMain(n))) return; tostada('Listo. Este dispositivo ya es main de esta USB.'); pintar();
}
async function compartirVer() {
  const l = [...M.items.values()].filter(i => i.usb && !i.falta).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')); if (!l.length) return tostada('No hay archivos para compartir.');
  const marcas = new Map(l.map(it => [it.id, h('input', { type: 'checkbox', checked: true })]));
  const ids = await new Promise(ok => {
    let r = null; const d = dialogo('Compartir para ver', h('div.form', h('p', 'Elige qué archivos podrá ver el otro dispositivo. Solo podrá verlos con la USB conectada y mientras tenga la app abierta; no podrá guardarlos ni sacarlos.'),
      h('div.marcas', l.map(it => h('label.n-check', marcas.get(it.id), h('span', it.nombre))))),
      [h('button.b', { onclick: () => d.close() }, 'Cancelar'), h('button.b.fuerte', { onclick: () => { r = l.filter(it => marcas.get(it.id).checked).map(it => it.id.slice(1)); d.close(); } }, 'Siguiente')], 'chico');
    d.addEventListener('close', () => ok(r));
  });
  if (!ids?.length) return;
  const pasos = await B().entrega('Crea 4 pasos de entrega'); if (!pasos) return;
  const r = await almacen.usb.permisoVer(ids, pasos); if (!await guardarEnUsb(r, 'Al guardarlo empieza a correr el minuto.')) return; mostrarCodigo(r.codigo, r.creado, 'Código para ver archivos');
}
async function dispositivosMain() {
  const info = await almacen.usb.info(); if (!info) return;
  const fe = ms => new Date(ms).toLocaleDateString('es-MX', { dateStyle: 'medium' });
  const d = dialogo('Dispositivos main de esta USB', h('div.lista-op',
    h('p.nota', `Abren esta copia sin código y pueden compartir. Máximo ${info.max}.`),
    info.mains.map(m => h('div.dispmain', h('span', h('b', m.nombre + (m.esEste ? ' (este)' : '')), h('small', 'Desde ' + fe(m.alta))),
      h('button.b.chico.peligro', { onclick: intenta(async () => { d.close(); const ultimo = info.mains.length === 1;
        if (!await tresAvisos(`«${m.nombre}» dejará de abrir esta USB sin código.`, (ultimo ? 'Es el único dispositivo main: después solo podrás abrir la USB con tu llave de recuperación. ' : '') + 'Si ese dispositivo copió antes la USB completa, esa copia vieja la seguiría abriendo; para dejarlo fuera del todo, haz una copia nueva después.', 'ELIMINAR')) return;
        if (!await guardarEnUsb(await almacen.usb.eliminarMain(m.disp))) return; tostada(`«${m.nombre}» ya no es dispositivo main.`); }) }, 'Eliminar'))),
    !info.esMain && h('button.b', { onclick: intenta(async () => { d.close(); if (!await tresAvisos('Este dispositivo se agregará como main de esta USB.', 'Podrá abrirla sin código y compartir sus archivos.', 'AGREGAR')) return; await registrarEste(); }) }, h('span', 'Registrar este dispositivo como main', h('small', 'Porque abriste la copia con tu llave de recuperación'))),
    info.esMain && h('button.b', { onclick: intenta(async () => { d.close();
      if (!await tresAvisos('Vas a crear un código para agregar OTRO dispositivo como main.', 'Ese dispositivo podrá abrir la USB sin código y compartir tus archivos. Hazlo solo con un dispositivo tuyo o de tu total confianza.', 'AGREGAR')) return;
      const pasos = await B().entrega('Crea 4 pasos de entrega'); if (!pasos) return;
      const r = await almacen.usb.permisoMain(pasos, false); if (!await guardarEnUsb(r, 'Al guardarlo empieza a correr el minuto.')) return; mostrarCodigo(r.codigo, r.creado, 'Código para agregar dispositivo main'); }) }, h('span', 'Agregar otro dispositivo main', h('small', 'Código de 1 minuto + 4 pasos de entrega'))),
    info.esMain && h('button.b', { onclick: intenta(async () => { d.close();
      if (!await tresAvisos('Vas a mudar el dispositivo main a otro teléfono.', 'Cuando el nuevo se registre, ESTE dispositivo dejará de abrir la USB sin código.', 'MUDAR')) return;
      const pasos = await B().entrega('Crea 4 pasos de entrega'); if (!pasos) return;
      const r = await almacen.usb.permisoMain(pasos, true); if (!await guardarEnUsb(r, 'Al guardarlo empieza a correr el minuto.')) return; mostrarCodigo(r.codigo, r.creado, 'Código para mudar el dispositivo main'); }) }, h('span', 'Mudar a otro dispositivo', h('small', 'Para cuando cambias de teléfono y tienes los dos a la mano')))), null, 'chico');
}
async function importar(file, z) {
  let items;
  try { z ??= await leerZip(file); items = JSON.parse(await sacarTexto(z.get('baul.json'))).items; if (!Array.isArray(items)) throw 0; } catch { throw new Error('Ese archivo no es un respaldo de Baúl, o está incompleto.'); }
  const str = (v, n = 300) => typeof v === 'string' ? v.slice(0, n) : '';
  const nuevos = [], choques = []; let iguales = 0;
  const hs = new Set([...M.items.values()].map(i => i.hash).filter(Boolean));
  for (const c of items) {
    if (!c || !/^[a-z0-9]{16}$/.test(c.id) || !z.has('archivos/' + c.id)) continue;
    const i = { id: c.id, nombre: str(c.nombre) || 'Sin nombre', ext: /^[a-z0-9_]{1,12}$/.test(c.ext) ? c.ext : '', tipo: UNO[c.tipo] ? c.tipo : 'otro', desc: str(c.desc, 20000), etiquetas: Array.isArray(c.etiquetas) ? c.etiquetas.filter(e => typeof e === 'string').map(e => e.slice(0, 40)) : [], zona: Object.fromEntries(NIVELES.filter(n => str(c.zona?.[n])).map(n => [n, str(c.zona[n])])), fecha: /^\d{4}-\d\d-\d\d$/.test(c.fecha) ? c.fecha : '', imp: !!c.imp, lectura: ['si', 'vacio', 'no', 'error'].includes(c.lectura) ? c.lectura : 'no', ocr: c.ocr ? 1 : 0, creado: +c.creado || Date.now(), mod: +c.mod || Date.now(), borrado: 0 };
    const a = M.items.get(c.id);
    if (a) { if (a.mod === i.mod && a.hash === c.hash) iguales++; else choques.push({ a, i }); } else if (c.hash && hs.has(c.hash)) iguales++; else nuevos.push(i);
  }
  if (!nuevos.length && !choques.length) return tostada(iguales ? 'Ya tenías todo lo de ese respaldo.' : 'El respaldo está vacío.');
  const cu = ms => new Date(ms).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }), barra = h('progress', { hidden: true }), dice = h('p', { role: 'status' });
  for (const [k, c] of choques.entries()) {
    const o = (v, t) => { const r = h('input', { type: 'radio', name: 'c' + k, value: v }); r.checked = (v === 'i') === (c.i.mod > c.a.mod); r.addEventListener('change', () => c.gana = v); if (r.checked) c.gana = v; return h('label', r, t); };
    c.el = h('div.conf', h('b', c.a.nombre), o('a', `Dejar el de aquí (${c.a.borrado ? 'en la papelera, ' : ''}${cu(c.a.mod)})`), o('i', `Usar el del respaldo «${c.i.nombre}» (${cu(c.i.mod)})`));
  }
  let ocupado = false;
  const ir = h('button.b.fuerte', {
    onclick: async () => {
      ocupado = true; ir.disabled = true; barra.hidden = false; const l = [...nuevos, ...choques.filter(c => c.gana === 'i').map(c => c.i)]; barra.max = l.length; let n = 0;
      try {
        for (const i of l) { dice.textContent = `Trayendo «${i.nombre}»…`; const t = z.get(`textos/${i.id}.txt`), tx = t ? await sacarTexto(t, 16 << 20) : ''; M.poner(await almacen.guardar(await sacar(z.get('archivos/' + i.id)), i, tx), tx); barra.value = ++n; }
        ocupado = false; d.close(); tostada(plural(n, 'archivo traído del respaldo', 'archivos traídos del respaldo')); setTimeout(colaOCR, 300);
      } catch (e) { ocupado = false; d.close(); tostada(`Se trajeron ${n} de ${l.length}. ${e.message}`); }
      pintar();
    }
  }, 'Traer');
  const d = dialogo('Traer respaldo', h('div.form', h('p', [nuevos.length && plural(nuevos.length, 'archivo nuevo', 'archivos nuevos'), iguales && `${iguales} que ya tienes`].filter(Boolean).join(' y ') || 'No hay archivos nuevos', '.'), choques.length > 0 && h('p', `${plural(choques.length, 'archivo cambió', 'archivos cambiaron')} en los dos lados. Elige cuál conservar:`), choques.map(c => c.el), dice, barra), [h('button.b', { onclick: () => d.close() }, 'Cancelar'), ir]);
  d.addEventListener('cancel', e => ocupado && e.preventDefault());
}

/* ---------- detalle ---------- */
const MIME = { pdf: 'application/pdf', svg: 'image/svg+xml' };
const seVe = it => /^(jpe?g|jfif|png|gif|webp|avif|bmp|svg|heic|heif)$/.test(it.ext);
function cerrarDetalle() { $('.detalle')?.remove(); abierto = null; document.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); }
async function cambiar(it, v) { const n = { ...it, ...v, mod: Date.now() }; delete n.cambio; delete n.perdido; await almacen.meta([n]); if (it.perdido) n.perdido = true; M.poner(n); pintar(); return n; }
const papelera = intenta(async it => { await cambiar(it, { borrado: Date.now() }); cerrarDetalle(); tostada('Enviado a la papelera', 'Deshacer', intenta(() => cambiar(M.items.get(it.id), { borrado: 0 }))); });
const borrar = intenta(async l => {
  if (!await confirmar('Eliminar para siempre', `${l.length === 1 ? `«${l[0].nombre}» se borrará` : `${l.length} archivos se borrarán`} y no se podrá recuperar.`, 'Eliminar')) return;
  await almacen.borrar(l.map(i => i.id)); l.forEach(i => M.quitar(i.id)); cerrarDetalle(); pintar(); tostada(plural(l.length, 'archivo eliminado', 'archivos eliminados'));
});
function detalle(id) {
  const it = M.items.get(id); cerrarDetalle(); if (!it) return; abierto = id;
  document.querySelector(`[data-id="${id}"]`)?.classList.add('sel');
  const pre = h('div.previa'), f = () => pre.replaceChildren(ficha(it)), tx = M.doc.get(id).texto;
  if (it.perdido) f();
  else if (seVe(it)) almacen.url(it, MIME[it.ext]).then(u => pre.append(h('img', { src: u, alt: it.nombre, onerror: f }))).catch(f);
  else if (it.ext === 'pdf' && !almacen.movil) almacen.url(it).then(u => pre.append(h('iframe', { src: u, title: it.nombre })));
  else if (it.ext === 'pdf') { pre.classList.add('toca'); pre.onclick = () => visorPdf(it); (almacen.mini ? almacen.mini(it) : Promise.reject()).then(u => pre.append(h('img', { src: u, alt: 'Primera página de ' + it.nombre }), h('span.verpdf', 'Toca para ver el PDF'))).catch(() => pre.append(ficha(it), h('span.verpdf', 'Toca para ver el PDF'))); }
  else if (it.tipo === 'audio' || it.tipo === 'video') almacen.url(it).then(u => pre.append(h(it.tipo, { src: u, controls: true, onerror: f }))).catch(f);
  else if (tx) pre.append(h('pre', { tabindex: '0' }, tx.slice(0, 1500) + (tx.length > 1500 ? '…' : '')));
  else f();
  if (it.usb) return detalleUsb(it, pre, tx);
  const aviso = it.perdido ? h('p.nota.mal', 'El archivo ya no está en la carpeta Datos. Quizá se movió o se borró por fuera.') : it.lectura === 'si' ? null : it.tipo === 'audio' || it.tipo === 'video' ? null : h('p.nota', it.tipo === 'foto' || it.tipo === 'imagen' ? (!almacen.ocr ? 'La app no lee el texto de las fotos. Si escribes en la descripción lo que dice, la encontrarás por frase.' : !it.ocr ? 'Leyendo el texto de esta foto… En un momento la podrás encontrar por lo que dice.' : 'No se encontró texto en esta foto. Si escribes en la descripción lo que dice, la encontrarás por frase.') : it.ext === 'pdf' && almacen.ocr && it.lectura === 'vacio' && !it.ocr ? 'Este PDF parece escaneado. Leyendo su texto…' : it.lectura === 'vacio' ? 'No tiene texto que se pueda leer; puede ser un escaneo. Escribe en la descripción lo que dice para encontrarlo por frase.' : 'No se pudo leer el texto de este archivo. Escribe en la descripción lo que dice para encontrarlo por frase.');
  const z = zonaTxt(it.zona), d = (a, b) => b && b.length ? [h('dt', a), h('dd', b)] : null;
  const p = h('aside.detalle', { 'aria-label': 'Detalle del archivo', tabindex: '-1' },
    h('header', h('button.ic', { 'aria-label': it.imp ? 'Quitar de importantes' : 'Marcar importante', 'aria-pressed': String(it.imp), onclick: intenta(async () => { await cambiar(it, { imp: !it.imp }); detalle(id); }) }, ico('estrella', it.imp ? 'estre' : '')), h('button.ic', { 'aria-label': 'Cerrar', onclick: cerrarDetalle }, ico('x'))),
    pre, h('h2', it.nombre),
    h('div.acc', it.borrado ? [h('button.b.fuerte', { onclick: intenta(async () => { await cambiar(it, { borrado: 0 }); cerrarDetalle(); tostada('Archivo recuperado'); }) }, 'Recuperar'), h('button.b.peligro', { onclick: () => borrar([it]) }, 'Eliminar para siempre')] : [
      !it.perdido && it.ext === 'pdf' && almacen.movil && h('button.b.fuerte', { onclick: () => visorPdf(it) }, 'Ver PDF'), !it.perdido && h('button.b' + (it.ext === 'pdf' && almacen.movil ? '' : '.fuerte'), { onclick: intenta(() => almacen.abrir(it)) }, it.ext === 'pdf' && almacen.movil ? 'Abrir en otra app' : 'Abrir'), h('button.b', { onclick: () => editar(it) }, 'Editar datos'),
      !it.perdido && h('button.b', { onclick: intenta(() => almacen.copia(it)) }, 'Guardar una copia'), almacen.carpeta && !it.perdido && h('button.b', { onclick: intenta(() => almacen.carpeta(it)) }, 'Ver en carpeta'), h('button.b.peligro', { onclick: () => papelera(it) }, 'A la papelera')]),
    aviso, h('dl', d('Qué es', UNO[it.tipo] + (it.ext ? ` (${it.ext.toUpperCase()})` : '')), d('Descripción', it.desc),
      d('Etiquetas', it.etiquetas.map(e => [h('button.chip', { onclick: () => { limpiarFiltros(); E.etiqueta = e; cerrarDetalle(); pintar(); } }, e), ' '])), d('Zona', z.join(', ')), d('Fecha', fechaBonita(fechaDe(it))), d('Agregado', fechaBonita(diaLocal(it.creado))), d('Tamaño', tam(it.tam))));
  document.body.append(p); p.focus({ preventScroll: true });
  p.addEventListener('keydown', e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' || /INPUT|TEXTAREA|SELECT|IFRAME/.test(e.target.tagName)) return; const l = [...document.querySelectorAll('[data-id]')], i = l.findIndex(x => x.dataset.id === id), s = l[i + (e.key === 'ArrowDown' ? 1 : -1)]; if (s) { e.preventDefault(); detalle(s.dataset.id); s.scrollIntoView({ block: 'nearest' }); } });
}
// Detalle de un archivo que está en la memoria USB: se puede ver, abrir, copiar o traer a Baúl.
function detalleUsb(it, pre, tx) {
  const z = zonaTxt(it.zona), d = (a, b) => b && b.length ? [h('dt', a), h('dd', b)] : null, ok = !it.falta;
  const traer = intenta(async () => {
    const u = almacen.uso && await almacen.uso();
    if (u && u.cupo && it.tam > (u.cupo - u.usado) * 0.95) return avisoEspacio('No hay espacio suficiente', `Este archivo pesa ${tam(it.tam)} y en este dispositivo solo quedan unos ${tam(Math.max(0, u.cupo - u.usado))} para Baúl.`);
    tostada(`Guardando «${it.nombre}» en Baúl…`);
    const { id, usb, falta, ruta, parte, ...meta } = it, real = id.slice(1), b = await almacen.blob(id);
    const n = await almacen.guardar(b, { ...meta, id: real, mod: Date.now() }, tx || '');
    M.quitar(id); M.poner(n, tx || ''); cerrarDetalle(); pintar(); tostada(`«${n.nombre}» ya está guardado en Baúl.`, 'Ver', () => detalle(n.id));
  });
  const p = h('aside.detalle', { 'aria-label': 'Detalle del archivo', tabindex: '-1' },
    h('header', h('span.chip', ico('usb'), ' En la memoria USB'), h('button.ic', { 'aria-label': 'Cerrar', onclick: cerrarDetalle }, ico('x'))),
    pre, h('h2', it.nombre),
    h('div.acc', ok && it.soloVer ? [it.ext === 'pdf' && h('button.b.fuerte', { onclick: () => visorPdf(it) }, 'Ver PDF')] : ok ? [it.ext === 'pdf' && h('button.b.fuerte', { onclick: () => visorPdf(it) }, 'Ver PDF'), h('button.b' + (it.ext === 'pdf' ? '' : '.fuerte'), { onclick: intenta(() => almacen.abrir(it)) }, it.ext === 'pdf' ? 'Abrir en otra app' : 'Abrir'), h('button.b', { onclick: intenta(() => almacen.copia(it)) }, 'Guardar una copia'), h('button.b', { onclick: traer }, 'Guardar en Baúl')] : []),
    ok && it.soloVer && tx && !seVe(it) && it.ext !== 'pdf' && it.tipo !== 'audio' && it.tipo !== 'video' && h('button.b', { onclick: () => dialogo(it.nombre, h('pre.textocompleto', tx), null) }, 'Ver todo el texto'),
    h('p.nota', ok && it.soloVer ? 'Te lo compartieron solo para ver: no se puede guardar, abrir en otra app ni copiar. Se cerrará al salir de la app.' : ok ? 'Este archivo se lee directo de tu memoria USB y no ocupa espacio en el dispositivo. «Guardar en Baúl» lo copia aquí.' : `Está en la parte ${it.parte} de la exportación. Abre también esa parte desde Respaldo › Abrir memoria USB.`),
    h('dl', d('Qué es', UNO[it.tipo] + (it.ext ? ` (${it.ext.toUpperCase()})` : '')), d('Descripción', it.desc), d('Etiquetas', it.etiquetas.join(', ')), d('Zona', z.join(', ')), d('Fecha', fechaBonita(fechaDe(it))), d('Tamaño', tam(it.tam))));
  document.body.append(p); p.focus({ preventScroll: true });
}
async function abrirMemoria() {
  const i = h('input', { type: 'file', multiple: true, hidden: true, accept: almacen.boveda ? '.zip,.json,application/zip,application/json' : '.zip,application/zip' });
  i.addEventListener('change', intenta(async () => {
    const l = [...i.files]; i.remove(); if (!l.length) return;
    tostada('Leyendo la memoria USB…');
    let res = await almacen.abrirUsb(l);
    if (res.faltaLlaves) return tostada('Elige también el archivo «Renglon-llaves» que está junto a la copia en tu USB.');
    if (res.faltaCopia) return tostada('Elige también la copia «Renglon-copia» (.zip), junto con el archivo de llaves.');
    while (res.necesita) { $('.tostada')?.remove(); const o = await pedirAcceso(res); if (!o) return; tostada('Abriendo la copia…'); res = await almacen.abrirUsb(l, o); }
    const { lista = [], textos = {}, malos } = res; let n = 0, ya = 0;
    usbModo = res.modo || 'main';
    for (const c of lista) {
      // En la versión empresarial se muestran aunque ya estén aquí: desde la sección USB se comparte.
      if (M.items.has(c.id)) { ya++; if (!almacen.boveda) continue; }
      const it = { ...c, id: 'U' + c.id, usb: 1, borrado: 0, imp: !!c.imp, etiquetas: Array.isArray(c.etiquetas) ? c.etiquetas : [], zona: c.zona || {}, desc: c.desc || '' };
      M.poner(it, textos[c.id] || ''); n++;
    }
    if (almacen.boveda) ya = 0;
    if (!n && !ya) return tostada(malos ? (almacen.boveda ? 'Ese archivo no es una copia cifrada. Elige los .zip «Renglon-copia».' : 'Ese archivo no es una exportación de Baúl. Elige los .zip «Baul-exportado».') : 'La exportación está vacía.');
    limpiarFiltros(true); E.usb = n > 0; pintar();
    if (usbModo === 'alta') { tostada('Código correcto.'); setTimeout(intenta(async () => { if (await tresAvisos('Este dispositivo se registrará como main de esta USB.', 'Podrá abrirla sin código y compartir sus archivos.', 'AGREGAR')) await registrarEste(); }), 400); return; }
    if (usbModo === 'rec') { setTimeout(() => tostada('Abriste la copia con tu llave de recuperación. Si cambiaste de teléfono, regístralo como main en «Dispositivos main».'), 300); }
    if (usbModo === 'ver') return tostada(`Puedes ver ${plural(n, 'archivo', 'archivos')}. Solo mientras tengas la app abierta: no se pueden guardar ni sacar.`);
    tostada(`${plural(n, 'archivo de la USB listo', 'archivos de la USB listos')} para buscar.${ya ? ` ${plural(ya, 'ya estaba', 'ya estaban')} en Baúl.` : ''}${lista.some(c => c.falta) ? ' Faltan partes: ábrelas también para ver todos.' : ''}`);
  }));
  document.body.append(i); i.click();
}
let usbModo = null;
// Lo compartido «solo para ver» desaparece en cuanto la app se va a segundo plano.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && [...M.items.values()].some(i => i.soloVer)) cerrarMemoria(true); });
// Trae a este dispositivo todos los archivos de la memoria USB que se ven ahora.
async function traerTodos() {
  const l = [...M.items.values()].filter(i => i.usb && !i.falta && !i.soloVer && !M.items.has(i.id.slice(1))); if (!l.length) return tostada('Todos los archivos de la USB ya están en este dispositivo.');
  const total = l.reduce((a, i) => a + (i.tam || 0), 0), u = almacen.uso && await almacen.uso();
  if (u && u.cupo && total > (u.cupo - u.usado) * 0.95) return avisoEspacio('No hay espacio suficiente', `Estos archivos pesan ${tam(total)} y en este dispositivo solo quedan unos ${tam(Math.max(0, u.cupo - u.usado))}.`);
  let n = 0;
  for (const it of l) {
    tostada(`Guardando ${n + 1} de ${l.length}: «${it.nombre}»…`);
    const tx = M.doc.get(it.id)?.texto || '', { id, usb, falta, ruta, parte, ...meta } = it;
    const x = await almacen.guardar(await almacen.blob(id), { ...meta, id: id.slice(1), mod: Date.now() }, tx);
    M.quitar(id); M.poner(x, tx); n++;
  }
  cerrarDetalle(); E.usb = [...M.items.values()].some(i => i.usb); pintar(); setTimeout(colaOCR, 300);
  tostada(`${plural(n, 'archivo guardado', 'archivos guardados')} en este dispositivo.`);
}
function cerrarMemoria(callado) { for (const it of [...M.items.values()]) if (it.usb) M.quitar(it.id); almacen.cerrarUsb(); usbModo = null; $('.visor')?.cerrar?.(); limpiarFiltros(); cerrarDetalle(); pintar(); if (!callado) tostada('Listo. Ya puedes desconectar la memoria USB.'); }

/* ---------- visor de PDF dentro de la app ---------- */
async function visorPdf(it) {
  $('.visor')?.remove();
  const hojas = h('div.hojas'), pie = h('span', 'Abriendo…'), zoom = [1, 1.5, 2.2]; let z = 0, tarea, doc, obs;
  const cerrar = () => { obs?.disconnect(); tarea?.destroy(); v.remove(); };
  const v = h('div.visor', { role: 'dialog', 'aria-label': 'PDF ' + it.nombre },
    h('header', h('button.ic', { 'aria-label': 'Cerrar', onclick: cerrar }, ico('x')), h('b', it.nombre), pie,
      h('button.ic', { 'aria-label': 'Alejar', onclick: () => { if (z > 0) { z--; dibujar(); } } }, '−'), h('button.ic', { 'aria-label': 'Acercar', onclick: () => { if (z < zoom.length - 1) { z++; dibujar(); } } }, '+')), hojas);
  v.cerrar = cerrar; document.body.append(v);
  try { tarea = await abrirPdf(await almacen.blob(it.id)); doc = await tarea.promise; }
  catch { pie.textContent = ''; hojas.append(h('p.nota.mal', 'No se pudo abrir este PDF dentro de la app. Usa «Abrir en otra app».')); return; }
  pie.textContent = plural(doc.numPages, 'página', 'páginas');
  const p1 = (await doc.getPage(1)).getViewport({ scale: 1 }), prop = p1.height / p1.width, dpr = Math.min(2, devicePixelRatio || 1);
  async function pintarHoja(c) {
    if (c._hecho || !v.isConnected) return; c._hecho = true;
    const p = await doc.getPage(+c.dataset.n), base = p.getViewport({ scale: 1 }), w = c.clientWidth || hojas.clientWidth, vp = p.getViewport({ scale: w * dpr / base.width });
    c.width = vp.width; c.height = vp.height; c.style.aspectRatio = `${base.width} / ${base.height}`;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    await p.render({ canvasContext: g, viewport: vp }).promise.catch(() => { }); p.cleanup();
  }
  function dibujar() {
    obs?.disconnect(); hojas.style.setProperty('--z', zoom[z]); hojas.replaceChildren();
    obs = new IntersectionObserver(es => { for (const e of es) { const c = e.target; if (e.isIntersecting) pintarHoja(c); else if (c._hecho && Math.abs(e.boundingClientRect.top) > innerHeight * 4) { c._hecho = false; c.width = c.height = 0; } } }, { root: hojas, rootMargin: '150% 0px' });
    for (let n = 1; n <= doc.numPages; n++) { const c = h('canvas', { 'data-n': n, 'aria-label': 'Página ' + n, style: `aspect-ratio:1 / ${prop}` }); hojas.append(c); obs.observe(c); }
  }
  dibujar();
}

function editar(it) {
  const nom = h('input', { type: 'text', id: 'f-nom', required: true, maxlength: '180' }), tipo = selTipo(it.tipo, { id: 'f-tipo' }), datos = datosForm(it); nom.value = it.nombre;
  const d = dialogo('Editar datos', h('form.form', { onsubmit: intenta(async e => { e.preventDefault(); await cambiar(M.items.get(it.id), { ...datos.valor(), nombre: nom.value.trim() || it.nombre, tipo: tipo.value }); d.close(); detalle(it.id); }) }, h('div.campo', h('label', { for: 'f-nom' }, 'Nombre'), nom), h('div.campo', h('label', { for: 'f-tipo' }, 'Qué es'), tipo), datos.els, h('div.piedlg', h('button.b', { type: 'button', onclick: () => d.close() }, 'Cancelar'), h('button.b.fuerte', { type: 'submit' }, 'Guardar cambios'))));
}

/* ---------- pantalla principal ---------- */
function limpiarFiltros(texto) { Object.assign(E, { tipo: '', imp: false, usb: false, papelera: false, etiqueta: '', zona: {}, desde: '', hasta: '' }); tope = 120; if (texto) { E.q = ''; $('#q').value = ''; } }
const ficha = it => h('span.ficha' + ((it.ext || '').length > 4 ? '.larga' : ''), { 'data-t': it.tipo }, it.ext || '?');
// Las miniaturas se piden solo cuando están por aparecer en pantalla.
const vigia = 'IntersectionObserver' in globalThis ? new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { vigia.unobserve(e.target); e.target._cargar?.(); } }, { rootMargin: '400px' }) : null;
function mini(it, cl) {
  const conMini = almacen.mini && (seVe(it) || it.ext === 'pdf' && cl !== '.mini');
  if (it.perdido || !(seVe(it) || conMini)) return ficha(it);
  const i = h('img' + cl, { alt: '', decoding: 'async' }), mal = () => i.isConnected ? i.replaceWith(ficha(it)) : (i._mal = true);
  i.onerror = mal;
  i._cargar = () => (conMini ? almacen.mini(it) : almacen.url(it, MIME[it.ext])).then(u => { i.src = u; }).catch(mal);
  if (vigia) vigia.observe(i); else i._cargar();
  return i;
}
function conMarcas(t, ms) { const r = []; let p = 0; for (const [a, b] of ms) { r.push(t.slice(p, a), h('mark', t.slice(a, b))); p = b; } r.push(t.slice(p)); return r; }
function marcarNombre(t, q) { const n = norm(t); if (n.length !== t.length) return [t]; const m = []; for (const w of palabras(q)) for (let i = n.indexOf(w); i >= 0; i = n.indexOf(w, i + w.length)) if (!i || !/[\p{L}\p{N}]/u.test(n[i - 1])) m.push([i, i + w.length]); m.sort((a, b) => a[0] - b[0]); return conMarcas(t, m.filter((x, i) => !i || x[0] >= m[i - 1][1])); }

function armar() {
  const modos = [['todo', 'Todo'], ['nombre', 'Nombre'], ['frase', 'Frase de adentro']];
  const q = h('input', { id: 'q', type: 'search', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': 'Buscar archivos', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'sug' });
  const sug = h('div.sug', { id: 'sug', role: 'listbox', hidden: true });
  $('#app').replaceChildren(h('div.marco',
    h('nav.lado', { 'aria-label': 'Secciones' }, h('div.logo', h('img', { src: 'icono.svg', alt: '' }), h('span', { style: 'flex:1' }, 'Baúl'), almacen.donde && h('button.b.chico.solo-movil', { onclick: menuDonde, 'aria-label': 'Dónde se guarda' }, ico(almacen.donde.tipo === 'usb' ? 'usb' : 'telefono'), almacen.donde.tipo === 'usb' ? 'USB' : 'Teléfono'), almacen.abrirUsb && h('button.b.chico.solo-movil', { onclick: () => [...M.items.values()].some(i => i.usb) ? (limpiarFiltros(true), E.usb = true, cerrarDetalle(), pintar()) : abrirMemoria(), 'aria-label': 'Memoria USB' }, ico('usb'), 'USB'), h('button.b.chico.solo-movil', { onclick: menuRespaldo }, ico('respaldo'), almacen.boveda ? 'Copias' : 'Respaldo'), B()?.bloquear && h('button.ic.solo-movil', { onclick: () => B().bloquear(), 'aria-label': 'Bloquear', title: 'Bloquear' }, ico('candado'))), h('div.secs'),
      h('div.abajo', h('button.sec', { onclick: menuRespaldo }, ico('respaldo'), h('span', 'Respaldo')), almacen.cerrar && h('button.sec', { onclick: intenta(async () => { await almacen.cerrar(); cerrada = true; caida('Baúl se cerró', 'Ya puedes expulsar la USB y cerrar esta pestaña.'); }) }, ico('salir'), h('span', 'Cerrar Baúl')))),
    h('main.centro', h('div.cab', h('div.modos', { role: 'radiogroup', 'aria-label': 'Dónde buscar' }, modos.map(([k, t]) => h('button', { role: 'radio', 'data-m': k, onclick: () => { E.modo = k; tope = 120; pintar(); q.focus(); } }, t)), h('button', { id: 'bfil', onclick: () => { E.panel = !E.panel; pintar(); } }, 'Filtros')), h('div.linea1', h('div.busca', h('div.barra', ico('lupa'), q, h('button.ic', { id: 'borra', 'aria-label': 'Borrar búsqueda', hidden: true, onclick: () => { q.value = ''; E.q = ''; q.focus(); pintar(); verSug(); } }, ico('x'))), sug), h('button.b.fuerte', { style: 'min-height:54px', onclick: menuAgregar }, ico('mas'), 'Agregar')),
      h('div.filtros'), h('div.panel', { hidden: true })), h('section.res', { 'aria-live': 'off' }))),
    h('button.b.fuerte.flota', { onclick: menuAgregar }, ico('mas'), 'Agregar'));
  let ops = [], k = -1, t;
  const cierra = () => { sug.hidden = true; k = -1; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); };
  const recordar = s => { s = s.trim(); if (s.length < 2) return; recientes = [s, ...recientes.filter(x => norm(x) !== norm(s))].slice(0, 12); ponerLS('recientes', recientes); };
  const toma = o => {
    cierra();
    if (o.c === 'archivo') { recordar(q.value); return detalle(o.it.id); }
    if (o.c === 'etiqueta') { limpiarFiltros(true); E.etiqueta = o.t; } else if (o.c === 'zona') { limpiarFiltros(true); E.zona = { [o.n]: o.t }; }
    else { q.value = E.q = o.t; if (o.c === 'frase') E.modo = 'frase'; recordar(o.t); }
    q.blur(); pintar();
  };
  function verSug() {
    ops = M.sugerir(q.value, E.modo, filtro(), recientes); if (!ops.length || document.activeElement !== q) return cierra();
    const n = norm(q.value.trim()), de = { reciente: 'reloj', zona: 'zona', etiqueta: 'etiqueta', frase: 'frase' }, al = { archivo: o => UNO[o.it.tipo], zona: o => NOMNIV[o.n], etiqueta: () => 'Etiqueta', frase: () => 'Dentro de un archivo', reciente: () => '' };
    sug.replaceChildren(...ops.map((o, i) => { const kk = n && norm(o.t).startsWith(n) ? n.length : 0; return h('div', { role: 'option', id: 's' + i, onpointerdown: e => e.preventDefault(), onclick: () => toma(o) }, ico(de[o.c] || o.it.tipo), h('span.t', kk ? [o.t.slice(0, kk), h('b', o.t.slice(kk))] : o.t), h('small', al[o.c](o))); })); sug.hidden = false; k = -1; q.setAttribute('aria-expanded', 'true');
  }
  globalThis.verSug = verSug;
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { E.q = q.value; tope = 120; pintar(); verSug(); }, M.items.size > 800 ? 160 : 60); });
  q.addEventListener('focus', verSug); q.addEventListener('click', () => sug.hidden && verSug()); q.addEventListener('blur', cierra);
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (sug.hidden) return verSug(); e.preventDefault(); k += e.key === 'ArrowDown' ? 1 : -1; if (k < -1) k = ops.length - 1; if (k >= ops.length) k = -1; [...sug.children].forEach((c, i) => c.setAttribute('aria-selected', i === k)); k >= 0 ? q.setAttribute('aria-activedescendant', 's' + k) : q.removeAttribute('aria-activedescendant'); }
    else if (e.key === 'Enter') { clearTimeout(t); if (k >= 0) toma(ops[k]); else { E.q = q.value; recordar(q.value); cierra(); pintar(); if (almacen.movil) q.blur(); } }
    else if (e.key === 'Escape') { if (!sug.hidden) { cierra(); e.stopPropagation(); } else if (q.value) { q.value = E.q = ''; pintar(); } }
  });
}

function pintarPanel() {
  const p = $('.panel'); p.hidden = !E.panel; if (!E.panel) return;
  const its = [...M.items.values()].filter(i => !i.borrado), sel = (id, t, ops, v, f) => { const s = h('select', { id, onchange: () => { f(s.value); pintar(); } }, h('option', { value: '' }, 'Cualquiera'), ops.map(o => h('option', { value: o }, o))); s.value = v || ''; return h('div.campo', h('label', { for: id }, t), s); };
  const fe = (id, t, k) => { const i = h('input', { type: 'date', id, onchange: () => { E[k] = i.value; pintar(); } }); i.value = E[k]; return h('div.campo', h('label', { for: id }, t), i); };
  const et = todasEtq(), lugares = NIVELES.map(n => [n, [...new Set(its.map(i => i.zona?.[n]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))]).filter(([, l]) => l.length);
  const nz = NIVELES.findLast(n => E.zona[n]), lug = h('select', { id: 'p-lugar', onchange: () => { const [n, v] = lug.value ? JSON.parse(lug.value) : []; E.zona = n ? { [n]: v } : {}; pintar(); } }, h('option', { value: '' }, 'Cualquiera'), lugares.map(([n, l]) => h('optgroup', { label: NOMNIV[n] }, l.map(v => h('option', { value: JSON.stringify([n, v]) }, v)))));
  if (nz) { lug.value = JSON.stringify([nz, E.zona[nz]]); if (!lug.value) lug.append(h('option', { value: JSON.stringify([nz, E.zona[nz]]), selected: true }, E.zona[nz])); }
  p.replaceChildren(...[!lugares.length && !et.length && h('p.datos.ayuda', 'Cuando agregues zona o etiquetas a tus archivos, podrás filtrar por ellas aquí.'), (lugares.length || nz) && h('div.campo', h('label', { for: 'p-lugar' }, 'Zona'), lug),
    et.length || E.etiqueta ? sel('p-etq', 'Etiqueta', [...et].sort((a, b) => a.localeCompare(b, 'es')), E.etiqueta, v => { E.etiqueta = v; }) : null, fe('p-desde', 'Desde', 'desde'), fe('p-hasta', 'Hasta', 'hasta')].filter(Boolean));
}
function pintar() {
  const its = [...M.items.values()], vivos = its.filter(i => !i.borrado), q = E.q.trim(), foco = document.activeElement?.id;
  const sec = (ic, t, n, act, f) => h('button.sec', { 'aria-current': String(act), onclick: () => { const z = { etiqueta: E.etiqueta, zona: E.zona, desde: E.desde, hasta: E.hasta }; limpiarFiltros(); Object.assign(E, z); f(); cerrarDetalle(); pintar(); scrollTo(0, 0); } }, ico(ic), h('span', t), h('small', String(n)));
  const x0 = $('.secs').scrollLeft, tipos = TIPOS.map(([k, t]) => [k, t, vivos.filter(i => i.tipo === k).length]).filter(([k, , n]) => n || E.tipo === k);
  $('.secs').replaceChildren(sec('todo', 'Todos', vivos.length, !E.tipo && !E.imp && !E.usb && !E.papelera, () => { }), sec('estrella', 'Importantes', vivos.filter(i => i.imp).length, E.imp, () => { E.imp = true; }), ...(vivos.some(i => i.usb) ? [sec('usb', 'Memoria USB', vivos.filter(i => i.usb).length, E.usb, () => { E.usb = true; })] : []), h('hr'),
    ...(tipos.length ? [...tipos.map(([k, t, n]) => sec(k, t, n, E.tipo === k, () => { E.tipo = k; })), h('hr')] : []), sec('basura', 'Papelera', its.length - vivos.length, E.papelera, () => { E.papelera = true; }));
  $('.secs').scrollLeft = x0;
  document.querySelectorAll('.modos [data-m]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.m === E.modo)));
  $('#q').placeholder = { todo: 'Busca por nombre, frase, lugar, etiqueta…', nombre: 'Nombre del archivo', frase: 'Escribe la frase que recuerdas' }[E.modo];
  $('#borra').hidden = !$('#q').value; const nf = (E.etiqueta ? 1 : 0) + Object.keys(E.zona).length + (E.desde ? 1 : 0) + (E.hasta ? 1 : 0); $('#bfil').textContent = nf ? `Filtros (${nf})` : 'Filtros'; $('#bfil').setAttribute('aria-expanded', String(E.panel));
  const ch = (t, f) => h('button.chip', { 'aria-label': 'Quitar filtro ' + t, onclick: () => { f(); pintar(); } }, t, ' ×');
  $('.filtros').replaceChildren(...[E.etiqueta && ch('Etiqueta: ' + E.etiqueta, () => E.etiqueta = ''), ...NIVELES.filter(n => E.zona[n]).map(n => ch(E.zona[n], () => { delete E.zona[n]; })), E.desde && ch('Desde ' + fechaBonita(E.desde), () => E.desde = ''), E.hasta && ch('Hasta ' + fechaBonita(E.hasta), () => E.hasta = '')].filter(Boolean));
  pintarPanel();

  const { res, aprox, corregida } = M.buscar(q, E.modo, filtro()); if (!q) res.sort(E.papelera ? (a, b) => b.it.borrado - a.it.borrado : ORDEN[orden] || ORDEN.recientes);
  const R = $('.res'), out = [], hayF = E.etiqueta || Object.keys(E.zona).length || E.desde || E.hasta;
  if (!res.length) {
    const otro = corregida && h('p.quiza', 'Quizás quisiste decir ', h('button', { onclick: () => { E.q = $('#q').value = corregida; pintar(); } }, corregida));
    out.push(h('div.vacio', ...(q ? [h('h2', 'No encontré eso'), otro, h('p', E.modo === 'nombre' ? 'Ningún archivo se llama así. Prueba buscar en todo.' : hayF || E.tipo || E.imp ? 'Nada coincide con esos filtros puestos.' : 'Prueba con menos palabras o con otra parte de la frase.'), E.modo !== 'todo' && h('button.b', { onclick: () => { E.modo = 'todo'; pintar(); } }, 'Buscar en todo'), (hayF || E.tipo || E.imp || E.papelera) && h('button.b', { onclick: () => { limpiarFiltros(); pintar(); } }, 'Quitar filtros')]
      : !vivos.length && !E.papelera ? [h('h2', 'Guarda tu primer archivo'), h('p', almacen.donde?.tipo === 'usb' ? 'Todo se queda en tu memoria USB, sin internet.' : almacen.movil ? 'Todo se queda en este teléfono, sin internet.' : 'Todo se queda en esta USB o carpeta, sin internet. También puedes arrastrar archivos hasta aquí.'), h('button.b.fuerte', { onclick: menuAgregar }, ico('mas'), 'Agregar archivos'), h('p.consejo', 'Consejo: si olvidas cómo se llama un archivo, busca una frase que recuerdes de adentro.')]
        : [h('h2', E.papelera ? 'La papelera está vacía' : 'Aún no hay nada aquí'), (hayF) && h('button.b', { onclick: () => { limpiarFiltros(); pintar(); } }, 'Quitar filtros')])));
  } else {
    const rej = vista === 'rejilla' && !q, ver = res.slice(0, tope), toca = id => selec && M.items.get(id)?.usb ? tostada('Los archivos de la memoria USB no se pueden seleccionar. Usa «Guardar en Baúl» en cada uno.') : selec ? (selec.has(id) ? selec.delete(id) : selec.add(id), pintar()) : detalle(id), mc = id => selec?.has(id) ? '.marcada' : '';
    out.push(h('div.resumen', h('p', { role: 'status' }, aprox ? ['Nadie tiene esa frase exacta. ', h('b', plural(res.length, 'archivo se parece', 'archivos se parecen')), ' por sus palabras:'] : [h('b', plural(res.length, 'archivo', 'archivos')), q && (E.modo === 'frase' ? ' con esa frase' : ' para tu búsqueda')]),
      !q && !E.papelera && (() => { const s = h('select.orden', { 'aria-label': 'Ordenar', onchange: () => { orden = s.value; ponerLS('orden', orden); pintar(); } }, Object.entries(NOMORD).map(([k, t]) => h('option', { value: k }, t))); s.value = orden; return s; })(),
      selec ? [h('button.b.chico', { onclick: () => { const vv = ver.filter(r => !r.it.usb), todos = vv.every(r => selec.has(r.it.id)); vv.forEach(r => todos ? selec.delete(r.it.id) : selec.add(r.it.id)); pintar(); } }, ver.filter(r => !r.it.usb).every(r => selec.has(r.it.id)) ? 'Ninguno' : 'Todos'), h('button.b.chico', { onclick: () => { selec = null; pintar(); } }, 'Listo')]
        : h('button.ic', { 'aria-label': 'Seleccionar varios', title: 'Seleccionar varios', onclick: () => { selec = new Set(); pintar(); } }, ico('marcar')),
      !selec && E.usb && usbModo !== 'ver' && h('button.b.chico', { onclick: intenta(traerTodos) }, 'Guardar todos aquí'),
      !selec && E.usb && almacen.usb?.puedeTodo() && h('button.b.chico', { onclick: intenta(compartirVer) }, 'Compartir para ver'),
      !selec && E.usb && almacen.boveda && almacen.usb?.puedeTodo() && h('button.b.chico', { onclick: intenta(dispositivosMain) }, 'Dispositivos main'),
      !selec && E.usb && usbModo === 'ver' && h('span.nota.solover', 'Solo para ver · se cierra al salir'),
      !selec && E.papelera && h('button.b.peligro', { onclick: () => borrar(its.filter(i => i.borrado)) }, 'Vaciar papelera'), !q && h('button.ic', { 'aria-label': rej ? 'Ver en lista' : 'Ver en cuadrícula', onclick: () => { vista = rej ? 'filas' : 'rejilla'; ponerLS('vista', vista); pintar(); } }, ico(rej ? 'filas' : 'cuadro'))));
    out.push(rej ? h('div.rejilla', ver.map(({ it }) => h('button.carta' + (abierto === it.id ? '.sel' : '') + mc(it.id), { 'data-id': it.id, 'aria-pressed': selec ? String(selec.has(it.id)) : null, onclick: () => toca(it.id) }, h('span.vista', mini(it, ''), it.imp && ico('estrella', 'estre'), selec && h('span.chk', selec.has(it.id) ? '✓' : '')), h('span.pie', h('h3', it.nombre), h('p.datos', it.usb ? 'En la USB · ' : '', fechaBonita(fechaDe(it)))))))
      : h('div', ver.map(r => { const it = r.it, z = zonaTxt(it.zona).slice(0, 2).join(', '); return h('button.fila' + (abierto === it.id ? '.sel' : '') + mc(it.id), { 'data-id': it.id, 'aria-pressed': selec ? String(selec.has(it.id)) : null, onclick: () => toca(it.id) }, h('span.marco-mini', mini(it, '.mini'), selec && h('span.chk', selec.has(it.id) ? '✓' : '')), h('div', h('h3', q && E.modo !== 'frase' ? marcarNombre(it.nombre, q) : it.nombre), h('p.datos', [it.usb && 'En la USB', UNO[it.tipo], z, ...it.etiquetas.slice(0, 3), it.perdido && 'Falta el archivo'].filter(Boolean).join(' · ')), r.frag && h('p.frag', r.enNota && 'En tu descripción: ', r.frag.antes && '…', conMarcas(r.frag.texto, r.frag.marcas), r.frag.despues && '…', r.veces > 1 && h('span.datos', ` (aparece ${r.veces >= 99 ? 'más de 99' : r.veces} veces)`))), h('div.der', it.imp && ico('estrella', 'estre'), h('span', fechaBonita(fechaDe(it))))); })));
    if (res.length > tope) out.push(h('div.piedlg', { style: 'justify-content:center' }, h('button.b', { onclick: () => { tope += 240; pintar(); } }, `Ver más (${res.length - tope})`)));
  }
  R.replaceChildren(...out); if (foco?.startsWith('p-')) document.getElementById(foco)?.focus();
  pintarBarraSel();
}

/* ---------- acciones con varios archivos ---------- */
function pintarBarraSel() {
  $('.barrasel')?.remove(); document.body.classList.toggle('seleccionando', !!selec);
  if (!selec) return;
  const l = [...selec].map(id => M.items.get(id)).filter(Boolean), n = l.length, nada = !n;
  const bar = h('div.barrasel', { role: 'toolbar', 'aria-label': 'Acciones para los seleccionados' }, h('b', n ? plural(n, 'seleccionado', 'seleccionados') : 'Toca los archivos'),
    E.papelera ? [h('button.b', { disabled: nada, onclick: intenta(async () => { await enGrupo(l, { borrado: 0 }); tostada(plural(n, 'archivo recuperado', 'archivos recuperados')); }) }, 'Recuperar'), h('button.b.peligro', { disabled: nada, onclick: () => { selec = null; borrar(l); } }, 'Eliminar')]
      : [h('button.b', { disabled: nada, onclick: () => editarGrupo(l) }, 'Editar datos'), h('button.b.peligro', { disabled: nada, onclick: intenta(async () => { const ids = l.map(i => i.id); await enGrupo(l, { borrado: Date.now() }); tostada(plural(n, 'archivo enviado', 'archivos enviados') + ' a la papelera', 'Deshacer', intenta(() => enGrupo(ids.map(i => M.items.get(i)).filter(Boolean), { borrado: 0 }))); }) }, 'A la papelera')]);
  document.body.append(bar);
}
async function enGrupo(l, cambio) {
  const ahora = Date.now(), nuevos = l.map(it => { const x = { ...it, ...(typeof cambio === 'function' ? cambio(it) : cambio), mod: ahora }; delete x.cambio; delete x.perdido; return x; });
  await almacen.meta(nuevos); nuevos.forEach(x => M.poner(x)); selec = null; cerrarDetalle(); pintar();
}
function editarGrupo(l) {
  const etq = campoEtq([]), zona = campoZona({}), imp = h('select', { id: 'g-imp' }, h('option', { value: '' }, 'Dejar como está'), h('option', { value: 'si' }, 'Marcar como importantes'), h('option', { value: 'no' }, 'Quitar de importantes'));
  const tipo = h('select', { id: 'g-tipo' }, h('option', { value: '' }, 'Dejar como está'), TIPOS.map(([k]) => h('option', { value: k }, UNO[k])));
  const d = dialogo(`Editar ${plural(l.length, 'archivo', 'archivos')}`, h('form.form', { onsubmit: intenta(async e => {
    e.preventDefault(); const et = etq.valor(), z = zona.valor(), cz = Object.keys(z).length;
    await enGrupo(l, it => ({ etiquetas: [...it.etiquetas, ...et.filter(t => !it.etiquetas.some(x => norm(x) === norm(t)))], ...(cz ? { zona: z } : {}), ...(imp.value ? { imp: imp.value === 'si' } : {}), ...(tipo.value ? { tipo: tipo.value } : {}) }));
    d.close(); tostada(plural(l.length, 'archivo actualizado', 'archivos actualizados'));
  }) }, h('p.nota', 'Solo cambia lo que llenes. Las etiquetas se agregan a las que ya tienen.'), etq.el, zona.el, h('div.dos', h('div.campo', h('label', { for: 'g-imp' }, 'Importante'), imp), h('div.campo', h('label', { for: 'g-tipo' }, 'Qué es'), tipo)),
    h('div.piedlg', h('button.b', { type: 'button', onclick: () => d.close() }, 'Cancelar'), h('button.b.fuerte', { type: 'submit' }, 'Aplicar'))));
}

/* ---------- leer el texto de fotos y escaneos (en segundo plano) ---------- */
let leyendo = false;
const porLeer = () => [...M.items.values()].filter(i => !i.borrado && !i.ocr && !i.perdido && !i.usb && (seVe(i) && i.ext !== 'svg' || i.ext === 'pdf' && i.lectura === 'vacio'));
async function colaOCR() {
  if (!almacen.ocr || leyendo || !porLeer().length) return; leyendo = true;
  const est = h('div.ocrestado', { role: 'status' }); document.body.append(est);
  const ocr = await import('./ocr.js'); let n = 0;
  try {
    for (let l; (l = porLeer()).length;) {
      const it = l[0]; est.textContent = l.length === 1 ? 'Leyendo el texto de 1 foto…' : `Leyendo el texto de tus fotos (${l.length} pendientes)…`;
      let texto = '';
      try {
        const b = await almacen.blob(it.id);
        if (it.ext === 'pdf') {
          const t = await abrirPdf(b);
          try { const doc = await t.promise; for (let p = 1; p <= Math.min(doc.numPages, 20); p++) { const pg = await doc.getPage(p), v0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: Math.min(3, 2000 / Math.max(v0.width, v0.height)) }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await pg.render({ canvasContext: g, viewport: vp }).promise; texto += (await ocr.leerLienzo(c)) + '\n'; c.width = c.height = 0; pg.cleanup(); } }
          finally { t.destroy(); }
        } else texto = await ocr.leerFoto(b);
      } catch (e) { console.warn('No se pudo leer la foto', e); }
      texto = texto.trim();
      if (!M.items.has(it.id)) continue;
      const x = await almacen.texto(it.id, texto, texto.length > 1 ? 'si' : it.ext === 'pdf' ? 'vacio' : 'no', { ocr: 1 });
      M.poner(x, texto); n++;
      if (abierto === it.id) detalle(it.id);
      if (n % 5 === 0 && !document.querySelector('dialog[open]')) pintar();
    }
  } catch (e) { console.warn(e); }
  finally { await ocr.terminar(); est.remove(); leyendo = false; if (n && !document.querySelector('dialog[open]')) pintar(); }
}

/* ---------- inicio ---------- */
let cerrada = false;
function caida(t, p) { $('.caida')?.remove(); document.body.append(h('div.caida', { role: 'alert' }, h('h2', t), h('p', p))); }
addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !$('dialog[open]')) { e.preventDefault(); $('#q').focus(); } else if (e.key === 'Escape' && $('.visor')) $('.visor').cerrar(); else if (e.key === 'Escape' && !$('dialog[open]') && selec) { selec = null; pintar(); } else if (e.key === 'Escape' && !$('dialog[open]') && abierto) cerrarDetalle(); });
let dz; const conArch = e => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragover', e => { if (!conArch(e)) return; e.preventDefault(); if ($('dialog[open]')) return; if (!$('.soltar')) document.body.append(h('div.soltar', 'Suelta aquí tus archivos')); clearTimeout(dz); dz = setTimeout(() => $('.soltar')?.remove(), 200); });
addEventListener('drop', e => { if (!conArch(e)) return; e.preventDefault(); $('.soltar')?.remove(); if (!$('dialog[open]')) agregar([...e.dataTransfer.items].filter(i => i.kind === 'file' && !i.webkitGetAsEntry?.()?.isDirectory).map(i => i.getAsFile())); });
// Botón «atrás» del teléfono.
globalThis.baulAtras = () => { if ($('.visor')) { $('.visor').cerrar(); return true; } if (selec) { selec = null; pintar(); return true; } const d = [...document.querySelectorAll('dialog[open]')].pop(); if (d) { if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close(); return true; } if (abierto) { cerrarDetalle(); return true; } if (E.q || E.tipo || E.imp || E.papelera) { limpiarFiltros(true); pintar(); return true; } return false; };
globalThis.baulAviso = t => tostada(t);
globalThis.baulAccion = (t, b, f) => tostada(t, b, intenta(f));

async function releer(l) {
  for (const it of l) try { const b = await almacen.blob(it.id), t = await leerTexto(b, it.ext), n = await almacen.texto(it.id, t.texto, t.lectura); if (it.tipo === 'otro') { const a = await adivinar(new File([b], it.nombre + '.' + it.ext)); if (a.tipo !== 'otro') { n.tipo = a.tipo; await almacen.meta([n]); } } M.poner(n, t.texto); } catch (e) { console.warn(e); }
  pintar();
}
(async () => {
  try {
    const [l, t, z] = await Promise.all([almacen.lista(), almacen.textos(), fetch('zonas.json').then(r => r.json())]);
    prepararZonas(z); for (const i of l.items) M.poner(i, t[i.id] || '');
    armar(); pintar(); if (!almacen.movil) $('#q').focus();
    if (almacen.movil && !globalThis.Android && 'serviceWorker' in navigator && isSecureContext) {
      // Si hay versión nueva, se instala sola y la app se recarga cuando no estás en medio de algo.
      const habia = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('sw.js').then(r => addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => { }); })).catch(() => { });
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!habia) return; const ir = () => { if (document.querySelector('dialog[open]') || $('.visor') || selec) return setTimeout(ir, 3000); ponerLS('actualizada', 1); location.reload(); }; ir(); });
      if (leerLS('actualizada', 0)) { ponerLS('actualizada', 0); tostada('Baúl se actualizó a la versión nueva.'); }
    }
    setTimeout(colaOCR, 1500); setTimeout(revisarEspacio, 2500);
    if (almacen.donde?.falta) tostada(`No encuentro la memoria USB (${almacen.donde.nombre}). Estás viendo lo del teléfono.`, 'Elegir', () => almacen.elegirUSB());
    const c = l.items.filter(i => i.cambio); if (c.length) releer(c);
    almacen.vigilar(mal => { if (cerrada) return; if (mal) caida('Se perdió la conexión con Baúl', 'Puede que el programa se cerrara o que se desconectara la USB. Ábrelo de nuevo desde la carpeta.'); else $('.caida')?.remove(); });
    // Al volver de Word o Excel, se revisa si algún archivo cambió.
    if (!almacen.movil) addEventListener('focus', async () => { if (cerrada) return; try { const n = (await almacen.lista()).items.filter(i => i.cambio); if (n.length) releer(n); } catch { } });
  } catch (e) { console.error(e); caida('No se pudo abrir tu Baúl', e.message); }
})();
