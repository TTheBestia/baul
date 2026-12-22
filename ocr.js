// Lee el texto de fotos y escaneos, sin internet (Tesseract, idioma español).
import { lienzoDeImagen } from './imagen.js';
let trabajador;
const simd = () => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { return false; } };
function obtener() {
  return trabajador ??= (async () => {
    const T = (await import('./tesseract.esm.min.js')).default, base = new URL('./', import.meta.url).href;
    return T.createWorker('spa', 1, { workerPath: base + 'worker.min.js', corePath: base + (simd() ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js'), langPath: base, cacheMethod: 'none', gzip: true, logger: () => { } });
  })().catch(e => { trabajador = null; throw e; });
}
const limpio = t => t.replace(/[^\S\n]+/g, ' ').split('\n').map(l => l.trim()).filter(l => /[\p{L}\p{N}]{2}/u.test(l)).join('\n');
export async function leerLienzo(c) { const w = await obtener(); return limpio((await w.recognize(c)).data.text || ''); }
export async function leerFoto(blob) { return leerLienzo(await lienzoDeImagen(blob)); }
export async function terminar() { if (trabajador) { const w = await trabajador.catch(() => null); trabajador = null; await w?.terminate(); } }
