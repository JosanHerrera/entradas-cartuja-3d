// Los alrededores del estadio: explanada con palmeras, aparcamientos, autovía con tráfico, río y la ciudad.
// Se inspira en la zona de La Cartuja, pero es DEMO: ni las calles ni los edificios son los reales.
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { unir } from "/butacas.js?v=1";
import { lienzo, textura, pixeles, fbm, tabla, N } from "/texturas.js?v=1";

const MOVIL = Math.min(innerWidth, innerHeight) < 700;
const SOMBRA = [-1.29, 0.68];  // metros de sombra por metro de altura (el mismo sol que el estadio)
const LADO = 3000;             // metros de terreno pintado
let sem = 9241;
const al = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
const entre = (a, b) => a + (b - a) * al();
const elegir = (l) => l[Math.floor(al() * l.length)];

// Curvas del terreno
const zAutovia = (x) => -262 - 0.00016 * x * x;
const zRio = (x) => -640 + 50 * Math.sin(x / 520) - 0.00012 * x * x;
const zRonda = (x) => 402 - 0.00075 * (x + 40) * (x + 40);  // carretera curva de delante
const COCHES = [0xf2f2f2, 0xf2f2f2, 0xd7dade, 0x2b2e33, 0x8b9096, 0xa81e22, 0x1f3f7a, 0x55585c];

// Ciudad en manzanas, algo girada respecto al estadio. Deja libre el recinto, la autovía, la ronda y el río
const GIRO = 0.2, CG = Math.cos(GIRO), SG = Math.sin(GIRO), MZ_X = 118, MZ_Z = 94, CALLE = 18;
const RADIO = MOVIL ? 1000 : 1450;
const aMundo = (u, v) => [u * CG - v * SG, u * SG + v * CG];
const enRecinto = (x, z, m = 0) => x > -272 - m && x < 304 + m && z > -240 - m && z < 398 + m;
const ocupado = (x, z) => enRecinto(x, z, 10) || Math.abs(z - zAutovia(x)) < 30 || Math.abs(z - zRio(x)) < 92;
const PUENTES = [-640, -150, 330, 800];

function planificarCiudad(p) {
  const CLAROS = [0xf4efe4, 0xeee4d0, 0xf7f5ef, 0xe8d6b8, 0xe2c3a2, 0xf2e8da, 0xdcae90, 0xf3ecd6];
  const nx = Math.ceil(RADIO / MZ_X) + 1, nz = Math.ceil(RADIO / MZ_Z) + 1;
  const ed = (tipo, u, v, w, d, h) => {
    const [x, z] = aMundo(u, v);
    p.bloques[tipo].push({ x, z, w, d, h, color: tipo === 1 ? elegir([0xbfd0dc, 0xa9bccb, 0xd5dde2, 0x9fb4b8]) : elegir(CLAROS) });
    for (let i = 0; i < (tipo === 1 ? 2 : 1); i++) { const [a, b] = aMundo(u + entre(-.28, .28) * w, v + entre(-.22, .22) * d); p.remates.push({ x: a, z: b, y: h, w: entre(3, 6), d: entre(3, 5), h: entre(1.6, 3.4) }); }
  };
  const arbol = (u, v, e) => { const [x, z] = aMundo(u, v); if (!enRecinto(x, z, 4) && Math.abs(z - zRio(x)) > 66 && Math.abs(z - zAutovia(x)) > 17) p.arboles.push([x, z, e]); };
  for (let i = -nx; i <= nx; i++) for (let j = -nz; j <= nz; j++) {
    const u = (i + .5) * MZ_X, v = (j + .5) * MZ_Z, [x, z] = aMundo(u, v), lejos = Math.hypot(x, z);
    if (lejos > RADIO) continue;
    const W = MZ_X - CALLE, D = MZ_Z - CALLE;
    const puntos = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [0, 0]].map(([a, b]) => aMundo(u + a * W / 2, v + b * D / 2));
    if (puntos.every(([a, b]) => ocupado(a, b))) continue;
    const corta = puntos.some(([a, b]) => ocupado(a, b)), s = al(), parque = corta || s < .12;
    p.manzanas.push({ u, v, W, D, parque });
    if (parque) {
      for (let k = 0; k < (lejos < 700 ? 24 : 12); k++) arbol(u + entre(-.47, .47) * W, v + entre(-.47, .47) * D, entre(.8, 1.45));
      if (!corta && s < .05) p.campos.push({ u, v });
      continue;
    }
    if (lejos < 800) for (let k = -2; k <= 2; k++) for (const l of [-1, 1]) if (al() < .6) arbol(u + k * 22, v + l * (D / 2 - 1.5), entre(.55, .85));
    if (lejos > 640 && s > .86) {                        // oficinas y alguna torre
      for (let k = 0; k < 3; k++) ed(1, u + (k - 1) * (W / 3), v + entre(-9, 9), entre(20, 27), entre(20, 27), entre(26, lejos > 900 ? 72 : 44));
    } else if (s > .68) {                                // casas con tejado
      for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) {
        if (al() < .1) continue;
        const cu = u + (a - 2) * W / 5, cv = v + (b - 1.5) * D / 4, [cx, cz] = aMundo(cu, cv);
        p.casas.push({ x: cx, z: cz, w: entre(10, 14), d: entre(9, 12), h: entre(5.5, 8), color: elegir(CLAROS) });
        if (al() < .45) arbol(cu + 9, cv + 6, .7);
      }
    } else {                                             // manzana cerrada con patio
      const h0 = entre(10, 19), F = 12;
      for (const l of [-1, 1]) {
        for (let q = -W / 2; q < W / 2 - 4;) { const w = Math.min(entre(17, 30), W / 2 - q); ed(al() < .3 ? 2 : 0, u + q + w / 2, v + l * (D / 2 - F / 2 - 3), w - .2, F, h0 + Math.round(entre(-1, 2)) * 3.2); q += w; }
        for (let q = -D / 2 + F + 3; q < D / 2 - F - 6;) { const d = Math.min(entre(16, 26), D / 2 - F - 3 - q); ed(al() < .3 ? 2 : 0, u + l * (W / 2 - F / 2), v + q + d / 2, F, d - .2, h0 + Math.round(entre(-1, 2)) * 3.2); q += d; }
      }
      for (let k = 0; k < 5; k++) arbol(u + entre(-.28, .28) * W, v + entre(-.18, .18) * D, .75);
    }
  }
  const libre = (x, z) => Math.hypot(x, z) < RADIO * .85 && !ocupado(x, z);
  for (let k = 0; k < (MOVIL ? 350 : 850); k++) {
    const porU = al() < .5, q = entre(-RADIO, RADIO), c = elegir([-6.6, -2.8, 2.8, 6.6]);
    const [x, z] = porU ? aMundo(q, Math.round(entre(-nz, nz)) * MZ_Z + c) : aMundo(Math.round(entre(-nx, nx)) * MZ_X + c, q);
    if (libre(x, z)) p.coches.push({ x, z, giro: -GIRO + (porU ? 0 : Math.PI / 2) + (c > 0 ? Math.PI : 0), color: elegir(COCHES) });
  }
  for (let i = -nx; i <= nx; i++) for (let q = -RADIO; q < RADIO; q += 34) for (const [u, v] of [[i * MZ_X + 8, q], [q, i * MZ_Z + 8]]) { const [x, z] = aMundo(u, v); if (libre(x, z)) p.farolas.push(x, 7, z); }
}

function planificar() {
  const p = { manzanas: [], bloques: [[], [], []], casas: [], remates: [], campos: [], trafico: [], palmas: [], arboles: [], cipreses: [], matas: [], coches: [], farolas: [], mastiles: [], edificios: [] };
  const coche = (x, z, giro) => p.coches.push({ x, z, giro, color: elegir(COCHES) });
  // palmeras y naranjos en hileras por la explanada
  for (let x = -150; x <= 150; x += 15) { p.palmas.push([x, 168]); if (x % 30) p.arboles.push([x + 7, 180, .5]); p.arboles.push([x, -158, .55]); }
  for (let z = -120; z <= 120; z += 15) { p.palmas.push([-196, z], [196, z]); p.arboles.push([-184, z + 7, .5], [184, z + 7, .5]); }
  // aparcamiento grande delante y otro a la derecha
  for (let f = 0; f < 6; f++) for (let x = -112; x <= 128; x += 2.9) if (al() < .74) coche(x, 222 + f * 9 + (f >> 1) * 5, Math.PI / 2);
  for (let f = 0; f < 4; f++) for (let z = -90; z <= 110; z += 2.9) if (al() < .6) coche(246 + f * 9 + (f >> 1) * 6, z, 0);
  // coches en marcha y aparcados junto a la ronda
  for (let x = -1300; x < 1300; x += entre(12, 42)) p.trafico.push({ x, s: elegir([-1, 1]), carril: elegir([4.5, 8.2]), v: entre(19, 29), color: elegir(COCHES) });
  for (let x = -220; x < 285; x += 5.6) if (al() < .5) coche(x, zRonda(x) - 7.4, Math.atan(.0015 * (x + 40)));
  // arboleda junto a la ronda, monte bajo y setos
  for (let k = 0; k < 170; k++) { const x = entre(-250, 285), z = Math.min(388, zRonda(x) + entre(10, 60)); if (Math.abs(z - zRonda(x)) < 9) continue; (al() < .3 ? p.arboles : p.matas).push([x, z, entre(.5, 1.25)]); }
  for (let k = 0; k < 26; k++) p.cipreses.push([entre(-250, -150), entre(300, 360), entre(.8, 1.4)]);
  for (let x = -900; x < 900; x += 7) if (al() < .75) p.arboles.push([x, zRio(x) + 76 + entre(-5, 5), entre(.7, 1.2)]);
  for (let x = -900; x < 900; x += 9) if (al() < .7) p.arboles.push([x, zRio(x) - 78 + entre(-9, 5), entre(.8, 1.3)]);
  // farolas de calles y mástiles rojos con pantalla dorada
  for (let x = -900; x <= 900; x += 38) p.farolas.push(x, 9, zAutovia(x) + 17);
  for (let x = -240; x <= 285; x += 26) p.farolas.push(x, 8, zRonda(x) + 9);
  for (let x = -165; x <= 165; x += 22) p.farolas.push(x, 6, 174, x, 6, -164, x, 7, 215, x, 7, 282);
  for (let z = -130; z <= 130; z += 22) p.farolas.push(-190, 6, z, 190, 6, z, 236, 7, z);
  for (let k = 0; k < 95; k++) p.arboles.push([entre(-266, -224), entre(-225, 290), entre(.7, 1.3)]);
  for (let k = 0; k < 60; k++) p.arboles.push([entre(-250, 280), entre(-236, -206), entre(.7, 1.2)]);
  for (let k = 0; k < 45; k++) p.arboles.push([entre(222, 298), entre(140, 200), entre(.7, 1.3)], [entre(222, 298), entre(-200, -112), entre(.7, 1.3)]);
  planificarCiudad(p);
  p.mastiles.push([-205, 188], [205, 188], [205, -178], [-205, -178]);
  return p;
}

function pintarSuelo(p, lado, metros) {
  const k = lado / metros, M = metros / 2;
  const base = (dibujar) => lienzo(lado, lado, (c) => { c.setTransform(k, 0, 0, k, lado / 2, lado / 2); c.lineCap = "round"; c.lineJoin = "round"; dibujar(c); });
  const curva = (c, f, dz = 0, x0 = -M, x1 = M) => { c.beginPath(); for (let x = x0; x <= x1 + 10; x += 10) c.lineTo(x, f(x) + dz); };
  const trazo = (c, color, ancho, guion = []) => { c.strokeStyle = color; c.lineWidth = ancho; c.setLineDash(guion); c.stroke(); c.setLineDash([]); };
  const rect = (c, x, y, w, h, r, color) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = color; c.fill(); };
  const octogono = (c, m) => { const a = 152 + m, b = 128 + m, q = 56 + m * .5; c.beginPath(); for (const [x, z] of [[-a + q, -b], [a - q, -b], [a, -b + q], [a, b - q], [a - q, b], [-a + q, b], [-a, b - q], [-a, -b + q]]) c.lineTo(x, z); c.closePath(); };
  const ronda = (c) => { c.beginPath(); c.roundRect(-212, -196, 426, 396, 46); };
  const accesos = (c) => { c.beginPath(); c.moveTo(-212, 60); c.lineTo(-300, 78); c.moveTo(214, 120); c.lineTo(330, 142); c.moveTo(214, -150); c.lineTo(330, -128); c.moveTo(-212, -140); c.lineTo(-300, -158); };
  const calles = (c, ancho, color, guion = []) => { c.save(); c.rotate(GIRO); c.beginPath(); for (let i = -24; i <= 24; i++) { c.moveTo(i * MZ_X, -M * 1.5); c.lineTo(i * MZ_X, M * 1.5); c.moveTo(-M * 1.5, i * MZ_Z); c.lineTo(M * 1.5, i * MZ_Z); } trazo(c, color, ancho, guion); c.restore(); };
  const poli = (c, m, q, color) => { c.save(); c.rotate(GIRO); c.fillStyle = color; c.fillRect(m.u - m.W / 2 + q, m.v - m.D / 2 + q, m.W - 2 * q, m.D - 2 * q); c.restore(); };
  const puentes = (c, ancho, color) => { for (const x of PUENTES) { c.beginPath(); c.moveTo(x, zRio(x) - 95); c.lineTo(x, zRio(x) + 95); c.lineCap = "butt"; trazo(c, color, ancho); c.lineCap = "round"; } };

  const manchas = pixeles(512, 512, (x, y) => { const v = fbm(x / 64, y / 64, 8, 6) * 255; return [v, v, v]; });
  const sombras = base((c) => {
    c.fillStyle = "#0c1222";
    const barrer = (h, dibujar) => { const n = Math.max(2, Math.ceil(h / 3)); for (let i = 0; i <= n; i++) { c.save(); c.translate(SOMBRA[0] * h * i / n, SOMBRA[1] * h * i / n); dibujar(); c.restore(); } };
    barrer(42, () => { octogono(c, 0); c.fill(); });
    for (const e of [...p.bloques.flat(), ...p.casas]) barrer(e.h, () => { c.translate(e.x, e.z); c.rotate(GIRO); c.fillRect(-e.w / 2, -e.d / 2, e.w, e.d); });
    const copa = (x, z, r, h) => { c.beginPath(); c.ellipse(x + SOMBRA[0] * h, z + SOMBRA[1] * h, r * 1.3, r, -.5, 0, 7); c.fill(); };
    for (const [x, z, e] of p.arboles) copa(x, z, 3.4 * e, 4 * e);
    for (const [x, z, e] of p.matas) copa(x, z, 2.6 * e, 1.2 * e);
    for (const [x, z] of p.palmas) { copa(x, z, 2.2, 7); c.lineWidth = .4; c.strokeStyle = "#0c1222"; c.beginPath(); c.moveTo(x, z); c.lineTo(x + SOMBRA[0] * 7, z + SOMBRA[1] * 7); c.stroke(); }
    for (const q of p.coches) copa(q.x + .8, q.z - .4, 1.7, .9);
  });
  const dia = base((c) => {
    c.fillStyle = "#7f8455"; c.fillRect(-M, -M, metros, metros);
    // calles, manzanas y parques de la ciudad
    calles(c, CALLE + 6, "#bdb7aa"); calles(c, CALLE - 4, "#5d6063"); calles(c, .45, "#e8e6df", [5, 6]);
    for (const m of p.manzanas) {
      poli(c, m, 0, "#c5beb0"); poli(c, m, m.parque ? 2.5 : 15, m.parque ? "#6c8544" : "#83925f");
      if (m.parque) { c.save(); c.rotate(GIRO); c.beginPath(); c.moveTo(m.u - m.W / 2, m.v - m.D / 2); c.quadraticCurveTo(m.u, m.v + 10, m.u + m.W / 2, m.v + m.D / 2); c.moveTo(m.u + m.W / 2, m.v - m.D / 2); c.quadraticCurveTo(m.u - 12, m.v, m.u - m.W / 2, m.v + m.D / 2); trazo(c, "#d2c3a0", 2.8); c.restore(); }
    }
    for (const f of p.campos) { c.save(); c.rotate(GIRO); c.translate(f.u, f.v); c.fillStyle = "#4f8a3a"; c.fillRect(-42, -28, 84, 56); c.strokeStyle = "#eef2ea"; c.lineWidth = .5; c.strokeRect(-38, -25, 76, 50); c.beginPath(); c.moveTo(0, -25); c.lineTo(0, 25); c.moveTo(8, 0); c.arc(0, 0, 8, 0, 7); c.stroke(); c.restore(); }
    // recinto del estadio
    rect(c, -276, -290, 584, 692, 30, "#c5beb0"); rect(c, -272, -286, 576, 684, 28, "#75894b");
    rect(c, 226, -110, 60, 240, 5, "#6f8a45");
    // césped cuidado alrededor de la explanada
    ronda(c); c.fillStyle = "#6d8a45"; c.fill();
    // explanada de tierra clara con su losa
    c.beginPath(); c.moveTo(-262, 300); c.bezierCurveTo(-250, 262, -140, 268, -130, 296); c.lineTo(120, 296); c.bezierCurveTo(200, 300, 190, 345, 120, 356); c.lineTo(-150, 384); c.bezierCurveTo(-250, 372, -272, 336, -262, 300); c.fillStyle = "#c9b48c"; c.fill();
    c.save(); c.translate(-70, 334); c.rotate(-.1); rect(c, -42, -21, 84, 42, 1, "#b1aca0"); c.strokeStyle = "#c9c5ba"; c.lineWidth = .7; c.beginPath(); c.arc(0, 0, 15, 0, 7); c.stroke(); c.restore();
    // aparcamientos
    rect(c, -122, 212, 262, 74, 5, "#73757a"); rect(c, 236, -100, 50, 220, 5, "#73757a");
    c.strokeStyle = "#cfd0cd"; c.lineWidth = .16; c.beginPath();
    for (let f = 0; f < 6; f++) for (let x = -113.45; x <= 130; x += 2.9) { const z = 222 + f * 9 + (f >> 1) * 5; c.moveTo(x, z - 2.6); c.lineTo(x, z + 2.6); }
    for (let f = 0; f < 4; f++) for (let z = -91.45; z <= 112; z += 2.9) { const x = 246 + f * 9 + (f >> 1) * 6; c.moveTo(x - 2.6, z); c.lineTo(x + 2.6, z); }
    c.stroke();
    // carreteras: arcén, asfalto y líneas
    for (const [dibujar, ancho] of [[() => curva(c, zRonda, 0, -262, 296), 10], [() => ronda(c), 9], [() => accesos(c), 8]]) { dibujar(); trazo(c, "#c5bca9", ancho + 5); }
    for (const [dibujar, ancho] of [[() => curva(c, zRonda, 0, -262, 296), 10], [() => ronda(c), 9], [() => accesos(c), 8]]) { dibujar(); trazo(c, "#66686b", ancho); }
    curva(c, zRonda, 0, -262, 296); trazo(c, "#e4e2da", .3, [4, 5]);
    curva(c, zAutovia); trazo(c, "#a79c7e", 34); curva(c, zAutovia); trazo(c, "#63656a", 25); curva(c, zAutovia); trazo(c, "#8b8f66", 3.4);
    for (const s of [-1, 1]) { curva(c, zAutovia, s * 6.4); trazo(c, "#e4e2da", .3, [5, 8]); for (const q of [2.6, 10.6]) { curva(c, zAutovia, s * q); trazo(c, "#e4e2da", .25); } }
    // río
    curva(c, zRio); trazo(c, "#6b7a45", 170); curva(c, zRio); trazo(c, "#a89a70", 134); curva(c, zRio); trazo(c, "#5d7578", 124); puentes(c, 20, "#cfcabd"); puentes(c, 13, "#66686b");
    // pavimento junto al estadio, con alcorques
    octogono(c, 42); c.fillStyle = "#cfc6b4"; c.fill(); octogono(c, 26); c.strokeStyle = "#b9ae99"; c.lineWidth = .8; c.stroke(); octogono(c, 34); c.stroke();
    c.fillStyle = "#7f8f56"; for (const [x, z] of p.palmas) c.fillRect(x - 1.8, z - 1.8, 3.6, 3.6);
    for (const [x, z, w, h] of [[-90, 187, 70, 7], [10, 187, 90, 7], [-204, -90, 5, 80], [-204, 20, 5, 80], [199, -90, 5, 80], [199, 20, 5, 80]]) rect(c, x, z, w, h, 1, "#6d8a45");
    // manchas naturales, sombras y grano
    c.globalCompositeOperation = "overlay"; c.globalAlpha = .55; c.save(); for (const [esc, a] of [[420, .4], [90, .28]]) { c.globalAlpha = a; for (let x = -M; x < M; x += esc) for (let z = -M; z < M; z += esc) c.drawImage(manchas, x, z, esc + .5, esc + .5); } c.restore();
    c.globalCompositeOperation = "source-over"; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = .5; c.drawImage(sombras, 0, 0);
    c.globalCompositeOperation = "overlay"; c.globalAlpha = .2;
    c.fillStyle = c.createPattern(lienzo(256, 256, (g) => { const d = g.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const q = tabla[i % (N * N)] * 255; d.data.set([q, q, q, 255], i * 4); } g.putImageData(d, 0, 0); }), "repeat"); c.fillRect(0, 0, lado, lado); c.restore();
  });
  const noche = base((c) => {
    c.fillStyle = "#000"; c.fillRect(-M, -M, metros, metros);
    calles(c, CALLE + 8, "#1f1408"); calles(c, CALLE - 2, "#4a3014");
    for (const m of p.manzanas) if (m.parque) poli(c, m, 3, "#000");
    rect(c, -276, -290, 584, 692, 30, "#000"); curva(c, zRio); trazo(c, "#03060c", 150); puentes(c, 16, "#6b4720"); curva(c, zAutovia); trazo(c, "#3a2712", 30);
    octogono(c, 42); c.fillStyle = "#33261a"; c.fill();
    c.globalCompositeOperation = "lighter";
    const charco = (x, z, r, color) => { if (Math.abs(x) > M || Math.abs(z) > M) return; const g = c.createRadialGradient(x, z, 0, x, z, r); g.addColorStop(0, color); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(x - r, z - r, 2 * r, 2 * r); };
    for (let i = 0; i < p.farolas.length; i += 3) charco(p.farolas[i], p.farolas[i + 2], 19, "rgba(255,176,96,.6)");
    for (const [x, z] of p.mastiles) charco(x, z, 34, "rgba(255,205,140,.8)");
    for (const q of p.coches) { if (enRecinto(q.x, q.z)) continue; const dx = -Math.cos(q.giro), dz = Math.sin(q.giro); charco(q.x + dx * 9, q.z + dz * 9, 8, "rgba(255,244,220,1)"); charco(q.x - dx * 3, q.z - dz * 3, 3, "rgba(255,30,20,1)"); }
  });
  return [dia, noche];
}

export function crearCiudad(escena) {
  const p = planificar(), G = new THREE.Group(), conLuz = [];
  escena.add(G);
  const maxTex = MOVIL ? 2048 : 4096;
  const suelo = (lado, metros, y) => {
    const [d, n] = pintarSuelo(p, lado, metros), td = textura(d), tn = textura(n);
    for (const t of [td, tn]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    const mat = new THREE.MeshStandardMaterial({ map: td, emissive: 0xffffff, emissiveMap: tn, emissiveIntensity: 0, roughness: .95, envMapIntensity: .55 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(metros, metros).rotateX(-Math.PI / 2), mat);
    m.position.y = y; G.add(m); conLuz.push([mat, .95]);
  };
  suelo(maxTex, 1150, -.4);
  suelo(maxTex / 2, LADO, -1.6);
  const lejos = new THREE.Mesh(new THREE.CircleGeometry(6000, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a9a80, roughness: 1, envMapIntensity: .5 }));
  lejos.position.y = -5; G.add(lejos);

  // agua
  const pos = [], idx = [];
  for (let x = -LADO / 2, i = 0; x <= LADO / 2; x += 30, i++) { pos.push(x, 0, zRio(x) - 60, x, 0, zRio(x) + 60); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); }
  const ga = new THREE.BufferGeometry(); ga.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); ga.setIndex(idx); ga.computeVertexNormals();
  const agua = new THREE.Mesh(ga, new THREE.MeshStandardMaterial({ color: 0x55707a, roughness: .14, metalness: .4, transparent: true, opacity: .8, side: THREE.DoubleSide }));
  agua.position.y = .2; G.add(agua);

  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), E = new THREE.Vector3(), C = new THREE.Color();
  const poner = (geo, mat, lista, donde, color) => {
    if (!lista.length) return;
    const m = new THREE.InstancedMesh(geo, mat, lista.length);
    lista.forEach((e, i) => { const [x, y, z, giro, sx, sy = sx, sz = sx] = donde(e, i); m.setMatrixAt(i, M4.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, giro), E.set(sx, sy, sz))); if (color) m.setColorAt(i, color(e, i)); });
    m.frustumCulled = false; G.add(m);
  };

  // copas de árbol irregulares, con la luz suave
  const copa = (detalle) => {
    let g = new THREE.IcosahedronGeometry(1, detalle); g.deleteAttribute("uv"); g.deleteAttribute("normal"); g = mergeVertices(g, 1e-3);
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), f = 1 + .15 * Math.sin(x * 5 + z * 7) * Math.cos(y * 6) + .1 * Math.sin(x * 11 - z * 9 + y * 8); q.setXYZ(i, x * f, y * f, z * f); }
    g.computeVertexNormals(); return g;
  };
  const hoja = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .55 }), tronco = new THREE.MeshStandardMaterial({ color: 0x6b543d, roughness: 1 });
  const verde = () => C.setHSL(entre(.19, .27), entre(.25, .4), entre(.17, .27));
  const cerca = ([x, z]) => Math.hypot(x, z) < 400;
  for (const [g, l] of [[copa(MOVIL ? 1 : 2), p.arboles.filter(cerca)], [copa(1), p.arboles.filter((a) => !cerca(a))]]) poner(g, hoja, l, ([x, z, e], i) => [x, 4.6 * e, z, i, 3.4 * e, 3.6 * e, 3.4 * e], verde);
  poner(new THREE.CylinderGeometry(.2, .3, 3, 5).translate(0, 1, 0), tronco, p.arboles.filter(cerca), ([x, z]) => [x, -.4, z, 0, 1]);
  poner(copa(1), hoja, p.matas, ([x, z, e], i) => [x, .5 * e, z, i, 2.7 * e, 1.7 * e, 2.4 * e], verde);
  poner(new THREE.ConeGeometry(1.3, 11, 8).translate(0, 5.5, 0), hoja, p.cipreses, ([x, z, e], i) => [x, -.4, z, i, e], () => C.setHSL(.27, .3, entre(.12, .17)));
  // palmera: tronco fino y hojas en arco
  const hojas = [];
  for (let k = 0; k < 11; k++) {
    const g = new THREE.PlaneGeometry(.75, 3.4, 1, 4).rotateX(-Math.PI / 2).translate(0, 0, 1.7), q = g.attributes.position;
    for (let i = 0; i < q.count; i++) { const t = q.getZ(i) / 3.4; q.setY(i, (k % 2 ? 1.5 : .8) * Math.sin(t * 2.2) - 2.1 * t * t); q.setX(i, q.getX(i) * (1.15 - t)); }
    hojas.push(g.rotateY(k / 11 * Math.PI * 2));
  }
  const corona = unir(hojas); corona.computeVertexNormals();
  poner(corona.translate(0, 7.6, 0), new THREE.MeshStandardMaterial({ color: 0x5f7a3c, roughness: .9, side: THREE.DoubleSide }), p.palmas, (a, i) => [a[0], -.4, a[1], i * 1.7, .9 + (i % 5) * .06]);
  poner(new THREE.CylinderGeometry(.17, .27, 7.7, 7).translate(0, 3.85, 0), new THREE.MeshStandardMaterial({ color: 0x84705a, roughness: 1 }), p.palmas, (a, i) => [a[0], -.4, a[1], 0, .9 + (i % 5) * .06]);

  // coches
  const chapa = new THREE.MeshStandardMaterial({ roughness: .3, metalness: .3, envMapIntensity: .9 });
  poner(new THREE.BoxGeometry(4.3, .75, 1.8).translate(0, .7, 0), chapa, p.coches, (q) => [q.x, -.4, q.z, q.giro, 1], (q) => C.setHex(q.color));
  poner(new THREE.BoxGeometry(2.3, .6, 1.55).translate(.2, 1.35, 0), new THREE.MeshStandardMaterial({ color: 0x20272e, roughness: .15, metalness: .4 }), p.coches, (q) => [q.x, -.4, q.z, q.giro, 1]);

  // edificios: tres fachadas, con las ventanas siempre del mismo tamaño sea como sea el bloque
  const fachada = (tipo) => {
    const L = 512, q = L / 8, luces = Array.from({ length: 64 }, () => (al() < .27 ? elegir(["#ffd9a0", "#ffe9c8", "#ffc37a", "#dfe9ff"]) : null));
    const hueco = (c, x, y) => (tipo === 1 ? c.fillRect(x + 2, y + 5, q - 4, q - 14) : c.fillRect(x + q * .28, y + q * .24, q * .44, q * .5));
    const dia = lienzo(L, L, (c) => {
      c.fillStyle = tipo === 2 ? "#ecdccd" : "#fff"; c.fillRect(0, 0, L, L);
      if (tipo === 2) { c.fillStyle = "rgba(120,60,40,.16)"; for (let y = 0; y < L; y += 8) c.fillRect(0, y, L, 2); }
      for (let i = 0; i < 64; i++) {
        const x = (i % 8) * q, y = (i >> 3) * q, v = 45 + al() * 45;
        if (tipo !== 1) { c.fillStyle = "rgba(90,80,70,.35)"; c.fillRect(x + q * .24, y + q * .2, q * .52, q * .58); }
        c.fillStyle = tipo === 1 ? `rgb(${v + 25},${v + 55},${v + 75})` : `rgb(${v},${v + 8},${v + 18})`; hueco(c, x, y);
        if (tipo === 0 && i % 2) { c.fillStyle = "#b8b2a6"; c.fillRect(x + q * .14, y + q * .62, q * .72, q * .2); c.fillStyle = "rgba(40,40,50,.35)"; c.fillRect(x + q * .14, y + q * .82, q * .72, q * .06); }
      }
    });
    const noche = lienzo(L, L, (c) => { c.fillStyle = "#000"; c.fillRect(0, 0, L, L); luces.forEach((l, i) => { if (l) { c.fillStyle = l; hueco(c, (i % 8) * q, (i >> 3) * q); } }); });
    const mat = new THREE.MeshStandardMaterial({ map: textura(dia), emissive: 0xffffff, emissiveMap: textura(noche), emissiveIntensity: 0, roughness: tipo === 1 ? .25 : .9, metalness: tipo === 1 ? .3 : 0, envMapIntensity: .8 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <uv_vertex>", `#include <uv_vertex>
        vec3 esc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        float azar = floor(fract(sin(dot(instanceMatrix[3].xz, vec2(12.98, 78.23))) * 43758.5) * 64.0);
        vec2 uvE = vec2(uv.x * floor((abs(normal.x) > .5 ? esc.z : esc.x) / 3.2 + .5) + azar, uv.y * floor(esc.y / 3.2 + .5) + floor(azar / 8.0)) / 8.0;
        vMapUv = uvE; vEmissiveMapUv = uvE;`);
    };
    conLuz.push([mat, 1.1]);
    return mat;
  };
  const caja = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), azotea = new THREE.MeshStandardMaterial({ color: 0xcabfae, roughness: .95, envMapIntensity: .6 });
  const fach = [0, 1, 2].map(fachada), seis = (m) => [m, m, azotea, azotea, m, m];
  const enSitio = (e) => [e.x, -.4, e.z, -GIRO, e.w, e.h, e.d], suColor = (e) => C.setHex(e.color);
  p.bloques.forEach((l, t) => poner(caja, seis(fach[t]), l, enSitio, suColor));
  poner(caja, seis(fach[0]), p.casas, enSitio, suColor);
  poner(new THREE.ConeGeometry(.7071, 1, 4, 1).rotateY(Math.PI / 4).translate(0, .5, 0), new THREE.MeshStandardMaterial({ roughness: .9, envMapIntensity: .4, flatShading: true }), p.casas, (e) => [e.x, e.h - .4, e.z, -GIRO, e.w * 1.1, 2.8, e.d * 1.1], (e, i) => C.setHex(i % 3 ? 0xa9603f : 0xba774d));
  poner(caja, new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: .9, envMapIntensity: .6 }), p.remates, (e) => [e.x, e.y - .4, e.z, -GIRO, e.w, e.h, e.d]);
  for (const x of PUENTES) { const m = new THREE.Mesh(new THREE.BoxGeometry(18, 1.4, 150), new THREE.MeshStandardMaterial({ color: 0x9c9a94, roughness: .9 })); m.position.set(x, .8, zRio(x)); G.add(m); }

  // tráfico de la autovía: coches que se mueven, con faros y pilotos de noche
  const nT = p.trafico.length, tCarro = new THREE.InstancedMesh(new THREE.BoxGeometry(4.3, .75, 1.8).translate(0, .7, 0), chapa, nT), tCabina = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, .6, 1.55).translate(.2, 1.35, 0), new THREE.MeshStandardMaterial({ color: 0x20272e, roughness: .15, metalness: .4 }), nT);
  p.trafico.forEach((q, i) => tCarro.setColorAt(i, C.setHex(q.color)));
  tCarro.frustumCulled = tCabina.frustumCulled = false;
  G.add(tCarro, tCabina);
  const LARGO = 2600;
  function mover(t) {
    p.trafico.forEach((q, i) => {
      const x = ((((q.x + q.s * q.v * t + LARGO / 2) % LARGO) + LARGO) % LARGO) - LARGO / 2, z = zAutovia(x) + q.s * q.carril;
      M4.compose(P.set(x, -.4, z), Q.setFromAxisAngle(Y, Math.atan(.00032 * x) + (q.s > 0 ? Math.PI : 0)), E.set(1, 1, 1));
      tCarro.setMatrixAt(i, M4); tCabina.setMatrixAt(i, M4);
      faros.geometry.attributes.position.setXYZ(i, x + q.s * 2.6, .7, z); pilotos.geometry.attributes.position.setXYZ(i, x - q.s * 2.4, .7, z);
    });
    tCarro.instanceMatrix.needsUpdate = tCabina.instanceMatrix.needsUpdate = true;
    faros.geometry.attributes.position.needsUpdate = pilotos.geometry.attributes.position.needsUpdate = true;
  }
  // mástiles rojos con pantalla dorada
  const rojo = new THREE.MeshStandardMaterial({ color: 0x8e2a22, roughness: .5 }), dorado = new THREE.MeshStandardMaterial({ color: 0xc9a24e, roughness: .4, metalness: .5, side: THREE.DoubleSide });
  poner(new THREE.CylinderGeometry(.45, .7, 30, 10).translate(0, 15, 0), rojo, p.mastiles, ([x, z]) => [x, -.4, z, 0, 1]);
  poner(new THREE.SphereGeometry(4, 18, 8, 0, Math.PI * 2, 0, 1.1).rotateX(Math.PI - .25).translate(0, 34, 0), dorado, p.mastiles, ([x, z]) => [x, -.4, z, Math.atan2(-x, -z), 1]);

  // horizonte suave
  const cerro = (r, alto, fase) => {
    const v = [], ix = [], n = 160;
    for (let i = 0; i <= n; i++) { const g = i / n * Math.PI * 2, h = alto * (.5 + .3 * Math.sin(g * 5 + fase) + .2 * Math.sin(g * 13 + fase * 2)); v.push(Math.cos(g) * r, -12, Math.sin(g) * r, Math.cos(g) * r, Math.max(4, h), Math.sin(g) * r); if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false })); G.add(m); return m.material;
  };
  const cerros = [cerro(5200, 110, 1), cerro(4500, 60, 3.7)];

  const brillo = textura(lienzo(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fff"); g.addColorStop(.25, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }));
  const puntos = (lista, color, tam) => {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(lista, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ map: brillo, color, size: tam, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    m.visible = false; m.frustumCulled = false; G.add(m); return m;
  };
  const vacio = () => new Array(nT * 3).fill(0), faros = puntos(vacio(), 0xfff2d8, 7), pilotos = puntos(vacio(), 0xff2a18, 5);
  mover(0);
  const luces = [faros, pilotos, puntos(p.farolas, 0xffb878, 6), puntos(p.mastiles.flatMap(([x, z]) => [x, 31, z]), 0xffe0b0, 18)];
  return {
    mover,
    ponerNoche(n) {
      for (const [m, f] of conLuz) m.emissiveIntensity = n ? f : 0;
      for (const l of luces) l.visible = n;
      cerros[0].color.setHex(n ? 0x0f1730 : 0xbccbd6); cerros[1].color.setHex(n ? 0x0b1226 : 0xaebdc0);
    },
  };
}
