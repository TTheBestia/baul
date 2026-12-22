// Obrero: calcula Argon2id (lento a propósito) sin trabar la pantalla.
importScripts('argon2.umd.min.js');
onmessage = async e => {
  const { id, clave, sal } = e.data;
  try {
    const h = await hashwasm.argon2id({ password: clave, salt: sal, parallelism: 1, iterations: 3, memorySize: 32768, hashLength: 32, outputType: 'binary' });
    postMessage({ id, h }, [h.buffer]);
  } catch (err) { postMessage({ id, error: String(err) }); }
};
