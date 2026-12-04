// La imagen para compartir (og:image, 1200×630): nombre, oficio y el mismo mapa de la portada, en tema oscuro.
// Se arma como página con estilo.css y las fuentes del sitio, y la fotografía Chromium.
//
//   node herramientas/og.mjs
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { dibujarMapa, numerosDelMonitor } from "./mapa.mjs";
import { servir } from "./servir.mjs";

const SALIDA = fileURLToPath(new URL("../sitio/og.png", import.meta.url));
const m = dibujarMapa(undefined, { id: "og" });
const n = numerosDelMonitor(m);

const html = `<!doctype html>
<html lang="es-UY" data-tema="oscuro">
<head>
<meta charset="utf-8">
<link rel="stylesheet" href="/estilo.css">
<link rel="stylesheet" href="/og-propio.css">
</head>
<body>
<main class="og">
  <div class="og-texto">
    <p class="og-dominio">gauchitodev.xyz</p>
    <h1>Franco Feijó</h1>
    <p class="og-oficio">Operario de maquinaria agrícola en Uruguay</p>
    <p class="og-proyectos">MenchoBot · ClaudIA · Velocidad Libre</p>
  </div>
  <div class="monitor-caja og-monitor">
    <div class="monitor-barra"><span>Fertilizante · dosis variable</span><span class="monitor-dato">${n.pasada}</span></div>
    ${m.svg}
    <div class="monitor-barra">
      <ul class="leyenda"><li><span class="muestra muestra-baja"></span>190</li><li><span class="muestra muestra-media"></span>230</li><li><span class="muestra muestra-alta"></span>270 kg/ha</li></ul>
      <span class="monitor-dato">${n.hectareas}</span>
    </div>
  </div>
</main>
</body>
</html>`;

const css = `
html, body { width: 1200px; height: 630px; overflow: hidden; }
.og { display: grid; grid-template-columns: 1fr 560px; align-items: center; gap: 56px; height: 630px; padding: 0 64px 0 80px; }
.og-dominio { font-family: var(--mono); font-size: 22px; line-height: 28px; color: var(--texto-3); }
.og h1 { margin-top: 20px; font-size: 84px; line-height: 1; letter-spacing: -0.03em; }
.og-oficio { margin-top: 24px; font-size: 32px; line-height: 1.3; color: var(--texto); }
.og-proyectos { margin-top: 40px; font-family: var(--mono); font-size: 18px; line-height: 26px; color: var(--texto-2); }
.og-monitor .monitor-barra { font-size: 13px; }
`;

const { url, cerrar } = await servir(0);
const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM || "/usr/bin/chromium", args: ["--no-sandbox", "--disable-gpu"] });
const pagina = await navegador.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: "reduce", colorScheme: "dark" });
await pagina.route("**/og-plantilla.html", (r) => r.fulfill({ body: html, contentType: "text/html; charset=utf-8" }));
await pagina.route("**/og-propio.css", (r) => r.fulfill({ body: css, contentType: "text/css; charset=utf-8" }));
await pagina.goto(`${url}/og-plantilla.html`, { waitUntil: "networkidle" });
await pagina.evaluate(() => document.fonts.ready);
await pagina.screenshot({ path: SALIDA, type: "png" });
await navegador.close();
await cerrar();
console.log("sitio/og.png listo");
