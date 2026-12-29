// Avisos de PostgreSQL (NOTIFY) para el tiempo real de los documentos: lo que cambie una fila con archivos llega aquí sin
// importar qué pantalla, API, sistema (CNP o Peritus comparten la base) o proceso lo hizo. Se reconecta solo.
// El disparador está en db/migrations/028_documentos_en_vivo.sql de CNP. Este archivo es igual en CNP, PERITUS y GEFI.
const { Client } = require('pg');

function escucharCambios({ connectionString, canal, alCambiar, agruparMs = 200 }) {
  const pendientes = new Map();
  let espera = 2000;

  const recibir = (payload) => {
    // Varias filas iguales en pocos milisegundos se agrupan en un solo aviso.
    if (pendientes.has(payload)) return;
    pendientes.set(payload, setTimeout(() => {
      pendientes.delete(payload);
      try {
        Promise.resolve(alCambiar(JSON.parse(payload))).catch((err) => console.error('[tiempo real]', err.message));
      } catch (err) {
        console.error('[tiempo real] aviso no válido:', err.message);
      }
    }, agruparMs));
  };

  const conectar = async () => {
    const cliente = new Client({ connectionString, keepAlive: true });
    let caido = false;
    const reintentar = (motivo) => {
      if (caido) return;
      caido = true;
      cliente.removeAllListeners();
      cliente.on('error', () => {});
      cliente.end().catch(() => {});
      console.warn(`[tiempo real] base de datos: ${motivo}; reintento en ${espera} ms`);
      setTimeout(conectar, espera);
      espera = Math.min(espera * 2, 30_000);
    };
    cliente.on('error', (err) => reintentar(err.message));
    cliente.on('end', () => reintentar('conexión cerrada'));
    cliente.on('notification', (msg) => { if (msg.channel === canal && msg.payload) recibir(msg.payload); });
    try {
      await cliente.connect();
      await cliente.query(`LISTEN ${canal}`);
      espera = 2000;
      console.log('[tiempo real] escuchando cambios de documentos');
    } catch (err) {
      reintentar(err.message);
    }
  };

  void conectar();
}

module.exports = { escucharCambios };
