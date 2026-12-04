// La imagen para compartir (og:image, 1200×630): nombre, oficio y los proyectos, en tema oscuro.
// Se arma como página con estilo.css y las fuentes del sitio, y la fotografía Chromium.
//
//   node herramientas/og.mjs
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { servir } from "./servir.mjs";

const SALIDA = fileURLToPath(new URL("../sitio/og.png", import.meta.url));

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
    <p class="og-proyectos">MenchoBot · ClaudIA · Velocidad Libre · Arch-Magic</p>
  </div>
</main>
</body>
</html>`;

const css = `
html, body { width: 1200px; height: 630px; overflow: hidden; }
.og { display: grid; align-content: center; height: 630px; padding: 0 96px; }
.og-dominio { font-family: var(--mono); font-size: 22px; line-height: 28px; color: var(--texto-3); }
.og h1 { margin-top: 20px; font-size: 104px; line-height: 1; letter-spacing: -0.03em; }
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
