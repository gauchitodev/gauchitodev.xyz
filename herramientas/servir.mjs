// Servidor local de sitio/ que aplica sitio/_headers como Cloudflare Pages (reglas por ruta, * y :marcador,
// valores repetidos unidos con coma, "! Cabecera" para sacar una), así la CSP se prueba igual que en producción.
// Rutas inexistentes devuelven 404.html con estado 404.
//
//   node herramientas/servir.mjs [puerto]      (por defecto 8090, solo en 127.0.0.1)
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const SITIO = fileURLToPath(new URL("../sitio/", import.meta.url));

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

// Lee _headers: bloques "ruta" + líneas con sangría "Cabecera: valor" o "! Cabecera".
export function leerReglas(texto) {
  const reglas = [];
  let actual = null;
  for (const cruda of texto.split("\n")) {
    const linea = cruda.replace(/\r$/, "");
    if (!linea.trim() || linea.trim().startsWith("#")) continue;
    if (!/^\s/.test(linea)) {
      actual = { patron: linea.trim(), poner: [], sacar: [] };
      reglas.push(actual);
    } else if (actual) {
      const t = linea.trim();
      if (t.startsWith("!")) actual.sacar.push(t.slice(1).trim().toLowerCase());
      else {
        const i = t.indexOf(":");
        actual.poner.push([t.slice(0, i).trim(), t.slice(i + 1).trim()]);
      }
    }
  }
  return reglas;
}

function coincide(patron, ruta) {
  if (!patron.startsWith("/")) return false; // las reglas con dominio (https://...) son para pages.dev
  const re = new RegExp(`^${patron.split("*").map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/:[A-Za-z]\w*/g, "[^/]+")).join(".*")}$`);
  return re.test(ruta);
}

export function cabecerasPara(reglas, ruta) {
  const juntas = new Map();
  const sacar = new Set();
  for (const r of reglas) {
    if (!coincide(r.patron, ruta)) continue;
    for (const [k, v] of r.poner) {
      const clave = k.toLowerCase();
      juntas.set(clave, juntas.has(clave) ? [juntas.get(clave)[0], `${juntas.get(clave)[1]}, ${v}`] : [k, v]);
    }
    r.sacar.forEach((k) => sacar.add(k));
  }
  for (const k of sacar) juntas.delete(k);
  return Object.fromEntries([...juntas.values()]);
}

export function servir(puerto = 8090) {
  const servidor = createServer(async (pedido, respuesta) => {
    const url = new URL(pedido.url, "http://local");
    let ruta = decodeURIComponent(url.pathname);
    let archivo = normalize(join(SITIO, ruta));
    if (!archivo.startsWith(SITIO.replace(/[\\/]$/, "") + sep) && archivo !== SITIO.replace(/[\\/]$/, "")) {
      respuesta.writeHead(400).end();
      return;
    }
    let estado = 200;
    try {
      if ((await stat(archivo)).isDirectory()) {
        archivo = join(archivo, "index.html");
        await stat(archivo);
      }
    } catch {
      estado = 404;
      archivo = join(SITIO, "404.html");
      ruta = "/404.html";
    }
    let reglas = [];
    try {
      reglas = leerReglas(await readFile(join(SITIO, "_headers"), "utf8"));
    } catch {
      // Sin _headers todavía.
    }
    try {
      const cuerpo = await readFile(archivo);
      respuesta.writeHead(estado, {
        "Content-Type": TIPOS[extname(archivo)] || "application/octet-stream",
        "Cache-Control": "no-store",
        ...cabecerasPara(reglas, url.pathname === "/" ? "/" : url.pathname),
      });
      respuesta.end(pedido.method === "HEAD" ? undefined : cuerpo);
    } catch {
      respuesta.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("No encontrado");
    }
  });
  return new Promise((listo) => {
    servidor.listen(puerto, "127.0.0.1", () => {
      const { port } = servidor.address();
      listo({ url: `http://127.0.0.1:${port}`, cerrar: () => new Promise((r) => servidor.close(r)) });
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await servir(Number(process.argv[2]) || 8090);
  console.log(`Sirviendo sitio/ en ${url}`);
}
