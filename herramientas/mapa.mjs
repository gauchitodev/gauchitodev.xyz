// Dibuja el mapa de aplicación de la portada, como lo muestra el monitor de la cabina: un lote con tres zonas de
// dosis, las dos vueltas de cabecera ya hechas, las pasadas del medio pintadas con la dosis que se aplicó, la pasada
// en curso (la máquina termina de avanzar cuando carga la página) y las guías de las que faltan.
//
// Escribe el SVG en sitio/index.html entre <!-- mapa:inicio --> y <!-- mapa:fin -->, y los números del monitor
// (pasada, hectáreas) entre sus marcas, así dibujo y números no se separan nunca.
//
//   node herramientas/mapa.mjs            actualiza sitio/index.html y el desplazamiento de estilo.css
//   node herramientas/mapa.mjs --ver      solo muestra los números
//
// Todo va con clases (sin style="" ni colores fijos): los colores salen de estilo.css, así la CSP estricta no se
// queja y el mapa cambia solo con el tema claro u oscuro.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("..", import.meta.url));

export const MAPA = {
  ANCHO: 640,
  ALTO: 460,
  // El lote, en coordenadas de pantalla: cinco alambrados rectos (convexo, para poder correr las cabeceras).
  LOTE: [[62, 66], [548, 34], [604, 300], [476, 426], [76, 404]],
  INCLINACION: 8, // grados que se tuercen las pasadas respecto de la vertical
  ANCHO_PASADA: 15, // unidades del dibujo
  METROS_POR_UNIDAD: 1.82, // 15 unidades = 27,3 m de ancho de labor
  VUELTAS_CABECERA: 2,
  HECHAS: 14, // pasadas del medio ya completas
  AVANCE: 0.6, // cuánto lleva la pasada en curso (0 a 1)
  AVANCE_INICIAL: 0.22, // desde dónde arranca la animación
  // Zonas de dosis (kg/ha). La media cubre todo el lote; la baja y la alta son manchas encima, como las saca un
  // mapa de suelo o de rendimiento: bordes irregulares, nunca círculos.
  DOSIS: { baja: 190, media: 230, alta: 270 },
  ZONAS: {
    baja: [[150, 20], [262, 14], [372, 30], [398, 92], [352, 138], [362, 196], [286, 226], [214, 200], [168, 150], [110, 112], [96, 58]],
    baja2: [[470, 330], [540, 316], [600, 352], [566, 430], [490, 446], [440, 400]],
    alta: [[20, 282], [92, 250], [150, 268], [198, 318], [262, 340], [286, 400], [232, 452], [120, 452], [30, 430]],
    alta2: [[452, 150], [520, 120], [616, 150], [624, 238], [560, 262], [488, 236], [436, 198]],
  },
};

const rad = (g) => (g * Math.PI) / 180;
const r1 = (n) => Math.round(n * 10) / 10;

// Pantalla ↔ marco de las pasadas (x' a lo ancho, y' a lo largo). rotate(-β) en SVG lleva el marco a la pantalla.
function marco(beta) {
  const n = [Math.cos(rad(beta)), -Math.sin(rad(beta))];
  const d = [Math.sin(rad(beta)), Math.cos(rad(beta))];
  return { local: ([x, y]) => [x * n[0] + y * n[1], x * d[0] + y * d[1]] };
}

const areaFirmada = (pol) => pol.reduce((s, [x, y], i) => {
  const [x2, y2] = pol[(i + 1) % pol.length];
  return s + x * y2 - x2 * y;
}, 0) / 2;
const area = (pol) => Math.abs(areaFirmada(pol));

// El polígono corrido d hacia adentro (sirve para lotes convexos): cada alambrado se corre en paralelo y las
// esquinas nuevas son los cruces de dos alambrados vecinos.
function hacia_adentro(pol, d) {
  const signo = areaFirmada(pol) > 0 ? 1 : -1;
  const lados = pol.map((p, i) => {
    const q = pol[(i + 1) % pol.length];
    const [ex, ey] = [q[0] - p[0], q[1] - p[1]];
    const largo = Math.hypot(ex, ey);
    const n = [(-ey / largo) * signo, (ex / largo) * signo];
    return { p: [p[0] + n[0] * d, p[1] + n[1] * d], e: [ex, ey] };
  });
  return lados.map((a, i) => {
    const b = lados[(i - 1 + lados.length) % lados.length];
    const det = b.e[0] * a.e[1] - b.e[1] * a.e[0];
    const t = ((a.p[0] - b.p[0]) * a.e[1] - (a.p[1] - b.p[1]) * a.e[0]) / det;
    return [b.p[0] + t * b.e[0], b.p[1] + t * b.e[1]];
  });
}

// Recorta un polígono con el semiplano a·p <= c (Sutherland–Hodgman).
function recortar(pol, [a, b], c) {
  const dentro = ([x, y]) => a * x + b * y <= c + 1e-9;
  const corte = (p, q) => {
    const fp = a * p[0] + b * p[1] - c;
    const fq = a * q[0] + b * q[1] - c;
    const t = fp / (fp - fq);
    return [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
  };
  const salida = [];
  pol.forEach((p, i) => {
    const q = pol[(i + 1) % pol.length];
    if (dentro(p)) {
      salida.push(p);
      if (!dentro(q)) salida.push(corte(p, q));
    } else if (dentro(q)) salida.push(corte(p, q));
  });
  return salida;
}

// Dónde corta la recta x' = u a un polígono (en el marco local): el tramo [arriba, abajo].
function tramo(pol, u) {
  const ys = [];
  pol.forEach((p, i) => {
    const q = pol[(i + 1) % pol.length];
    if ((p[0] - u) * (q[0] - u) <= 0 && p[0] !== q[0]) ys.push(p[1] + ((u - p[0]) / (q[0] - p[0])) * (q[1] - p[1]));
  });
  return [Math.min(...ys), Math.max(...ys)];
}

// Curva cerrada y suave por los puntos (Catmull-Rom pasado a Bézier).
function curvaCerrada(pts) {
  const n = pts.length;
  let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return `${d}Z`;
}

const poligono = (pts) => `M${pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join("L")}Z`;

export function dibujarMapa(M = MAPA, { id = "m" } = {}) {
  const { local } = marco(M.INCLINACION);
  const w = M.ANCHO_PASADA;
  const LARGO = 2000;
  const cabecera = M.VUELTAS_CABECERA * w;
  const medio = hacia_adentro(M.LOTE, cabecera); // lo que queda adentro de las vueltas de cabecera
  const vuelta1 = hacia_adentro(M.LOTE, w);
  const medioL = medio.map(local);
  const umin = Math.min(...medioL.map((p) => p[0]));
  const umax = Math.max(...medioL.map((p) => p[0]));
  const total = Math.ceil((umax - umin) / w);
  const actual = M.HECHAS; // índice de la pasada en curso
  const u0 = umin + actual * w;
  const uc = u0 + w / 2;
  const [arriba, abajo] = tramo(medioL, uc);
  const yFin = arriba + M.AVANCE * (abajo - arriba);
  const yIni = arriba + M.AVANCE_INICIAL * (abajo - arriba);

  // Hectáreas: el lote entero, y lo aplicado (cabeceras, pasadas hechas y lo que lleva la que está en curso).
  const m2 = M.METROS_POR_UNIDAD ** 2;
  const ha = (pol) => (pol.length > 2 ? (area(pol) * m2) / 10000 : 0);
  const loteL = M.LOTE.map(local);
  const haLote = ha(loteL);
  const haMedioHecho = ha(recortar(medioL, [1, 0], u0));
  const enCurso = recortar(recortar(recortar(medioL, [-1, 0], -u0), [1, 0], u0 + w), [0, 1], yFin);
  const haAplicadas = haLote - ha(medioL) + haMedioHecho + ha(enCurso);

  const zonas = Object.fromEntries(Object.entries(M.ZONAS).map(([k, pts]) => [k, curvaCerrada(pts)]));
  const separadores = Array.from({ length: actual }, (_, k) => `M${r1(umin + (k + 1) * w)} ${-LARGO}V${LARGO}`).join("");
  const guias = Array.from({ length: total - actual - 1 }, (_, i) => `M${r1(umin + (actual + 1 + i + 0.5) * w)} ${-LARGO}V${LARGO}`).join("");
  const desde = r1(yIni - yFin);
  const rot = `rotate(${-M.INCLINACION})`;

  // Las zonas de dosis se pintan dos veces, una recortada a la cabecera y otra a las pasadas hechas del medio. Con un
  // solo clipPath de dos hijos, Chrome los junta en un camino y la regla evenodd borraba la cabecera donde se
  // superponía con las pasadas. El agujero de la cabecera va en sentido contrario: anda con nonzero y con evenodd.
  const dosis = `<path class="mapa-dosis-media" d="${poligono(M.LOTE)}"/>
<path class="mapa-dosis-baja" d="${zonas.baja}${zonas.baja2}"/>
<path class="mapa-dosis-alta" d="${zonas.alta}${zonas.alta2}"/>`;

  const svg = `<svg class="mapa" viewBox="0 0 ${M.ANCHO} ${M.ALTO}" aria-hidden="true" focusable="false">
<defs>
<clipPath id="${id}-lote"><path d="${poligono(M.LOTE)}"/></clipPath>
<clipPath id="${id}-medio"><path d="${poligono(medio)}"/></clipPath>
<clipPath id="${id}-cabecera"><path clip-rule="evenodd" d="${poligono(M.LOTE)}${poligono([...medio].reverse())}"/></clipPath>
<clipPath id="${id}-hecho"><rect transform="${rot}" x="${r1(umin - 60)}" y="${-LARGO}" width="${r1((actual + 1) * w + 60)}" height="${2 * LARGO}"/></clipPath>
</defs>
<path class="mapa-lote" d="${poligono(M.LOTE)}"/>
<g clip-path="url(#${id}-cabecera)">
${dosis}
</g>
<g clip-path="url(#${id}-medio)">
<g clip-path="url(#${id}-hecho)">
${dosis}
</g>
<g transform="${rot}">
<path class="mapa-separador" d="${separadores}"/>
<path class="mapa-guia" d="${guias}"/>
<g class="mapa-avance">
<rect class="mapa-tapa" x="${r1(u0 - 0.6)}" y="${r1(yFin)}" width="${r1(w + 1.2)}" height="${LARGO}"/>
<path class="mapa-ab" d="M${r1(uc)} ${r1(yFin + 12)}V${r1(abajo + 40)}"/>
</g>
</g>
</g>
<path class="mapa-separador" d="${poligono(vuelta1)}${poligono(medio)}"/>
<g transform="${rot}">
<g class="mapa-avance mapa-maquina">
<rect class="mapa-cuerpo" x="${r1(uc - 5)}" y="${r1(yFin - 19)}" width="10" height="16" rx="2.5"/>
<rect class="mapa-botalon" x="${r1(u0 - 4)}" y="${r1(yFin - 3)}" width="${r1(w + 8)}" height="5" rx="2.5"/>
</g>
</g>
<path class="mapa-borde" d="${poligono(M.LOTE)}"/>
</svg>`;

  return {
    svg,
    desde, // desplazamiento inicial de la animación, en unidades del dibujo (va a estilo.css)
    pasada: actual + 1,
    pasadas: total,
    haLote,
    haAplicadas,
    anchoMetros: w * M.METROS_POR_UNIDAD,
  };
}

const coma = (n, dec = 1) => n.toFixed(dec).replace(".", ",");

function reemplazar(html, marca, contenido) {
  const re = new RegExp(`(<!-- ${marca}:inicio -->)[\\s\\S]*?(<!-- ${marca}:fin -->)`);
  if (!re.test(html)) throw new Error(`Falta la marca ${marca}`);
  return html.replace(re, `$1${contenido}$2`);
}

export function numerosDelMonitor(m) {
  return {
    pasada: `Pasada ${m.pasada} de ${m.pasadas}`,
    hectareas: `${coma(m.haAplicadas)} de ${coma(m.haLote)} ha`,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const m = dibujarMapa();
  const numeros = numerosDelMonitor(m);
  console.log(`${numeros.pasada} · ${numeros.hectareas} · ancho de labor ${coma(m.anchoMetros)} m · animación desde ${m.desde}`);
  if (!process.argv.includes("--ver")) {
    const ruta = `${RAIZ}sitio/index.html`;
    let html = readFileSync(ruta, "utf8");
    html = reemplazar(html, "mapa", `\n${m.svg}\n`);
    html = reemplazar(html, "monitor-pasada", numeros.pasada);
    html = reemplazar(html, "monitor-hectareas", numeros.hectareas);
    writeFileSync(ruta, html);
    const css = `${RAIZ}sitio/estilo.css`;
    const estilo = readFileSync(css, "utf8").replace(/(--mapa-desde:\s*)[-\d.]+(px)/, `$1${m.desde}$2`);
    writeFileSync(css, estilo);
    console.log("sitio/index.html y sitio/estilo.css actualizados");
  }
}
