# Probar la extensión en local y hacer las capturas

Guía para cargar Marketplace Helper en tu Chrome sin publicarla, comprobar que funciona y preparar las capturas de la ficha del Chrome Web Store.

## 1. Cargar la extensión en Chrome

Necesitas Chrome 148 o superior (menú ⋮ → Ayuda → Información de Google Chrome).

1. Descarga el código:
   - con Git: `git clone https://github.com/lucsortiz/marketplace-helper.git`
   - o desde GitHub: botón **Code → Download ZIP** y descomprímelo.
2. Abre `chrome://extensions` en una pestaña.
3. Activa **Modo desarrollador** (interruptor arriba a la derecha).
4. Pulsa **Cargar descomprimida** y elige **la carpeta raíz** del repositorio (la que contiene `manifest.json`).
5. Se abre la página de bienvenida. Fija el icono: pieza de puzle junto a la barra de direcciones → chincheta junto a Marketplace Helper.

Tras cambiar el código, pulsa el botón de recarga ↻ de la extensión en `chrome://extensions` y recarga las pestañas de Vinted.

Para probar exactamente lo que subirás a la Store: `npm ci && npm run build`, descomprime `dist/marketplace-helper-<versión>.zip` en una carpeta y carga esa carpeta.

## 2. Comprobar que funciona

### Sin tocar ningún anuncio (sin riesgo)

- [ ] El popup se abre desde el icono y muestra volumen 0 / 0.
- [ ] **Ajustes**: aparecen los valores por defecto (6 min, 8/h, 40/día, 72 h, horas de descanso 1–8) y se guardan al cambiarlos.
- [ ] El selector de idioma cambia a español, inglés, francés e italiano.
- [ ] En tu armario de Vinted (`https://www.vinted.es/member/<tu-id>`), con la sesión iniciada, aparecen los botones **Republicar** en cada anuncio y **Republicar varios** en la cabecera.
- [ ] En `chrome://extensions` → Marketplace Helper → **Errores** no aparece nada en rojo.

### Republicar de verdad (riesgo bajo, pero real)

Vinted prohíbe republicar en bloque y limita tener varias cuentas, así que la opción más prudente es probar con **uno o dos artículos de tu propia cuenta**, con los ajustes por defecto, y no repetir en varios días. Lee `docs/ANTI_BAN.md` antes.

- [ ] Pulsa **Republicar** en un artículo: se abre un diálogo con su miniatura y precio. Prueba **−10 %** (el precio nuevo baja y el actual aparece tachado) y **↺** (vuelve al actual). Pulsa **Cancelar**: no debe pasar nada.
- [ ] **Republicar varios**: tras escanear el armario sale la lista con casillas, miniaturas y precios; desmarca algunos, aplica **−5 %** a los seleccionados y comprueba que el botón dice «Republicar N». Cancela sin republicar.
- [ ] Tras lanzar **Republicar varios**, aparece el panel de progreso encima de «N artículos»; al recargar la página sigue ahí con los mismos números.
- [ ] Si Vinted deja un anuncio «En revisión», el lote sigue con el siguiente, el botón del original muestra «⏳ En revisión» y el original no se borra hasta que Vinted publica el nuevo.
- [ ] Pulsa **Republicar** en un artículo que lleve tiempo sin vistas. Las fases (copia local → fotos → creando → verificando → eliminando el original) se muestran en el botón.
- [ ] El anuncio nuevo aparece en el armario con las mismas fotos, título y descripción, y con el precio elegido en el diálogo; el original desaparece.
- [ ] Con la pestaña en primer plano, unos segundos después del ✅ aparece «Actualizando tu armario…» y la página se recarga mostrando el anuncio nuevo.
- [ ] Con la pestaña en segundo plano, al volver aparece arriba la barra «N anuncio(s) republicado(s)…» con **Actualizar**; al pulsarlo se recarga el armario.
- [ ] El popup muestra 1 en «última hora».
- [ ] Pulsa **Republicar** en el anuncio recién creado: debe negarse con el mensaje de que se republicó hace poco (enfriamiento de 72 h).
- [ ] Si algo falla, el artículo aparece en **Anuncios con error** con sus fotos y datos guardados.

Si Vinted muestra «Estamos verificando tu actividad» o desactiva el botón de publicar, deja la extensión al menos 48 h.

## 3. Hacer las capturas

La Store pide de 1 a 5 capturas de **1280×800**. Capturas sugeridas:

| # | Qué mostrar | Titular en `store/compose.html` |
|---|---|---|
| 1 | Tu armario de Vinted con los botones Republicar | Republica con un clic, desde tu armario |
| 2 | La página de Ajustes (protección de la cuenta) | Un ritmo prudente |
| 3 | Anuncios por republicar / Anuncios con error | Nada se borra sin una copia verificada |
| 4 | El popup con volumen y cola | Sabes qué se republica y cuándo |

### Capturar a tamaño exacto con DevTools

1. Abre la página que quieras capturar.
   - Para el popup: copia el **ID** de la extensión de `chrome://extensions` y abre `chrome-extension://<ID>/popup.html` en una pestaña.
   - Para Ajustes: `chrome-extension://<ID>/options.html`; pendientes: `chrome-extension://<ID>/pending.html`.
2. Pulsa `F12` (o `Cmd+Opt+I` en Mac) para abrir DevTools.
3. Activa la barra de dispositivos (`Ctrl+Shift+M` / `Cmd+Shift+M`), elige **Dimensiones: Responsive** y escribe el tamaño. Si vas a usar `compose.html`, usa **1280 × 900** (el marco es algo más alto que ancho/1,4); si vas a subir la captura tal cual, usa **1280 × 800**.
4. Menú ⋮ de la barra de dispositivos → **Capturar captura de pantalla**. Se descarga un PNG.

### Proteger tus datos

Antes de capturar el armario, oculta tu nombre de usuario, foto, ubicación y valoraciones:

- En DevTools, pestaña **Elements**, haz doble clic en el texto (por ejemplo tu usuario) y cámbialo por «Mi armario»; o
- haz clic derecho sobre tu foto → Inspeccionar → añade `filter: blur(8px)` en el panel Styles.

Los cambios solo se ven en tu pantalla y desaparecen al recargar.

### Montar la imagen final

1. Abre `store/compose.html` en Chrome (doble clic en el archivo, o `https://lucsortiz.github.io/marketplace-helper/store/compose.html`).
2. Elige la captura, el titular (en español o inglés) y el encuadre.
3. **Descargar PNG** → imagen de 1280×800 lista para subir.

Todo ocurre en tu navegador; la captura no se sube a ningún sitio.

## 4. Imágenes de la ficha ya generadas

| Archivo | Uso en el panel |
|---|---|
| `icons/icon128.png` | Icono de la Store (ya va dentro del ZIP) |
| `store/promo-small.png` | Mosaico promocional pequeño (440×280) |
| `store/marquee.png` | Mosaico de marquesina (1400×560, opcional) |

Para cambiarlas, edita `store/src/*` y ejecuta `npx -y -p playwright node scripts/render-images.cjs`.
