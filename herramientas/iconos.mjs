// Íconos del sitio a partir de sitio/favicon.svg: favicon.ico (16 y 32 px, PNG adentro) y apple-touch-icon.png
// (180 px, fondo entero porque iOS redondea las esquinas solo). Usa rsvg-convert (paquete librsvg).
//
//   node herramientas/iconos.mjs
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SITIO = fileURLToPath(new URL("../sitio/", import.meta.url));
const svg = readFileSync(`${SITIO}favicon.svg`, "utf8");
const png = (fuente, lado) => execFileSync("rsvg-convert", ["-w", String(lado), "-h", String(lado)], { input: fuente });

// ICO con PNG adentro: cabecera de 6 bytes, una entrada de 16 por tamaño y después las imágenes.
const tamanos = [16, 32];
const imagenes = tamanos.map((t) => png(svg, t));
const cabecera = Buffer.alloc(6 + 16 * tamanos.length);
cabecera.writeUInt16LE(0, 0);
cabecera.writeUInt16LE(1, 2);
cabecera.writeUInt16LE(tamanos.length, 4);
let desplazamiento = cabecera.length;
tamanos.forEach((t, i) => {
  const e = 6 + 16 * i;
  cabecera.writeUInt8(t, e);
  cabecera.writeUInt8(t, e + 1);
  cabecera.writeUInt16LE(1, e + 4);
  cabecera.writeUInt16LE(32, e + 6);
  cabecera.writeUInt32LE(imagenes[i].length, e + 8);
  cabecera.writeUInt32LE(desplazamiento, e + 12);
  desplazamiento += imagenes[i].length;
});
writeFileSync(`${SITIO}favicon.ico`, Buffer.concat([cabecera, ...imagenes]));

// Para el iPhone: sin esquinas redondeadas y con aire alrededor de las pasadas.
const toque = svg.replace('rx="7"', 'rx="0"').replace("<g ", '<g transform="translate(3.2 3.2) scale(0.8)" ');
writeFileSync(`${SITIO}apple-touch-icon.png`, png(toque, 180));
console.log("sitio/favicon.ico y sitio/apple-touch-icon.png listos");
