// Estadio en óvalo para elegir sector. Mismas medidas que antes (DEMO/ESTIMADO), pero en anillo cerrado.
// El campo sigue en el centro y cada zona en el mismo lado: preferencia +z, fondo -z, gol norte -x, gol sur +x.
import * as THREE from "three";

const RADIO_ESQUINA = 18;       // DEMO: curvatura de las esquinas del anillo
const HUECO = 0.6;              // pasillo entre sectores
const PALCO_PROF = 6;         // DEMO: fondo de la fila de palcos
const PALCO_ALTO = 6;         // DEMO: altura de la fila de palcos
const SEGMENTO_ARCO = 1.0;      // metros entre puntos al muestrear una esquina

// Contorno interior del anillo (rectángulo con esquinas redondeadas), recorrido a la izquierda
// empezando en la mitad de la esquina (+x,+z). Devuelve posición, tangente, normal y curvatura a cualquier distancia s.
export function crearContorno(a, b, R = RADIO_ESQUINA) {
  const pts = [];
  const curva = [];     // 1/R en los tramos de esquina, 0 en los rectos
  const fronteras = []; // índices donde cambia de zona
  const arco = (cx, cz, g0, g1, seguir = false) => {
    const n = Math.max(2, Math.ceil(((Math.abs(g1 - g0) * Math.PI) / 180) * R / SEGMENTO_ARCO));
    for (let i = seguir ? 1 : 0; i <= n; i++) {
      const g = ((g0 + ((g1 - g0) * i) / n) * Math.PI) / 180;
      pts.push({ x: cx + R * Math.cos(g), z: cz + R * Math.sin(g) });
      curva.push(i === 0 ? 0 : 1 / R);
    }
  };
  const c1 = [a - R, b - R], c2 = [-(a - R), b - R], c3 = [-(a - R), -(b - R)], c4 = [a - R, -(b - R)];
  arco(...c1, 45, 90);
  arco(...c2, 90, 135); fronteras.push(pts.length - 1);
  arco(...c2, 135, 180, true);
  arco(...c3, 180, 225); fronteras.push(pts.length - 1);
  arco(...c3, 225, 270, true);
  arco(...c4, 270, 315); fronteras.push(pts.length - 1);
  arco(...c4, 315, 360, true);
  arco(...c1, 0, 45);
  const acum = [0];
  for (let i = 1; i < pts.length; i++) acum.push(acum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const total = acum[acum.length - 1];
  const en = (s) => {
    s = Math.min(Math.max(s, 0), total);
    let lo = 1, hi = pts.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (acum[m] < s) lo = m + 1; else hi = m; }
    const i = lo, p0 = pts[i - 1], p1 = pts[i];
    const largo = acum[i] - acum[i - 1] || 1;
    const u = (s - acum[i - 1]) / largo;
    const tx = (p1.x - p0.x) / largo, tz = (p1.z - p0.z) / largo;
    return { x: p0.x + (p1.x - p0.x) * u, z: p0.z + (p1.z - p0.z) * u, tx, tz, nx: tz, nz: -tx, k: curva[i] };
  };
  const limites = [0, acum[fronteras[0]], acum[fronteras[1]], acum[fronteras[2]], total];
  return { en, total, limites };
}

// Tramo de la zona en el anillo: [desde, hasta] en metros
const ORDEN_ZONAS = ["preferencia", "gol_norte", "fondo", "gol_sur"];

// true = estadio en gris y color de zona solo al señalar; false = colores de zona siempre
const MODO_GRIS = false;

function mallaSector(contorno, sa, sb, offset, prof, h0, h1) {
  const n = Math.max(2, Math.ceil((sb - sa) / 3));
  const A = [], B = [], C = [], D = [];
  for (let j = 0; j <= n; j++) {
    const p = contorno.en(sa + ((sb - sa) * j) / n);
    const ix = p.x + p.nx * offset, iz = p.z + p.nz * offset;
    const ox = p.x + p.nx * (offset + prof), oz = p.z + p.nz * (offset + prof);
    A.push([ix, 0, iz]); B.push([ox, 0, oz]); C.push([ox, h1, oz]); D.push([ix, h0, iz]);
  }
  const pos = [], idx = [], uvs = [];
  const BALDOSA = 1.2;                // metros por baldosa de la textura de asientos
  const largoAcum = [0];
  for (let j = 1; j <= n; j++) largoAcum.push(largoAcum[j - 1] + Math.hypot(A[j][0] - A[j - 1][0], A[j][2] - A[j - 1][2]));
  const tira = (P, Q, vP, vQ) => {    // una cara larga entre dos líneas de puntos
    const base = pos.length / 3;
    for (let j = 0; j <= n; j++) { pos.push(...P[j]); uvs.push(largoAcum[j] / BALDOSA, vP / BALDOSA); }
    for (let j = 0; j <= n; j++) { pos.push(...Q[j]); uvs.push(largoAcum[j] / BALDOSA, vQ / BALDOSA); }
    for (let j = 0; j < n; j++) {
      idx.push(base + j, base + j + 1, base + n + 1 + j, base + j + 1, base + n + 2 + j, base + n + 1 + j);
    }
  };
  tira(B, C, 0, h1);        // parte de atrás
  tira(C, D, prof, 0);      // la rampa donde se sientan
  tira(D, A, h0, 0);        // frente
  for (const j of [0, n]) {           // los dos lados
    const base = pos.length / 3;
    pos.push(...A[j], ...B[j], ...C[j], ...D[j]);
    uvs.push(0, 0, 0, 0, 0, 0, 0, 0);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// Textura de asientos: puntos de luz sobre fondo oscuro (una baldosa = un asiento)
function texturaAsientos() {
  const l = document.createElement("canvas");
  l.width = l.height = 64;
  const c = l.getContext("2d");
  c.fillStyle = "#3a3f55";
  c.fillRect(0, 0, 64, 64);
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.roundRect(14, 18, 36, 28, 9);
  c.fill();
  const t = new THREE.CanvasTexture(l);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}


// Franja vertical que sigue el contorno (a una distancia d del borde del campo), entre alturas y0 e y1
function franjaVertical(contorno, sa, sb, d, y0, y1) {
  const n = Math.max(1, Math.ceil((sb - sa) / 1.5));
  const pos = [], idx = [], uv = [];
  for (let j = 0; j <= n; j++) {
    const p = contorno.en(sa + ((sb - sa) * j) / n);
    const x = p.x + p.nx * d, z = p.z + p.nz * d;
    pos.push(x, y0, z, x, y1, z);
    uv.push(j / n, 0, j / n, 1);
  }
  for (let j = 0; j < n; j++) { const a = 2 * j; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// Franja horizontal (suelo o techo) entre dos distancias d0 y d1, a altura y
function franjaHorizontal(contorno, sa, sb, d0, d1, y) {
  const n = Math.max(1, Math.ceil((sb - sa) / 1.5));
  const pos = [], idx = [];
  for (let j = 0; j <= n; j++) {
    const p = contorno.en(sa + ((sb - sa) * j) / n);
    pos.push(p.x + p.nx * d0, y, p.z + p.nz * d0, p.x + p.nx * d1, y, p.z + p.nz * d1);
  }
  for (let j = 0; j < n; j++) { const a = 2 * j; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Interior cálido del palco: degradado de luz ámbar (más claro arriba) con estantes
function texturaPalco() {
  const l = document.createElement("canvas");
  l.width = 64; l.height = 128;
  const c = l.getContext("2d");
  const g = c.createLinearGradient(0, 0, 0, 128);   // arriba = v 1
  g.addColorStop(0, "#d4d9e4"); g.addColorStop(0.5, "#c2c8d6"); g.addColorStop(1, "#6b7388");
  c.fillStyle = g; c.fillRect(0, 0, 64, 128);
  c.fillStyle = "rgba(60,70,90,0.45)";
  c.fillRect(0, 70, 64, 4);
  c.fillRect(0, 96, 64, 3);
  const t = new THREE.CanvasTexture(l);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Fila de palcos con cristaleras: una cabina de cristal por tramo, con luz cálida y un sofá al fondo.
// "tramos" son pares [sa, sb] a lo largo del contorno. Devuelve el cristal delantero de cada cabina
// (si "clicables" es true, cada cristal lleva su propio material para poder resaltarlo).
function construirPalcos(grupo, contorno, tramos, d0, y0, mats, clicables) {
  const d1 = d0 + PALCO_PROF, y1 = y0 + PALCO_ALTO;
  const lineas = [];
  const linea = (a, b) => lineas.push(a, b);
  const cristales = [];
  for (const [sa, sb] of tramos) {
    const ancho = sb - sa;
    // cristal delantero, pared cálida del fondo, suelo y techo
    const cristal = new THREE.Mesh(franjaVertical(contorno, sa, sb, d0, y0, y1), clicables ? mats.cristal.clone() : mats.cristal);
    grupo.add(cristal);
    cristales.push(cristal);
    grupo.add(new THREE.Mesh(franjaVertical(contorno, sa, sb, d1 - 0.6, y0, y1), mats.pared));
    grupo.add(new THREE.Mesh(franjaHorizontal(contorno, sa, sb, d0, d1, y0 + 0.05), mats.suelo));
    grupo.add(new THREE.Mesh(franjaHorizontal(contorno, sa, sb, d0, d1, y1), mats.techo));
    grupo.add(new THREE.Mesh(franjaHorizontal(contorno, sa, sb, d0 + 0.3, d1 - 0.5, y1 - 0.08), mats.lampara));
    // tabiques oscuros a ambos lados de la cabina (se ve claramente cada palco)
    for (const sx of [sa, sb]) {
      const p = contorno.en(sx);
      const q = (d, y) => [p.x + p.nx * d, y, p.z + p.nz * d];
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([...q(d0, y0), ...q(d1, y0), ...q(d1, y1), ...q(d0, y1)], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.computeVertexNormals();
      grupo.add(new THREE.Mesh(g, mats.tabique));
    }
    // marcos: contorno del cristal, travesaño y montantes
    const pts = (d, y) => {
      const m = Math.max(1, Math.ceil((sb - sa) / 1.5));
      const r = [];
      for (let j = 0; j <= m; j++) { const p = contorno.en(sa + ((sb - sa) * j) / m); r.push(new THREE.Vector3(p.x + p.nx * d, y, p.z + p.nz * d)); }
      return r;
    };
    for (const y of [y0 + 0.05, y0 + PALCO_ALTO * 0.62, y1]) {
      const r = pts(d0, y);
      for (let j = 0; j < r.length - 1; j++) linea(r[j], r[j + 1]);
    }
    for (const s of [sa, sb]) {
      const p = contorno.en(s);
      linea(new THREE.Vector3(p.x + p.nx * d0, y0, p.z + p.nz * d0), new THREE.Vector3(p.x + p.nx * d0, y1, p.z + p.nz * d0));
    }
    // sofá contra la pared del fondo, orientado al campo (delante quedan los 8 asientos)
    const c = contorno.en((sa + sb) / 2);
    const sofa = new THREE.Mesh(new THREE.BoxGeometry(Math.min(ancho * 0.7, 4.2), 0.9, 1.0), mats.sofa);
    sofa.position.set(c.x + c.nx * (d1 - 1.25), y0 + 0.5, c.z + c.nz * (d1 - 1.25));
    sofa.rotation.y = Math.atan2(-c.tz, c.tx);
    grupo.add(sofa);
  }
  const lg = new THREE.BufferGeometry().setFromPoints(lineas);
  grupo.add(new THREE.LineSegments(lg, mats.marco));
  return cristales;
}

export function construirOvalo({ sectores, CAMPO, DIST_LATERAL, DIST_GOL, ORDEN_NIVELES, NIVELES, ZONAS, escena }) {
  const contorno = crearContorno(CAMPO.largo / 2 + DIST_GOL, CAMPO.ancho / 2 + DIST_LATERAL);
  const grupos = {};
  for (const s of sectores) (grupos[`${s.zona}|${s.nivel}`] ??= []).push(s);

  const grupo = new THREE.Group();
  escena.add(grupo);
  const puntos = texturaAsientos();
  const mallas = [];
  const lineasMat = new THREE.LineBasicMaterial({ color: 0x6ff3ff, transparent: true, opacity: 0.85 });
  const mats = {
    cristal: new THREE.MeshStandardMaterial({ color: 0x2f5f8a, emissive: 0x041224, transparent: true, opacity: 0.16, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, depthWrite: false }),
    pared: new THREE.MeshBasicMaterial({ map: texturaPalco(), color: 0x6c7484, side: THREE.DoubleSide }),
    suelo: new THREE.MeshStandardMaterial({ color: 0x1a1226, roughness: 0.5, side: THREE.DoubleSide }),
    techo: new THREE.MeshStandardMaterial({ color: 0x1c3358, emissive: 0x0a1a33, roughness: 0.5, side: THREE.DoubleSide }),
    lampara: new THREE.MeshBasicMaterial({ color: 0x6a7182, side: THREE.DoubleSide }),
    sofa: new THREE.MeshStandardMaterial({ color: 0x6b1e30, emissive: 0x2a0a14, roughness: 0.7 }),
    mesa: new THREE.MeshStandardMaterial({ color: 0xffc27a, emissive: 0x8a5a20, roughness: 0.4 }),
    marco: new THREE.LineBasicMaterial({ color: 0x8fb0c8, transparent: true, opacity: 0.3 }),
    tabique: new THREE.MeshStandardMaterial({ color: 0x0c1730, roughness: 0.6, side: THREE.DoubleSide }),
  };

  ORDEN_ZONAS.forEach((zona, zi) => {
    const desde = contorno.limites[zi], hasta = contorno.limites[zi + 1];
    let offset = 0;
    let alturaPrevia = 0;
    for (const nivel of ORDEN_NIVELES) {
      const dim = NIVELES[nivel];
      const h0 = alturaPrevia, h1 = dim.altura;
      alturaPrevia = h1;
      if (nivel === "palco") {
        // Fila de cabinas de cristal. Si el servidor trae palcos, cada cabina es un sector que se puede elegir.
        const palcos = (grupos[`${zona}|palco`] || []).sort((a, b) => a.sector.localeCompare(b.sector));
        const largo = hasta - desde - HUECO;
        const n = palcos.length || Math.max(2, Math.round(largo / 7));
        const ancho = largo / n;
        const tramos = Array.from({ length: n }, (_, i) => [desde + HUECO / 2 + ancho * i, desde + HUECO / 2 + ancho * (i + 1)]);
        const cristales = construirPalcos(grupo, contorno, tramos, offset, h0, mats, palcos.length > 0);
        palcos.forEach((s, i) => {
          const malla = cristales[i];
          const [sa, sb] = tramos[i];
          malla.userData.datos = s;
          malla.userData.emisivoBase = malla.material.emissive.clone();
          malla.userData.opacidadBase = malla.material.opacity;
          // los 8 asientos van dentro de la cabina: 2 filas, la de atrás un poco más alta
          malla.userData.geo = { profundidad: 3.4, h0: h0 + 0.05, h1: h0 + 0.5, sa, sb, offset: offset + 0.9, contorno };
          const p = contorno.en((sa + sb) / 2);
          malla.userData.centro = new THREE.Vector3(
            p.x + p.nx * (offset + dim.profundidad / 2), (h0 + h1) / 2 - 1.5, p.z + p.nz * (offset + dim.profundidad / 2));
          mallas.push(malla);
        });
        offset += dim.profundidad;
        continue;
      }
      const lista = grupos[`${zona}|${nivel}`];
      if (!lista) {
        // Esta zona no tiene este nivel: se rellena con hormigón para que el anillo quede cerrado
        const g = mallaSector(contorno, desde + HUECO / 2, hasta - HUECO / 2, offset, dim.profundidad, h0, h1);
        const colorZona = new THREE.Color(ZONAS[zona].color);
        grupo.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({
          color: colorZona.clone().multiplyScalar(0.12), emissive: colorZona.clone().multiplyScalar(0.05),
          roughness: 0.8, side: THREE.DoubleSide })));
        grupo.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), lineasMat));
        offset += dim.profundidad;
        continue;
      }
      lista.sort((a, b) => a.sector.localeCompare(b.sector));
      const color = new THREE.Color(ZONAS[zona].color).multiplyScalar(dim.tono);
      const ancho = (hasta - desde) / lista.length;
      lista.forEach((s, i) => {
        const sa = desde + ancho * i + HUECO / 2, sb = desde + ancho * (i + 1) - HUECO / 2;
        const geo = mallaSector(contorno, sa, sb, offset, dim.profundidad, h0, h1);
        const material = new THREE.MeshStandardMaterial({
          color: color.clone().multiplyScalar(0.8), map: puntos,
          emissive: color.clone().multiplyScalar(0.55), emissiveMap: puntos,
          roughness: 0.6, metalness: 0.15, side: THREE.DoubleSide,
        });
        const malla = new THREE.Mesh(geo, material);
        malla.userData.datos = s;
        // PRUEBA: todo el estadio en gris; el color de la zona aparece al señalar o elegir el sector
        malla.userData.colorZona = material.color.clone();
        malla.userData.emisivoZona = material.emissive.clone();
        if (MODO_GRIS) {
          material.color.setHex(0xaab0c4).multiplyScalar(0.8 * dim.tono);
          material.emissive.setHex(0xaab0c4).multiplyScalar(0.5 * dim.tono);
        }
        malla.userData.emisivoBase = material.emissive.clone();
        malla.userData.colorBase = material.color.clone();
        malla.userData.geo = { profundidad: dim.profundidad, h0, h1, sa, sb, offset, contorno };
        // centro del sector (para colocar la cámara)
        const p = contorno.en((sa + sb) / 2);
        malla.userData.centro = new THREE.Vector3(
          p.x + p.nx * (offset + dim.profundidad / 2), (h0 + h1) / 2, p.z + p.nz * (offset + dim.profundidad / 2));
        grupo.add(malla);
        const borde = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), lineasMat);
        grupo.add(borde);
        mallas.push(malla);
      });
      offset += dim.profundidad;
    }
  });
  return { grupo, mallas };
}
