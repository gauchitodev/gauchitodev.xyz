// La imagen de ClaudIA: una tapa de El Eco (el diario de cada pueblo) dibujada por el propio código de ClaudIA,
// con un pueblo y vecinos inventados. Saca lib/tapa.js de origin/main a una carpeta temporal (no toca el clon de
// trabajo) y convierte el PNG a WebP y AVIF con ffmpeg.
//
//   CLAUDIA=~/ClaudIA node herramientas/tapa-eco.mjs
//
// Necesita: un clon de gauchitodev/ClaudIA con sus dependencias instaladas (jimp) y ffmpeg con libwebp y libaom.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CLAUDIA = process.env.CLAUDIA || join(process.env.HOME, "ClaudIA");
const IMG = fileURLToPath(new URL("../sitio/img/", import.meta.url));

// Los titulares salen de los moldes de lib/pueblo-diario.js; el pueblo y los vecinos de NPCS y NOMBRES_PUEBLO
// (lib/pueblo.js). Vero, Pocho y Nacho son inventados.
const DIARIO = {
  nombre: "El Eco de Paso del Tero",
  numero: 4,
  anio: 1,
  fechaTexto: "domingo 29 de noviembre de 2026",
  lema: "Decano de la prensa de Paso del Tero desde 1907",
  titulares: [
    { titulo: "Vero gana las elecciones y asume la intendencia", bajada: "Sacó 5 votos de 9. Prometió bituminizar hasta el boliche. Doña Chola (la del almacén) le da dos semanas.", motivo: "intendente" },
    { titulo: "ESCÁNDALO: Pocho compraba votos a 40 UruCoins el sobre", bajada: "El comisario Almada lo agarró contando billetes atrás de la urna. Queda afuera de la elección.", motivo: "robo" },
    { titulo: "Abre Fletes El Tero: Nacho ya tiene empresa propia", bajada: "Escribano, DGI, BPS y un asado para el inspector. Le auguramos éxito, o por lo menos un buen remate.", motivo: "empresa" },
    { titulo: "El Banco Central baja la tasa: del 12 al 9 % anual", bajada: "En el boliche ya hay quien habla de pedir un préstamo para la próxima vuelta.", motivo: "banco" },
  ],
  clima: { texto: "primavera, despejado", tipo: "sol" },
  numeros: { prosperidad: 64, seguridad: 41, humor: 58, impuesto: 6 },
  cita: { quien: "el intendente Washington Píriz", texto: "Las obras están, lo que falta es verlas" },
  pie: "Impreso en la imprenta de Paso del Tero · Patrocina: el bolsillo de Nacho",
  avisos: [],
};

const tmp = mkdtempSync(join(tmpdir(), "tapa-eco-"));
try {
  const tar = execFileSync("git", ["-C", CLAUDIA, "archive", "origin/main", "lib/tapa.js", "lib/canvas.js", "lib/http.js", "resources/tapa", "package.json"]);
  execFileSync("tar", ["-x", "-C", tmp], { input: tar });
  symlinkSync(join(CLAUDIA, "node_modules"), join(tmp, "node_modules"));
  const { dibujarTapa } = await import(join(tmp, "lib/tapa.js"));
  const png = join(tmp, "tapa.png");
  writeFileSync(png, await dibujarTapa(DIARIO));

  // El grano del papel es ruido por píxel: un suavizado leve antes de comprimir ahorra la mitad del peso sin que se note.
  for (const ancho of [640, 1080]) {
    const filtro = `hqdn3d=3:3:0:0,scale=${ancho}:-2:flags=lanczos`;
    const base = join(IMG, `el-eco-${ancho}`);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-vf", filtro, "-c:v", "libwebp", "-quality", "78", "-compression_level", "6", `${base}.webp`]);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-vf", `${filtro},format=yuv420p`, "-c:v", "libaom-av1", "-still-picture", "1", "-crf", "34", "-b:v", "0", "-cpu-used", "4", `${base}.avif`]);
  }
  console.log("sitio/img/el-eco-{640,1080}.{webp,avif} listos");
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
