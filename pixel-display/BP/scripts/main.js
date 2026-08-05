/**
 * main.js
 * ---------------------------------------------------------------------------
 * Punto de entrada del addon Pixel Display (Fase 1).
 *
 * Pipeline completo:
 *
 *   Página Web (color picker)
 *        │  (Fase 1: copiar/pegar comando manualmente, o WS bridge)
 *        ▼
 *   /connect ws://...  +  /scriptevent pixeldisplay:set_color RRGGBB
 *        │
 *        ▼
 *   wsColorSource.js  (scriptEventReceive)      chatColorSource.js (!pixel)
 *        │                                              │
 *        └───────────────────┬──────────────────────────┘
 *                             ▼
 *                    pixelApplier.js
 *                 (applySingleColorToAll)
 *                             │
 *                             ▼
 *              entity.setProperty("pixeldisplay:cN", color)
 *                     × 16 propiedades × N entidades
 *                             │
 *                             ▼ (client_sync)
 *                  Render Controller (RP)
 *                  16 controllers → overlay_color
 *                             │
 *                             ▼
 *              Los 16 bones (píxeles) cambian de color
 *              en TODOS los Pixel Display del mundo, a la vez.
 *
 * Solo se registran aquí las fuentes de color. La lógica de aplicación
 * vive exclusivamente en pixelApplier.js.
 * ---------------------------------------------------------------------------
 */

import "./chatColorSource.js";
import { registerScriptEventBridge } from "./wsColorSource.js";

registerScriptEventBridge();

console.warn("[Pixel Display] Addon cargado. Fuentes de color activas: chat (!pixel), scriptevent (pixeldisplay:set_color).");
