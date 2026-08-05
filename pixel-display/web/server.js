/**
 * server.js
 * ---------------------------------------------------------------------------
 * Servidor puente entre la web de control y Minecraft Bedrock.
 *
 * Bedrock puede abrir un WebSocket SALIENTE desde dentro del juego con el
 * comando nativo:
 *
 *     /connect ws://localhost:8080
 *
 * Este script levanta ESE servidor. Cuando el juego se conecta, este
 * servidor le envía comandos usando el protocolo de eventos de Minecraft
 * (un "commandRequest"), concretamente:
 *
 *     /scriptevent pixeldisplay:set_color RRGGBB
 *
 * que el addon captura en BP/scripts/wsColorSource.js.
 *
 * La página web (index.html + transport.js) se conecta a este MISMO
 * servidor por un WebSocket normal de navegador y le manda el color
 * elegido; este servidor hace de traductor entre "mensaje de la web" y
 * "protocolo de Minecraft".
 *
 * Requiere Node.js y el paquete "ws" (npm install ws).
 * Ejecutar con:  node server.js
 * ---------------------------------------------------------------------------
 */

const { WebSocketServer } = require("ws");
const { randomUUID } = require("crypto");

const PORT = 8080;
const wss = new WebSocketServer({ port: PORT });

/** @type {Set<import("ws").WebSocket>} conexiones del juego (Minecraft) */
const gameSockets = new Set();
/** @type {Set<import("ws").WebSocket>} conexiones de la web de control */
const webSockets = new Set();

console.log(`[Puente Pixel Display] Escuchando en ws://localhost:${PORT}`);
console.log(`[Puente Pixel Display] En el juego: /connect ws://localhost:${PORT}`);

wss.on("connection", (ws, req) => {
    // Heurística simple: el cliente de Minecraft, al conectar, envía un
    // mensaje de suscripción/handshake propio del protocolo; los
    // navegadores no lo hacen. Clasificamos por el primer mensaje.
    let classified = false;

    ws.on("message", (raw) => {
        const text = raw.toString();

        if (!classified) {
            classified = true;
            if (looksLikeMinecraftHandshake(text)) {
                gameSockets.add(ws);
                console.log("[Puente Pixel Display] Juego conectado.");
                return;
            } else {
                webSockets.add(ws);
                console.log("[Puente Pixel Display] Panel web conectado.");
            }
        }

        // Mensajes desde la web de control: { type: "set_color", color: "RRGGBB" }
        try {
            const data = JSON.parse(text);
            if (data.type === "set_color" && /^[0-9a-fA-F]{6}$/.test(data.color)) {
                broadcastColorToGame(data.color);
            }
        } catch (err) {
            // Mensaje no-JSON (probablemente protocolo interno de Minecraft):
            // se ignora, no es un color entrante.
        }
    });

    ws.on("close", () => {
        gameSockets.delete(ws);
        webSockets.delete(ws);
    });
});

/**
 * Envía el comando /scriptevent a todas las instancias de Minecraft
 * conectadas para que apliquen el nuevo color.
 * @param {string} colorHex - "RRGGBB" sin '#'
 */
function broadcastColorToGame(colorHex) {
    const commandRequest = {
        header: {
            version: 1,
            requestId: randomUUID(),
            messagePurpose: "commandRequest",
            messageType: "commandRequest",
        },
        body: {
            commandLine: `scriptevent pixeldisplay:set_color ${colorHex}`,
            version: 1,
        },
    };
    const payload = JSON.stringify(commandRequest);

    for (const gameWs of gameSockets) {
        gameWs.send(payload);
    }
    console.log(`[Puente Pixel Display] Color #${colorHex} reenviado a ${gameSockets.size} sesión(es) de juego.`);
}

/**
 * Heurística de clasificación: los mensajes iniciales del cliente de
 * Minecraft son JSON con "header.messagePurpose". Si el primer mensaje
 * no cumple eso, asumimos que es la web (que envía {"type": "set_color", ...}).
 */
function looksLikeMinecraftHandshake(text) {
    try {
        const parsed = JSON.parse(text);
        return Boolean(parsed?.header?.messagePurpose);
    } catch {
        return false;
    }
}
