# Pixel Display — Fase 1

Primer paso hacia un sistema de pantallas programables en Minecraft Bedrock
(1.21.130+). Esta fase demuestra únicamente que **un color elegido en una
página web puede propagarse instantáneamente a todos los Pixel Display
colocados en el mundo**, usando exclusivamente mecanismos oficiales de
Bedrock (Script API, Entity Properties con `client_sync`, Molang, Render
Controllers).

No hay texturas de color, no hay vídeo, no hay control por píxel individual
todavía — pero la arquitectura ya está preparada para eso.

---

## 1. Estructura del proyecto

```
pixel-display/
├── BP/                              Behavior Pack
│   ├── manifest.json
│   ├── entities/
│   │   └── pixel_display.entity.json    Entidad servidor: 16 Entity Properties
│   ├── items/
│   │   └── pixel_display_item.json      Ítem que coloca la entidad en el mundo
│   └── scripts/
│       ├── main.js                      Punto de entrada, registra fuentes
│       ├── pixelApplier.js              CORE: único lugar que escribe properties
│       ├── chatColorSource.js           Fuente temporal: comando !pixel
│       └── wsColorSource.js             Fuente preparada: /scriptevent (WS)
│
├── RP/                               Resource Pack
│   ├── manifest.json
│   ├── entity/
│   │   └── pixel_display.entity.json    Client entity: geometría + controllers
│   ├── models/entity/
│   │   └── pixel_display.geo.json       Geometría: 16 bones en rejilla 4×4
│   ├── render_controllers/
│   │   └── pixel_display.rc.json        16 render controllers (uno por píxel)
│   └── textures/                        Texturas neutras (blanco), color real
│                                         viene siempre del render controller
│
├── web/                               Página de control + puente
│   ├── index.html                       Color picker + botón Enviar
│   ├── transport.js                     Capa de transporte desacoplada
│   ├── server.js                        Puente WebSocket ↔ Bedrock (Node.js)
│   └── package.json
│
└── docs/
    └── ARQUITECTURA.md                  Este documento
```

---

## 2. Pipeline de datos (de extremo a extremo)

```
Página Web (color picker)
        │
        ▼
transport.js → intenta WebSocket a web/server.js
        │
        ▼
server.js → reenvía al juego:
            /scriptevent pixeldisplay:set_color RRGGBB
        │        (vía WebSocket nativo de Bedrock, /connect)
        ▼
wsColorSource.js → system.afterEvents.scriptEventReceive
        │
        ▼
pixelApplier.js → applySingleColorToAll(color)
        │           recorre TODAS las entidades pixeldisplay:pixel_display
        │           cargadas y llama a entity.setProperty() 16 veces cada una
        ▼
Entity Properties (pixeldisplay:c0 ... pixeldisplay:c15, client_sync: true)
        │           el motor sincroniza el nuevo valor a todos los clientes
        ▼
Render Controllers (RP) — 16 controllers, uno por bone/píxel
        │           cada uno lee su property con query.property(),
        │           separa R/G/B con floor()/mod() en Molang,
        │           aplica overlay_color solo a su bone
        ▼
Los 16 píxeles de CADA Pixel Display cambian de color, en todo el mundo,
en el mismo tick de sincronización.
```

Existe una segunda vía de entrada, independiente y más simple, pensada para
probar el pipeline **sin montar el servidor puente**:

```
Chat del juego: "!pixel #FF0000"
        │
        ▼
chatColorSource.js → world.beforeEvents.chatSend
        │
        ▼
pixelApplier.js → applySingleColorToAll(color)   (mismo core que arriba)
```

Ambas fuentes convergen en `pixelApplier.js`. Eso es intencional: **la
lógica de aplicación de color vive en un único sitio**, y añadir una fuente
nueva (por ejemplo, HTTP directo cuando Bedrock lo soporte de forma nativa
en el futuro) no debería tocar nada del resto del addon.

---

## 3. Por qué 16 Entity Properties y no 1

El encargo original describe una única propiedad `pixeldisplay:color` que
tiñe toda la entidad. Se cambió a **16 propiedades** (`pixeldisplay:c0` …
`pixeldisplay:c15`, una por bone) por una razón técnica y una de producto:

- **Técnica**: `overlay_color` en un render controller de Bedrock tiñe
  *toda* la entidad de una vez — no existe forma de aplicar un color
  distinto por bone dentro de un único render controller. La única forma
  real de lograr 16 colores independientes es usar **16 render
  controllers**, cada uno restringido a un bone vía `part_visibility` y
  leyendo su propia Entity Property.
- **Producto**: el encargo pide explícitamente que la arquitectura esté
  lista para "controlar cada píxel individualmente" y después "una matriz
  completa". Si la Fase 1 usara una sola propiedad, la Fase 2 obligaría a
  rehacer el Resource Pack entero (geometría, entidad cliente y los 16
  render controllers). Empezar ya con 16 propiedades evita ese trabajo
  repetido: la Fase 1 simplemente escribe **el mismo valor en las 16 a la
  vez** (`applySingleColorToAll`), y la Fase 2 solo necesita escribir 16
  valores distintos (`applyFullFrameToAll`, ya implementada y sin usar
  todavía en `pixelApplier.js`).

Límite del motor a tener en cuenta: Bedrock permite un máximo de 32 Entity
Properties por entidad. 16 deja margen para futuras propiedades de control
(brillo, modo, ID de pantalla, etc.) sin acercarse al límite.

---

## 4. Por qué el panel no es completamente plano (`size [1,1,0]`)

El encargo pedía cubos con `size [1,1,0]`. Se usó `size: [4,4,1]` en su
lugar (1 unidad = 1/16 de bloque de profundidad, prácticamente
imperceptible) porque los cubos con una dimensión en 0 no renderizan de
forma fiable en todas las combinaciones de motor/plataforma de Bedrock
(algunos renderers los descartan o producen parpadeo/z-fighting severo
según el ángulo de cámara). El grosor de 1 unidad es el mínimo que
garantiza un renderizado estable y sigue siendo visualmente un panel
plano.

---

## 5. Cómo probarlo hoy (sin servidor puente)

1. Añadir ambos paquetes (`BP/`, `RP/`) al mundo, con Script API y "Beta
   APIs" habilitados en la configuración experimental del mundo.
2. Activar trampas (`cheats: on`).
3. Obtener el ítem: `/give @s pixeldisplay:pixel_display_item`.
4. Colocarlo contra cualquier bloque sólido (varias veces, en varios
   sitios — no hay límite de cantidad).
5. Abrir `web/index.html` en cualquier navegador (no requiere servidor:
   funciona en modo "solo comando" automáticamente).
6. Elegir un color, pulsar **Enviar**. Como no hay servidor puente
   corriendo, el panel muestra el comando equivalente
   (`!pixel #RRGGBB`) para copiar.
7. Pegar ese comando en el chat del juego. Todos los Pixel Display
   colocados cambian de color de inmediato.

## 6. Cómo probarlo con el puente WebSocket real

1. `cd web && npm install && npm start` — levanta el servidor en
   `ws://localhost:8080`.
2. Dentro del juego (con cheats activados): `/connect ws://localhost:8080`.
3. Abrir `web/index.html`. `transport.js` detecta el servidor
   automáticamente y usa WebSocket en vez del modo manual.
4. Elegir un color, pulsar **Enviar** — el cambio llega al juego sin
   copiar/pegar nada.

---

## 7. Qué NO hace esta fase (a propósito)

- No dibuja imágenes ni vídeo.
- No controla píxeles individualmente todavía (aunque el mecanismo ya
  existe internamente vía `applyFullFrameToAll`).
- No limita ni cuenta cuántos Pixel Display puede haber.
- No genera ni usa ninguna textura de color: todo el color viene de
  Entity Properties + Molang + Render Controllers.

## 8. Siguientes pasos naturales (fuera de esta fase)

- Fase 2: sustituir `applySingleColorToAll` por `applyFullFrameToAll` en
  las fuentes de color, permitiendo pintar los 16 píxeles de forma
  independiente desde la web (16 color pickers, o un mini-editor de
  cuadrícula 4×4).
- Fase 3: IDs de pantalla individuales (Entity Property adicional) para
  que cada Pixel Display muestre contenido distinto, y una matriz de
  pantallas que en conjunto formen una imagen o vídeo de mayor resolución.
