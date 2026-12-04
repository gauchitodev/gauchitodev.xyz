// Saca capturas del sitio en celular y escritorio, en tema claro y oscuro, y revisa lo que se ve mal sin mirar:
// errores de consola (las violaciones de la CSP aparecen ahí), pedidos que fallan, scroll horizontal y láminas
// con el contenido cortado. Con --axe corre además axe-core (accesibilidad).
//
//   node herramientas/capturas.mjs [--axe] [--solo celular|escritorio|chico] [--tema claro|oscuro] [--ruta /404]
//
// Usa el Chromium del sistema (/usr/bin/chromium, o CHROMIUM=/ruta) con playwright-core, sin bajar navegadores.
import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { servir } from "./servir.mjs";

const SALIDA = fileURLToPath(new URL("../capturas/", import.meta.url));
const args = process.argv.slice(2);
const opcion = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null);

const EQUIPOS = {
  // El RedMagic 10 Pro de Franco: 1216 px de ancho a 3x
  celular: { viewport: { width: 405, height: 896 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  escritorio: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  // Un Android chico y una tablet, solo para revisar que nada se rompa
  chico: { viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  tableta: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};

const equipos = opcion("--solo") ? [opcion("--solo")] : ["celular", "escritorio"];
const temas = opcion("--tema") ? [opcion("--tema")] : ["oscuro", "claro"];
const ruta = opcion("--ruta") || "/";
const sufijo = ruta === "/" ? "" : `-${ruta.replace(/[^a-z0-9]+/gi, "")}`;

await mkdir(SALIDA, { recursive: true });
const { url, cerrar } = await servir(0);
const navegador = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-gpu", "--font-render-hinting=none"],
});

let problemas = 0;
const avisar = (texto) => {
  problemas++;
  console.log(`  ✗ ${texto}`);
};

for (const equipo of equipos) {
  for (const tema of temas) {
    const nombre = `${equipo}-${tema}${sufijo}`;
    const contexto = await navegador.newContext({
      ...EQUIPOS[equipo],
      colorScheme: tema === "oscuro" ? "dark" : "light",
      reducedMotion: "reduce",
      locale: "es-UY",
    });
    const pagina = await contexto.newPage();
    const errores = [];
    pagina.on("console", (m) => {
      // En una ruta que no existe, el 404 del propio documento es lo esperado.
      if (ruta !== "/" && m.text().includes("status of 404") && m.location().url.endsWith(ruta)) return;
      if (m.type() === "error" || m.type() === "warning") errores.push(`${m.type()}: ${m.text()}`);
    });
    pagina.on("pageerror", (e) => errores.push(`pageerror: ${e.message}`));
    pagina.on("requestfailed", (p) => errores.push(`falló ${p.url()}: ${p.failure()?.errorText}`));
    pagina.on("response", (r) => {
      if (r.status() >= 400 && !(ruta !== "/" && r.url().endsWith(ruta))) errores.push(`${r.status()} ${r.url()}`);
    });

    await pagina.goto(`${url}${ruta}`, { waitUntil: "networkidle" });
    await pagina.evaluate(() => document.fonts.ready);
    // Las imágenes con loading="lazy" se piden al bajar: se recorre la página para que estén en la captura.
    await pagina.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) {
        scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
      scrollTo(0, 0);
    });
    await pagina.waitForLoadState("networkidle");

    console.log(`\n${nombre}`);
    const revision = await pagina.evaluate((ancho) => {
      // Contra el ancho de la pantalla, no contra innerWidth: en el celular Chrome achica la página para que entre.
      const r = { scroll: document.documentElement.scrollWidth - ancho, cortadas: [], chicas: [], fuentes: [] };
      for (const el of document.querySelectorAll(".lamina:not(.lamina-foto)")) {
        const dentro = [...el.querySelectorAll("*")].filter((h) => h.getBoundingClientRect().bottom > el.getBoundingClientRect().bottom + 1 && !h.closest("pre"));
        if (el.scrollHeight > el.clientHeight + 1 || dentro.length) r.cortadas.push(`${el.className} (${el.scrollHeight} > ${el.clientHeight})`);
      }
      const vistos = new Set();
      for (const el of document.querySelectorAll("body *")) {
        if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        const cs = getComputedStyle(el);
        const px = parseFloat(cs.fontSize);
        if (px < 11 && !vistos.has(el.className)) {
          vistos.add(el.className);
          r.chicas.push(`${el.tagName.toLowerCase()}.${el.className} ${px}px`);
        }
      }
      document.fonts.forEach((f) => r.fuentes.push(`${f.family} ${f.weight} ${f.status}`));
      return r;
    }, EQUIPOS[equipo].viewport.width);
    if (revision.scroll > 0) avisar(`scroll horizontal de ${revision.scroll}px`);
    revision.cortadas.forEach((c) => avisar(`lámina cortada: ${c}`));
    revision.chicas.forEach((c) => avisar(`letra de menos de 11px: ${c}`));
    errores.forEach((e) => avisar(e));
    console.log(`  fuentes: ${revision.fuentes.join(" · ")}`);

    await pagina.screenshot({ path: `${SALIDA}${nombre}.png`, fullPage: true });
    await pagina.screenshot({ path: `${SALIDA}${nombre}-inicio.png` });
    console.log(`  capturas/${nombre}.png y ${nombre}-inicio.png`);

    if (args.includes("--axe")) {
      // axe se inyecta en un contexto aparte que ignora la CSP (solo para medir).
      const ctxAxe = await navegador.newContext({ ...EQUIPOS[equipo], colorScheme: tema === "oscuro" ? "dark" : "light", bypassCSP: true, reducedMotion: "reduce" });
      const pa = await ctxAxe.newPage();
      await pa.goto(`${url}${ruta}`, { waitUntil: "networkidle" });
      await pa.addScriptTag({ content: await readFile(fileURLToPath(new URL("./node_modules/axe-core/axe.min.js", import.meta.url)), "utf8") });
      const res = await pa.evaluate(() => window.axe.run(document, { resultTypes: ["violations"] }));
      if (!res.violations.length) console.log("  axe: sin problemas");
      for (const v of res.violations) {
        avisar(`axe ${v.impact} ${v.id}: ${v.help} (${v.nodes.length})`);
        v.nodes.slice(0, 4).forEach((n) => console.log(`      ${n.target.join(" ")} ${n.failureSummary?.split("\n")[1]?.trim() || ""}`));
      }
      await ctxAxe.close();
    }
    await contexto.close();
  }
}

await navegador.close();
await cerrar();
console.log(problemas ? `\n${problemas} cosas para mirar` : "\nTodo en orden");
process.exitCode = problemas ? 1 : 0;
