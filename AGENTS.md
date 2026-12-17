# AGENTS.md

Guía para agentes de código (Claude Code, Codex, Cursor…) que trabajen en este repositorio. Para personas: `README.md`.

## Qué es

Extensión de Chrome **Manifest V3**, JavaScript plano (sin bundler, sin TypeScript, sin framework). Añade botones «Republicar» / «Republicar varios» (con diálogo de selección y precio nuevo, `src/republishDialog.js`) al armario de Vinted (`/member/<id>`) y republica los anuncios del usuario: copia local → crear anuncio nuevo → verificar → borrar original. No es oficial y Vinted lo desaconseja en sus condiciones: **la protección de la cuenta es un requisito, no un extra** (`docs/ANTI_BAN.md`).

## Comandos

```bash
npm ci                 # única dependencia: fake-indexeddb (solo tests)
npm test               # scripts/release-check.js + node --test tests/*.test.cjs
npm run build          # npm test + scripts/build-release.sh → dist/marketplace-helper-<versión>.zip
node --test tests/anti-ban.test.cjs   # un solo archivo
```

- Los tests no usan red ni cuentas reales. **Nunca** escribas un test o script que llame a Vinted.
- Si un test se queda colgado, casi siempre es un `acquire` que devuelve `waitMs` con el reloj falso parado: avanza el reloj (`e.advance(...)`) más allá del intervalo máximo (`ITEM_GAP`).
- `scripts/release-check.js` contiene reglas de producto (no solo de sintaxis). Si cambias algo que comprueba, actualiza la regla con el mismo cuidado; no la borres para que pase.

## Arquitectura

| Contexto | Archivos | Notas |
|---|---|---|
| Service worker | `background.js` → `importScripts` de `src/jobStore.js`, `src/coordinator.js`, `src/reporting*.js` | Captura cabeceras de Vinted (`webRequest`), enruta mensajes, aplica todos los límites. |
| Content script MAIN world | `src/bridge.js` | Único script en MAIN. Transporta `fetch` desde la página (protocolo `marketplace-helper:page-fetch:v1`). |
| Content script aislado | `src/config.js` … `src/content.js` (orden en `manifest.json`) | Todo cuelga de `window.__MarketplaceHelper` (`NS`). El orden importa. |
| Páginas de la extensión | `popup.html`, `options.html`, `pending.html`, `welcome.html`, `logs.html`, `transfert.html` + `ui.js`, `logs-ui.js`, `transfer-ui.js` | `ui.js` decide qué pintar con `document.body.dataset.page`. |

Flujo de una republicación (`src/republishEngine.js` → `NS.republish`):

1. `item-check` (enfriamiento por artículo) → `acquire` (lease único por sitio; puede devolver `waitMs`).
2. Copia local completa (`backup`) en IndexedDB, con fotos.
3. Subir fotos → `create-requested` → crear → `created`.
4. Verificar la copia contra lo esperado → `delete-requested` → borrar original → `deleted` → `finish`.
5. Si la verificación falla antes de borrar el original: `rollback-requested` → borrar **solo** la copia.
6. Si Vinted deja la copia «en revisión» (no activa o aún no legible): `review-hold` → etapa `awaiting-review`. No se borra **ni el original ni la copia**; la cola sigue y la copia se recomprueba cada 15 min (`reviewRecheck` en `content.js`). Publicada → se borra el original; desaparecida/cerrada → `review-rejected` (el original sigue); original vendido/editado mientras tanto → se retira la copia; más de 72 h → `review-timeout` para el usuario. La creación cuenta para límites y enfriamiento desde el `review-hold` (`finish` no la cuenta dos veces).

El progreso de «Republicar varios» se guarda en el coordinador (`batch-start`, `batch-status`, `batch-dismiss`) y lo pinta `src/batchPanel.js` sobre el listado del armario, así sobrevive a recargas.

Cada etapa se persiste antes de la acción de red. Nunca repitas a ciegas una escritura cuya respuesta se perdió: se reconcilia leyendo (`reconcileCreated`, lecturas de `original`).

## Reglas que no se pueden romper

1. **No borrar el original sin copia local completa y copia nueva verificada.** Cualquier cambio en `republishEngine.js` debe mantener ese orden y los tests de `tests/recovery.test.cjs`.
2. **El coordinador es la única autoridad sobre ritmo y límites.** No añadas esperas, reintentos ni bucles en content scripts que se salten `acquire`/`request`/`refusal`.
3. **No relajar la protección anti-baneo** (`src/coordinator.js`: `DEFAULTS`, `CAPS`, `item-check`, `quietWaitMs`, `RESTRICTED_PAUSE_MS`, `ANTI_BOT_PAUSE_MS`, `itemSpread`) sin que el usuario lo pida explícitamente. Si lo pide, actualiza `docs/ANTI_BAN.md`, la tabla del `README.md` y `tests/anti-ban.test.cjs`.
4. **No evadir detección**: nada de alterar fotos para engañar al fingerprinting, falsificar user agent, rotar cuentas ni automatizar sin clic del usuario.
5. **Sin código remoto**: prohibido `eval`, `new Function`, scripts externos. Requisito del Chrome Web Store.
6. **Sin nuevos permisos** en `manifest.json` sin justificarlos en `docs/STORE_LISTING.md` y `privacy.html`.
7. **Privacidad**: nada sale del navegador salvo hacia dominios de Vinted. El envío remoto de informes está desactivado (`src/reportingConfig.js` vacío). No lo actives sin un servidor propio del usuario, permiso opcional en el manifest y cambios en la política de privacidad.
8. **Mensajes de `trusted`**: acciones como `settings`, `reset-cooldown`, `import` solo se aceptan desde páginas de la extensión. Mantén esas comprobaciones.

## Textos e idiomas

- Páginas de la extensión: `_locales/{en,fr,it,es}/messages.json` (claves `ui*`, cargadas por `src/locale.js`). Cualquier clave nueva va en los **cuatro** archivos.
- Content script: `src/i18n.js` (`UI_EN`, `UI_FR`, `UI_IT`, `UI_ES` y botones en 23 idiomas). Inglés es el respaldo.
- Idiomas seleccionables: `src/locale.js`, `src/coordinator.js` (`settings`) y los `<select data-language>` de los HTML.
- La descripción del manifest (`extensionDescription`) tiene un máximo de 132 caracteres.

## Versionado y publicación

- La versión vive en `manifest.json` y `package.json` (y `package-lock.json`). Súbela en los tres antes de cada build para la Store.
- Nombre público: **Marketplace Helper** (`PUBLIC_NAME` en `scripts/release-check.js`).
- Ficha, permisos e imágenes: `docs/STORE_LISTING.md`. Prueba local y capturas: `docs/TESTING.md`.
- Imágenes: fuentes SVG/HTML en `store/src/`, se renderizan con `scripts/render-images.cjs` (Playwright, no es dependencia del proyecto). `store/compose.html` monta las capturas de la ficha. Nada de `store/` va en el ZIP.
- Paleta: terracota `#D9734E` (acento de UI `#b4532f`), crema `#FFF6EC`, tinta `#1F2A44`, salvia `#8FB59A`. No uses el verde azulado de Vinted (`#007782`, `#09b1ba`): la extensión no debe parecer oficial.

## Estilo de código

- IIFE por archivo, `'use strict'` donde ya existe, sin dependencias en tiempo de ejecución.
- Hay comentarios en francés; los nuevos pueden ir en inglés o español, breves y explicando el *porqué*.
- Mantén el formato compacto existente; no reformatees archivos enteros.
- Identificadores internos con prefijo `marketplace-helper` (clases CSS, base de datos IndexedDB `marketplace-helper-backups`, formato de copia `marketplace-helper-backup`): cambiarlos invalida las copias exportadas por versiones anteriores, así que no los cambies sin una migración.
