// Fotos: miniaturas pequeñas y versión reducida para leer su texto.
async function decodificar(blob) {
  try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
  catch {
    // Respaldo para formatos que solo entiende <img> (por ejemplo HEIC en iPhone).
    const u = URL.createObjectURL(blob);
    try { const i = new Image(); i.src = u; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
  }
}
function lienzo(fuente, max) {
  const w = fuente.width || fuente.naturalWidth, h = fuente.height || fuente.naturalHeight, r = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * r)); c.height = Math.max(1, Math.round(h * r));
  c.getContext('2d').drawImage(fuente, 0, 0, c.width, c.height); fuente.close?.();
  return c;
}
const aJpg = (c, q) => new Promise((ok, mal) => c.toBlob(b => b ? ok(b) : mal(new Error('sin miniatura')), 'image/jpeg', q));
export async function miniDeImagen(blob, lado = 360) { return aJpg(lienzo(await decodificar(blob), lado), 0.8); }
export async function lienzoDeImagen(blob, max = 2200) { return lienzo(await decodificar(blob), max); }
export async function miniDeLienzo(c, lado = 360) { return aJpg(lienzo(c, lado), 0.8); }
