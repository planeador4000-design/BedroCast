/**
 * wsColorSource.js
 * ---------------------------------------------------------------------------
 * FUENTE DE COLOR - PUENTE WEBSOCKET (preparado para cuando se conecte
 * la página web real).
 *
 * Cómo funciona en Bedrock (mecanismo OFICIAL, sin mods ni inyecciones):
 *   1. El jugador (o un script de arranque) ejecuta en el juego:
 *        /connect ws://localhost:8080
 *      Este es el comando nativo de Bedrock para abrir un WebSocket
 *      SALIENTE desde el cliente del juego hacia un servidor externo.
 *   2. Un servidor WebSocket ligero (Node.js, ver web/server.js) escucha
 *      en esa dirección. La página web (web/index.html) le envía el color
 *      elegido por HTTP/WS a ese mismo servidor.
 *   3. El servidor reenvía al juego un "commandRequest" (formato nativo
 *      del protocolo de Minecraft Bedrock) que ejecuta:
 *        /scriptevent pixeldisplay:set_color RRGGBB
 *      Este comando dispara system.afterEvents.scriptEventReceive dentro
 *      del addon, capturado por registerScriptEventBridge() más abajo.
 *
 * Se usa "scriptevent" (canal dedicado) en vez del chat para esta vía,
 * porque es el mecanismo pensado para comunicación programática
 * addon<->exterior: no aparece como mensaje de chat visible ni depende
 * de que haya un jugador conectado enviándolo. chatColorSource.js sigue
 * existiendo en paralelo como vía de prueba manual rápida sin servidor
 * puente. Ambas fuentes llaman al mismo core (pixelApplier.js): un único
 * punto de entrada para la lógica, múltiples orígenes posibles.
 *
 * IMPORTANTE: este archivo documenta y deja preparado el mecanismo, pero
 * en la Fase 1 NO se activa automáticamente, porque requiere que el
 * usuario tenga el servidor puente (web/server.js) corriendo y ejecute
 * /connect manualmente. La Fase 1 usa chatColorSource.js como interfaz
 * de prueba sin dependencias externas.
 *
 * Activación futura (Fase 2): descomentar el registro en main.js.
 * ---------------------------------------------------------------------------
 */

import { system, world } from "@minecraft/server";
import { applySingleColorToAll } from "./pixelApplier.js";

/**
 * El puente (web/server.js) reenvía colores usando el mismo prefijo que
 * chatColorSource.js ("!pixel #RRGGBB") a través de /connect, así que en
 * la práctica no hace falta código adicional aquí: chatColorSource.js ya
 * captura esos mensajes sean escritos por un jugador o inyectados por el
 * WebSocket. Esta función se deja como punto de extensión explícito para
 * el día en que se quiera un canal separado del chat (por ejemplo, vía
 * scriptevent).
 */
export function registerScriptEventBridge() {
    system.afterEvents.scriptEventReceive.subscribe(
        (event) => {
            if (event.id !== "pixeldisplay:set_color") return;
            const color = parseInt(event.message, 16);
            if (Number.isNaN(color) || color < 0 || color > 0xFFFFFF) {
                console.warn(`[Pixel Display] Color inválido recibido por scriptevent: ${event.message}`);
                return;
            }
            const count = applySingleColorToAll(color);
            console.warn(`[Pixel Display] scriptevent aplicado a ${count} pantalla(s).`);
        },
        { namespaces: ["pixeldisplay"] }
    );
}
