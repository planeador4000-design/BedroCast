/**
 * transport.js
 * ---------------------------------------------------------------------------
 * Capa de transporte de la web de control. Aísla CÓMO se envía el color
 * del juego, para que index.html nunca necesite cambiar cuando el
 * transporte evolucione.
 *
 * Fase 1 (actual):
 *   - Intenta hablar con un servidor puente local (web/server.js) por
 *     WebSocket, si está corriendo.
 *   - Si no hay servidor puente disponible, se limita a devolver el
 *     comando "!pixel #RRGGBB" para que el usuario lo pegue a mano en el
 *     chat del juego (interfaz temporal explícitamente permitida en el
 *     encargo).
 *
 * Fase 2 (futura):
 *   - El servidor puente (web/server.js) reenvía el color al juego real
 *     vía el WebSocket entrante nativo de Bedrock (/connect), usando
 *     /scriptevent pixeldisplay:set_color RRGGBB, capturado por
 *     wsColorSource.js en el addon.
 *   - Solo hay que reemplazar BRIDGE_URL o la lógica de sendColor(); el
 *     resto de la web no cambia.
 * ---------------------------------------------------------------------------
 */

const BRIDGE_URL = "ws://localhost:8080";
const CONNECT_TIMEOUT_MS = 800;

let socket = null;
let socketReady = false;

function tryConnect() {
  return new Promise((resolve) => {
    try {
      const ws = new WebSocket(BRIDGE_URL);
      const timer = setTimeout(() => {
        ws.close();
        resolve(false);
      }, CONNECT_TIMEOUT_MS);

      ws.addEventListener("open", () => {
        clearTimeout(timer);
        socket = ws;
        socketReady = true;
        resolve(true);
      });

      ws.addEventListener("error", () => {
        clearTimeout(timer);
        resolve(false);
      });

      ws.addEventListener("close", () => {
        socketReady = false;
        socket = null;
      });
    } catch (err) {
      resolve(false);
    }
  });
}

const PixelDisplayTransport = {
  /**
   * @param {string} hex - color en formato "#RRGGBB"
   * @returns {Promise<{ ok: boolean, message: string }>}
   */
  async sendColor(hex) {
    const clean = hex.replace("#", "").toUpperCase();

    if (!socketReady) {
      await tryConnect();
    }

    if (socketReady && socket) {
      socket.send(JSON.stringify({ type: "set_color", color: clean }));
      return { ok: true, message: `Enviado al puente: #${clean}` };
    }

    // Sin servidor puente disponible: modo de interfaz temporal.
    // No lanzamos error "fatal": devolvemos igualmente un resultado,
    // porque index.html ya muestra el comando manual en todo momento.
    return {
      ok: false,
      message: `Sin servidor puente activo. Copia el comando de abajo: !pixel #${clean}`,
    };
  },
};
