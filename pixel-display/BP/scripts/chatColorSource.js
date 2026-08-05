/**
 * chatColorSource.js
 * ---------------------------------------------------------------------------
 * FUENTE DE COLOR - INTERFAZ TEMPORAL (Fase 1)
 *
 * Esta es la pieza que se SUSTITUIRÁ cuando se conecte la web real por
 * WebSocket. Su única responsabilidad es: escuchar algún tipo de entrada
 * y, cuando llegue un color nuevo, llamar a applySingleColorToAll().
 *
 * Por qué un comando de chat y no la web directamente en esta fase:
 *   El Script API de Bedrock (@minecraft/server) NO permite abrir un
 *   servidor HTTP/WebSocket entrante dentro del propio addon: el mundo
 *   del jugador no puede escuchar conexiones de una página web sin
 *   pasar por un puente externo. Ese puente (servidor Node.js + el
 *   protocolo nativo /wsserver de Bedrock) es exactamente lo que se
 *   añade en wsColorSource.js (ver docs/ARQUITECTURA.md, Fase 2).
 *
 * Mientras tanto, este comando permite validar TODO el pipeline real:
 *   comando -> Script API -> Entity Property -> Render Controller
 * que es idéntico al que usará la versión WebSocket; solo cambia el
 * origen del número de color.
 *
 * Uso en el juego (con cheats activados):
 *   !pixel #FF0000
 *   !pixel FF0000
 *   !pixel 16711680
 * ---------------------------------------------------------------------------
 */

import { world, system } from "@minecraft/server";
import { applySingleColorToAll } from "./pixelApplier.js";

const COMMAND_PREFIX = "!pixel";

world.beforeEvents.chatSend.subscribe((eventData) => {
    const message = eventData.message.trim();
    if (!message.toLowerCase().startsWith(COMMAND_PREFIX)) return;

    // Cancelamos el mensaje para que no aparezca como chat normal.
    eventData.cancel = true;

    const arg = message.slice(COMMAND_PREFIX.length).trim();
    const color = parseColorArgument(arg);
    const player = eventData.sender;

    if (color === null) {
        player.sendMessage(
            `§c[Pixel Display] Formato inválido. Usa: ${COMMAND_PREFIX} #RRGGBB`
        );
        return;
    }

    // system.run difiere la ejecución al siguiente tick, requerido porque
    // beforeEvents.chatSend es de solo lectura de mundo (no permite
    // modificar entidades directamente dentro del propio evento).
    system.run(() => {
        const count = applySingleColorToAll(color);
        player.sendMessage(
            `§a[Pixel Display] Color aplicado a ${count} pantalla(s): #${color
                .toString(16)
                .padStart(6, "0")
                .toUpperCase()}`
        );
    });
});

/**
 * Acepta "#RRGGBB", "RRGGBB" o un entero decimal 0-16777215.
 * @param {string} raw
 * @returns {number|null}
 */
function parseColorArgument(raw) {
    if (!raw) return null;
    const hexMatch = raw.match(/^#?([0-9a-fA-F]{6})$/);
    if (hexMatch) {
        return parseInt(hexMatch[1], 16);
    }
    if (/^\d+$/.test(raw)) {
        const n = parseInt(raw, 10);
        if (n >= 0 && n <= 0xFFFFFF) return n;
    }
    return null;
}
