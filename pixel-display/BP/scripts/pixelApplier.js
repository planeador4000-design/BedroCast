/**
 * pixelApplier.js
 * ---------------------------------------------------------------------------
 * Capa de aplicación de color. Es la ÚNICA parte del addon que toca las
 * Entity Properties de las entidades Pixel Display.
 *
 * Diseño pensado para escalar:
 *   Fase 1 (actual): un solo color para las 16 propiedades (c0..c15) de
 *                     TODAS las entidades a la vez.
 *   Fase 2 (futura):  un array de 16 colores por entidad (control por pixel).
 *   Fase 3 (futura):  una matriz de colores por posición/id de pantalla
 *                     (varias pantallas, contenido distinto en cada una).
 *
 * Por eso applyColorToAll() ya recibe un ARRAY de 16 colores, no un único
 * entero. En la Fase 1 simplemente se rellena el array 16 veces con el
 * mismo valor antes de llamar a la función.
 * ---------------------------------------------------------------------------
 */

import { world } from "@minecraft/server";

export const PIXEL_COUNT = 16;
export const PIXEL_ENTITY_TYPE = "pixeldisplay:pixel_display";
export const PIXEL_PROPERTY_PREFIX = "pixeldisplay:c";

/**
 * Recorre todas las dimensiones cargadas y devuelve todas las entidades
 * Pixel Display actualmente en memoria (chunks cargados).
 * Nota: entidades en chunks no cargados no son accesibles hasta que el
 * chunk se cargue; @minecraft/server no puede modificar entidades
 * descargadas. Esto es una limitación del motor, no del addon.
 */
export function getAllPixelDisplays() {
    const displays = [];
    for (const dimensionId of ["overworld", "nether", "the_end"]) {
        const dimension = world.getDimension(dimensionId);
        const entities = dimension.getEntities({ type: PIXEL_ENTITY_TYPE });
        displays.push(...entities);
    }
    return displays;
}

/**
 * Aplica un array de 16 colores (0xRRGGBB) a una única entidad Pixel Display.
 * @param {import("@minecraft/server").Entity} entity
 * @param {number[]} colors - array de 16 enteros 0x000000-0xFFFFFF
 */
export function applyColorsToEntity(entity, colors) {
    if (!entity.isValid) return;
    for (let i = 0; i < PIXEL_COUNT; i++) {
        const value = colors[i] ?? colors[0] ?? 0xFFFFFF;
        entity.setProperty(`${PIXEL_PROPERTY_PREFIX}${i}`, clampColor(value));
    }
}

/**
 * Fase 1: aplica el MISMO color a las 16 propiedades de TODAS las
 * entidades Pixel Display cargadas en el mundo. No crea ni elimina
 * entidades, solo cambia sus propiedades (client_sync se encarga de
 * propagar el cambio al render controller de cada cliente).
 * @param {number} singleColor - entero 0xRRGGBB
 * @returns {number} cantidad de entidades actualizadas
 */
export function applySingleColorToAll(singleColor) {
    const color = clampColor(singleColor);
    const colors = new Array(PIXEL_COUNT).fill(color);
    const displays = getAllPixelDisplays();
    for (const entity of displays) {
        applyColorsToEntity(entity, colors);
    }
    return displays.length;
}

/**
 * Fase 2 (preparado, no usado todavía): aplica un array de 16 colores
 * distintos a TODAS las entidades Pixel Display cargadas.
 * @param {number[]} colors - array de 16 enteros 0xRRGGBB
 * @returns {number} cantidad de entidades actualizadas
 */
export function applyFullFrameToAll(colors) {
    const displays = getAllPixelDisplays();
    for (const entity of displays) {
        applyColorsToEntity(entity, colors);
    }
    return displays.length;
}

function clampColor(value) {
    const n = Math.floor(Number(value));
    if (Number.isNaN(n)) return 0xFFFFFF;
    return Math.min(0xFFFFFF, Math.max(0x000000, n));
}
