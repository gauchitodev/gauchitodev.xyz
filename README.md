# gauchitodev.xyz

> Publicado en GitHub Pages (.github/workflows/pages.yml publica la carpeta `sitio` en cada push a main). Como Pages no lee `_headers`, la CSP va también en un `<meta>` de cada página.

Página personal de Franco Feijó. Sitio estático puro: HTML, CSS y un poco de JS para el tema claro y oscuro. Sin frameworks, sin paso de armado, sin formularios ni backend, sin cookies ni analítica.

## Qué hay

| Carpeta | Qué es |
|---|---|
| `sitio/` | Lo que se publica. Cloudflare Pages sirve esta carpeta tal cual. |
| `herramientas/` | Scripts para regenerar el mapa, las imágenes y los íconos, y para revisar el sitio con capturas. No se publican. |
| `capturas/` | Capturas de la última revisión, en celular y escritorio, claro y oscuro. |

En `sitio/`: `index.html`, `404.html`, `estilo.css`, `tema.js`, `_headers` (CSP y cabeceras de seguridad), `robots.txt`, `sitemap.xml`, los íconos, `og.png` (la imagen para compartir), `fuentes/` (IBM Plex, licencia OFL) e `img/` (la tapa de El Eco).

## Verlo en la compu

```sh
cd herramientas && npm install && cd ..   # una sola vez: playwright-core y axe-core
node herramientas/servir.mjs              # http://127.0.0.1:8090
```

`servir.mjs` aplica `sitio/_headers` igual que Cloudflare Pages, así la CSP se prueba como en producción.

Para revisar sin mirar a mano (errores, violaciones de la CSP, desbordes, accesibilidad):

```sh
node herramientas/capturas.mjs --axe
```

Usa el Chromium del sistema (`/usr/bin/chromium`, o `CHROMIUM=/ruta`) y deja las capturas en `capturas/`.

## Publicarlo en Cloudflare Pages

1. Subir este repo a GitHub como **privado** (todavía no está subido a ningún lado).
2. En Cloudflare: Workers & Pages → Create → Pages → Connect to Git → elegir el repo.
3. Configuración del armado: preset **None**, comando de armado **vacío**, carpeta de salida **`sitio`**, rama de producción **`main`**.
4. Para usar `gauchitodev.xyz` (sin www), el dominio tiene que estar en Cloudflare: agregarlo como sitio, y en Porkbun cambiar los nameservers por los dos que da Cloudflare. **Antes de cambiarlos**, fijarse que Cloudflare haya importado el registro SRV `_minecraft._tcp` del server de Minecraft; si no, cargarlo a mano. Después, en el proyecto de Pages: Custom domains → `gauchitodev.xyz`.
5. En la zona de Cloudflare dejar **apagados** Rocket Loader, Email Address Obfuscation y la inyección automática de Web Analytics: meten scripts que la CSP bloquea. Si algún día se quiere Web Analytics, sumar `https://static.cloudflareinsights.com` a `script-src` y `https://cloudflareinsights.com` a `connect-src` en `_headers`.
6. Probar: las cabeceras en securityheaders.com y la imagen para compartir mandando el link por WhatsApp.

## Regenerar las piezas

| Pieza | Comando | Necesita |
|---|---|---|
| Mapa de la portada y números del monitor | `node herramientas/mapa.mjs` | Node |
| Tapa de El Eco (imagen de ClaudIA) | `CLAUDIA=~/ClaudIA node herramientas/tapa-eco.mjs` | un clon de ClaudIA con `npm ci`, ffmpeg con libwebp y libaom |
| favicon.ico y apple-touch-icon.png | `node herramientas/iconos.mjs` | rsvg-convert (librsvg) |
| og.png | `node herramientas/og.mjs` | Chromium |

La tapa de El Eco la dibuja el propio código de ClaudIA (`lib/tapa.js` de `origin/main`), con un pueblo y vecinos inventados; el script lo saca a una carpeta temporal y no toca el clon de trabajo.

## Cosas a tener en cuenta

- **Nada en línea.** La CSP no deja estilos ni scripts en el HTML (`style=""`, `<script>` con código, `onclick`). Los colores del mapa van por clases de `estilo.css`. El JSON-LD sí puede ir en línea porque no se ejecuta.
- **Caché.** Las fuentes se guardan un año: si se cambia una, cambiarle el nombre al archivo. Las imágenes, 30 días. HTML, CSS y JS se revalidan en cada visita.
- **Capturas al día.** Si cambia algo que muestra una lámina (el mensaje de carga del Mencho, un comando de ClaudIA), actualizar la lámina en `index.html`.

## Dirección de diseño

Se siguió la skill unslop (de Damir Sokolovsky, CC BY 4.0).

- **Producto:** quién es Franco y qué se armó, para quien llega desde GitHub, menchobot.com o un contacto del campo.
- **Carácter:** concreto, de oficio, curtido.
- **Mundo:** la cabina en plena zafra: el monitor con el mapa de aplicación, las pasadas, el horómetro. De día, papel de libreta y rastrojo; de noche, la cabina con el monitor prendido.
- **Momentos:** el mapa de aplicación de la portada (lote con zonas de dosis, cabeceras, pasadas hechas y la que va en curso), y una lámina por proyecto con su material real: el chat del Mencho, la tapa de El Eco, la notificación de Velocidad Libre, fastfetch en el teléfono, el chat del server.
- **Firma:** la pasada a medio hacer en ámbar, el color de la baliza: en el mapa, en la marca y en el favicon. El ámbar aparece solo donde algo está en marcha.

Tipografía: IBM Plex Sans para todo y Plex Mono para cifras y datos. Plex se diseñó alrededor de la relación entre las personas y las máquinas.
