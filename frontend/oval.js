// Estadio en óvalo para elegir sector. Medidas DEMO/ESTIMADO, en anillo cerrado.
// El campo está en el centro: preferencia +z, fondo -z, gol norte -x, gol sur +x.
import * as THREE from "three";
import { hormigon, blanco, metal, acero, lienzo, textura, azar } from "/texturas.js?v=1";
import { unir, geoLejos, geoCerca, matLejos, matCerca, geoSillon, geoPatas, matSillon } from "/butacas.js?v=1";
import { crearInterior, puestos, ANCHO as ANCHO_PALCO, FONDO as FONDO_PALCO } from "/palco.js?v=3";

const RADIO_ESQUINA = 18;   // DEMO: curvatura de las esquinas del anillo
const PASILLO = 1.2;        // metros de escalera entre sectores
const SUELO_PALCO = 0.9;    // los palcos se elevan sobre la última fila para no perder campo
const ALTO_PALCO = 3.15;
// Filas por sector (las del inventario). Gol tiene una sola grada baja de 32 filas que ocupa las dos rampas
const FILAS = { baja_nueva: 16, baja_antigua: 16, media: 25, alta_inferior: 20, alta_superior: 20 };
const FILAS_GOL = { baja_nueva: 32 };
const ORDEN_ZONAS = ["preferencia", "gol_norte", "fondo", "gol_sur"];

// Contorno interior: rectángulo con esquinas redondeadas, recorrido desde la mitad de la esquina (+x, +z).
// en(s) da posición, tangente, normal hacia fuera y curvatura a "s" metros del inicio.
export function crearContorno(a, b, R = RADIO_ESQUINA) {
  const recto = 2 * (a - R), corto = 2 * (b - R), oct = (Math.PI / 4) * R;
  const tramos = [];  // [largo, tipo, cx, cz, ángulo inicial] o [largo, tipo, x, z, tx, tz]
  const arco = (cx, cz, g) => tramos.push([oct, 1, cx, cz, (g * Math.PI) / 180]);
  const linea = (l, x, z, tx, tz) => tramos.push([l, 0, x, z, tx, tz]);
  arco(a - R, b - R, 45); linea(recto, a - R, b, -1, 0); arco(-(a - R), b - R, 90);
  arco(-(a - R), b - R, 135); linea(corto, -a, b - R, 0, -1); arco(-(a - R), -(b - R), 180);
  arco(-(a - R), -(b - R), 225); linea(recto, -(a - R), -b, 1, 0); arco(a - R, -(b - R), 270);
  arco(a - R, -(b - R), 315); linea(corto, a, -(b - R), 0, 1); arco(a - R, b - R, 0);
  const inicio = [0];
  tramos.forEach((t) => inicio.push(inicio.at(-1) + t[0]));
  const total = inicio.at(-1);
  const en = (s) => {
    s = ((s % total) + total) % total;
    let i = 0;
    while (i < 11 && s >= inicio[i + 1]) i++;
    const t = tramos[i], u = s - inicio[i];
    if (t[1]) {
      const g = t[4] + u / R, c = Math.cos(g), n = Math.sin(g);
      return { x: t[2] + R * c, z: t[3] + R * n, tx: -n, tz: c, nx: c, nz: n, k: 1 / R };
    }
    return { x: t[2] + t[4] * u, z: t[3] + t[5] * u, tx: t[4], tz: t[5], nx: t[5], nz: -t[4], k: 0 };
  };
  return { en, total, limites: [0, inicio[3], inicio[6], inicio[9], total], cortes: inicio };
}

// Reparte un tramo del anillo por metros REALES a la distancia d: en las esquinas las filas de fuera son más largas
function repartir(contorno, desde, hasta, d) {
  const n = 400, s = [], l = [0];
  for (let i = 0; i <= n; i++) s.push(desde + ((hasta - desde) * i) / n);
  for (let i = 1; i <= n; i++) l.push(l[i - 1] + (s[i] - s[i - 1]) * (1 + d * contorno.en((s[i] + s[i - 1]) / 2).k));
  const largo = l[n];
  const aS = (m) => {  // de metros reales a "s"
    m = Math.min(Math.max(m, 0), largo);
    let lo = 1, hi = n;
    while (lo < hi) { const c = (lo + hi) >> 1; if (l[c] < m) lo = c + 1; else hi = c; }
    return s[lo - 1] + ((s[lo] - s[lo - 1]) * (m - l[lo - 1])) / (l[lo] - l[lo - 1]);
  };
  return { largo, aS };
}

// Barre un perfil [[distancia, altura], …] a lo largo del anillo entre sa y sb
export function barrer(contorno, perfil, sa = 0, sb = contorno.total, uvM = 4) {
  const ss = [sa];
  for (let i = 0; i < 12; i++) {
    const a = Math.max(sa, contorno.cortes[i]), b = Math.min(sb, contorno.cortes[i + 1]);
    if (b - a < 1e-6) continue;
    const curvo = contorno.en((a + b) / 2).k > 0, n = Math.max(1, Math.ceil((b - a) / (curvo ? 1.4 : 12)));
    for (let j = 1; j <= n; j++) ss.push(a + ((b - a) * j) / n);
  }
  const pts = ss.map((s) => contorno.en(Math.min(s, contorno.total - 1e-6)));
  const pos = [], uv = [], idx = [];
  let k = 0;
  for (let q = 0; q < perfil.length - 1; q++) {
    const [d0, y0] = perfil[q], [d1, y1] = perfil[q + 1], alto = Math.hypot(d1 - d0, y1 - y0);
    let largo = 0;
    pts.forEach((p, i) => {
      if (i) largo += Math.hypot(p.x + p.nx * d0 - pts[i - 1].x - pts[i - 1].nx * d0, p.z + p.nz * d0 - pts[i - 1].z - pts[i - 1].nz * d0);
      pos.push(p.x + p.nx * d0, y0, p.z + p.nz * d0, p.x + p.nx * d1, y1, p.z + p.nz * d1);
      uv.push(largo / uvM, 0, largo / uvM, alto / uvM);
      if (i < pts.length - 1) idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      k += 2;
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Sitio exacto de una butaca: fila ri de nFilas y puesto ci de n. Lo usan el decorado y los asientos que se compran
export function sitioButaca(g, ri, nFilas, ci, n) {
  const d = g.offset + (g.profundidad / nFilas) * (ri + 0.56);
  const util = g.ancho - PASILLO;
  const p = g.contorno.en(g.reparto.aS(g.m0 + PASILLO / 2 + (util * (ci + 0.5)) / n));
  const paso = (util / n) * ((1 + d * p.k) / (1 + g.medio * p.k));  // las filas de fuera de las esquinas son más anchas
  return { x: p.x + p.nx * d, y: g.h0 + ((g.h1 - g.h0) * (ri + 0.5)) / nFilas, z: p.z + p.nz * d,
    giro: Math.atan2(p.nx, p.nz), ancho: Math.min(1.6, Math.max(0.9, (paso * 0.84) / 0.45)) };
}

const COLOR_ASIENTO = { preferencia: [0.33, 0.006, 0.016], fondo: [0.33, 0.006, 0.016], gol_norte: [0.012, 0.085, 0.32], gol_sur: [0.012, 0.085, 0.32] };
const SIN_VENTA = [0.03, 0.032, 0.04];
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EJE = new THREE.Vector3(0, 1, 0), P3 = new THREE.Vector3(), E3 = new THREE.Vector3();
export const matriz = (s) => M4.compose(P3.set(s.x, s.y, s.z), Q.setFromAxisAngle(EJE, s.giro), E3.set(s.ancho, 1, 1));

// Sectores que se pueden tocar: una lámina invisible sobre las butacas, que se ilumina al señalarla
const lamina = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, visible: false });

export function construirOvalo({ sectores, CAMPO, DIST_LATERAL, DIST_GOL, ORDEN_NIVELES, NIVELES, escena }) {
  const contorno = crearContorno(CAMPO.largo / 2 + DIST_GOL, CAMPO.ancho / 2 + DIST_LATERAL);
  const grupos = {};
  for (const s of sectores) (grupos[`${s.zona}|${s.nivel}`] ??= []).push(s);
  for (const l of Object.values(grupos)) l.sort((a, b) => a.sector.localeCompare(b.sector));

  const grupo = new THREE.Group();
  escena.add(grupo);
  const mallas = [];
  const poner = (geo, mat, sombra = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = sombra; m.receiveShadow = true; grupo.add(m); return m; };

  // Rampas de cada nivel: dónde empieza (distancia y altura) y dónde acaba
  const rampa = {};
  let dist = 0, altura = 0;
  for (const n of ORDEN_NIVELES) { rampa[n] = { d: dist, prof: NIVELES[n].profundidad, h0: altura, h1: NIVELES[n].altura }; dist += NIVELES[n].profundidad; altura = NIVELES[n].altura; }
  const fuera = dist;

  const escalones = [], peldanos = [];
  ORDEN_ZONAS.forEach((zona, zi) => {
    const desde = contorno.limites[zi], hasta = contorno.limites[zi + 1], gol = zona.startsWith("gol");
    for (const nivel of ORDEN_NIVELES) {
      if (nivel === "palco") continue;
      if (gol && nivel === "baja_antigua") continue;  // en los goles la grada baja ocupa las dos rampas
      const r = { ...rampa[nivel] };
      if (gol && nivel === "baja_nueva") { r.prof += rampa.baja_antigua.prof; r.h1 = rampa.baja_antigua.h1; }
      const nf = (gol && FILAS_GOL[nivel]) || FILAS[nivel], dp = r.prof / nf, dh = (r.h1 - r.h0) / nf;
      const perfil = [[r.d, r.h0]];
      for (let f = 0; f < nf; f++) perfil.push([r.d + dp * f, r.h0 + dh * (f + 0.5)], [r.d + dp * (f + 1), r.h0 + dh * (f + 0.5)]);
      perfil.push([r.d + r.prof, r.h1]);
      escalones.push(barrer(contorno, perfil, desde, hasta, 3));

      const lista = grupos[`${zona}|${nivel}`] || [];
      const medio = r.d + r.prof / 2, reparto = repartir(contorno, desde, hasta, medio);
      const ancho = reparto.largo / Math.max(1, lista.length);
      lista.forEach((s, i) => {
        const m0 = ancho * i, sa = reparto.aS(m0), sb = reparto.aS(m0 + ancho);
        const geo = { profundidad: r.prof, h0: r.h0, h1: r.h1, sa, sb, offset: r.d, contorno, reparto, m0, ancho, medio };
        // lámina para tocar el sector
        const g0 = reparto.aS(m0 + PASILLO / 2), g1 = reparto.aS(m0 + ancho - PASILLO / 2);
        const malla = new THREE.Mesh(barrer(contorno, [[r.d + 0.1, r.h0 + 0.95], [r.d + r.prof - 0.05, r.h1 + 0.95]], g0, g1), lamina());
        const p = contorno.en((sa + sb) / 2);
        Object.assign(malla.userData, { datos: s, geo, centro: new THREE.Vector3(p.x + p.nx * medio, (r.h0 + r.h1) / 2, p.z + p.nz * medio) });
        grupo.add(malla);
        mallas.push(malla);

        // butacas del sector (mismas filas y puestos que en la base de datos)
        const inst = new THREE.InstancedMesh(geoLejos, matLejos, s.total);
        const base = Math.floor(s.total / nf), extra = s.total % nf, sitios = [], c = new THREE.Color(), rgb = COLOR_ASIENTO[zona];
        let k = 0;
        for (let f = 0; f < nf; f++) {
          const n = base + (f < extra ? 1 : 0);
          for (let ci = 0; ci < n; ci++, k++) {
            const sitio = sitioButaca(geo, f, nf, ci, n);
            sitios.push(sitio);
            inst.setMatrixAt(k, matriz(sitio));
            const v = 0.88 + azar() * 0.24;
            inst.setColorAt(k, c.setRGB(rgb[0] * v, rgb[1] * v, rgb[2] * v));
          }
        }
        inst.receiveShadow = true;
        inst.computeBoundingSphere();
        grupo.add(inst);
        malla.userData.butacas = inst;
        malla.userData.sitios = sitios;
        malla.userData.apagar = () => {  // zona sin venta: butacas en gris oscuro
          for (let j = 0; j < inst.count; j++) inst.setColorAt(j, c.setRGB(...SIN_VENTA));
          inst.instanceColor.needsUpdate = true;
        };

        // escalera entre este sector y el anterior
        const e = contorno.en(sa + 1e-4), ry = Math.atan2(e.nx, e.nz);
        for (let f = 0; f < nf; f++) {
          const d = r.d + dp * f, y = r.h0 + dh * (f + 0.5);
          peldanos.push(new THREE.BoxGeometry(1.1, dh / 2, dp * 0.5).rotateY(ry).translate(e.x + e.nx * (d - dp * 0.25), y - dh * 0.75, e.z + e.nz * (d - dp * 0.25)));
        }
      });
    }
  });
  poner(unir(escalones), hormigon);
  poner(unir(peldanos), new THREE.MeshStandardMaterial({ color: 0xcfcabb, roughness: 0.9, envMapIntensity: 0.5 }), false);

  // muretes, barandillas y remate exterior
  const franja = (perfil, mat) => poner(barrer(contorno, perfil), mat);
  const yAlta = rampa.alta_inferior.h0, dAlta = rampa.alta_inferior.d, yFin = rampa.alta_superior.h1;
  franja([[0, 0], [0, 1.1], [0.18, 1.1], [0.18, 0.2]], blanco);
  franja([[fuera, yFin - 1], [fuera, yFin + 2.2], [fuera + 1.2, yFin + 2.2], [fuera + 1.2, 0]], blanco);
  for (const [d, y] of [[dAlta + 0.05, yAlta + 0.9], [rampa.alta_superior.d + 0.05, rampa.alta_superior.h0 + 0.7]]) franja([[d, y], [d + 0.05, y + 0.05], [d + 0.1, y]], acero);

  // ---------- Fila de palcos ----------
  const D = rampa.palco.d, Y = rampa.palco.h0 + SUELO_PALCO, TECHO = Y + ALTO_PALCO, P = rampa.palco.prof;
  franja([[D, Y - 1.4], [D - 0.5, Y - 0.75], [D - 0.5, Y], [D + 0.4, Y]], blanco);
  franja([[D + P + 0.5, TECHO], [D - 0.1, TECHO], [D - 0.1, TECHO + 0.2], [D + P, yAlta]], blanco);
  franja([[D + P + 0.5, Y - 0.05], [D + P + 0.5, TECHO]], blanco);
  const cuadro = textura(lienzo(512, 192, (c, w, h) => {  // el interior visto desde lejos
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#e9c79a"); g.addColorStop(0.35, "#a87a4e"); g.addColorStop(1, "#3a261a");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(30,15,5,.18)"; for (let i = 0; i < w; i += 14) c.fillRect(i, 0, 3, h);
    for (let i = 0; i < 4; i++) {
      const r = c.createRadialGradient(64 + i * 128, 0, 4, 64 + i * 128, 0, 100);
      r.addColorStop(0, "rgba(255,236,200,.9)"); r.addColorStop(1, "rgba(255,220,170,0)");
      c.fillStyle = r; c.fillRect(0, 0, w, h);
    }
    c.fillStyle = "#1d120d"; for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(50 + i * 92, 118, 62, 80, 12); c.fill(); }
  }));
  const mFondo = new THREE.MeshStandardMaterial({ map: cuadro, emissive: 0xffffff, emissiveMap: cuadro, emissiveIntensity: 0.4, roughness: 0.9, envMapIntensity: 0.2 });
  const mCristal = new THREE.MeshPhysicalMaterial({ color: 0x9fb6c4, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.24, envMapIntensity: 1.2, depthWrite: false, side: THREE.DoubleSide });
  const marcos = [], pilares = [];
  ORDEN_ZONAS.forEach((zona, zi) => {
    const palcos = grupos[`${zona}|palco`] || [];
    if (!palcos.length) return;
    const reparto = repartir(contorno, contorno.limites[zi], contorno.limites[zi + 1], D), ancho = reparto.largo / palcos.length;
    palcos.forEach((s, i) => {
      const p = contorno.en(reparto.aS(ancho * (i + 0.5)));
      const local = new THREE.Group();  // x = a lo largo, z = hacia dentro del palco
      local.position.set(p.x + p.nx * (D + 0.1), Y, p.z + p.nz * (D + 0.1));
      local.rotation.y = Math.atan2(p.nx, p.nz);
      local.updateMatrixWorld();
      grupo.add(local);
      const W = ANCHO_PALCO / 2;
      const vista = new THREE.Group();  // lo que se ve desde lejos; se oculta al entrar
      local.add(vista);
      const fondo = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO_PALCO, ALTO_PALCO).rotateY(Math.PI), mFondo);
      fondo.position.set(0, ALTO_PALCO / 2, 3.4);
      const cristal = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO_PALCO, ALTO_PALCO), mCristal);
      cristal.position.set(0, ALTO_PALCO / 2, 0.3);
      vista.add(fondo, cristal);
      for (let j = 0; j <= 4; j++) marcos.push(new THREE.BoxGeometry(0.07, ALTO_PALCO, 0.1).translate(-W + (ANCHO_PALCO * j) / 4, ALTO_PALCO / 2, 0.3).applyMatrix4(local.matrixWorld));
      vista.userData.sinMarcos = marcos.length;
      // pilares blancos a los dos lados, hasta el palco vecino
      const pilar = Math.max(0.3, (ancho * (1 + 3 / 40) - ANCHO_PALCO) / 2);
      for (const l of [-1, 1]) pilares.push(new THREE.BoxGeometry(pilar, ALTO_PALCO, P - 0.6).translate(l * (W + 0.12 + pilar / 2), ALTO_PALCO / 2, (P - 0.6) / 2 + 0.1).applyMatrix4(local.matrixWorld));
      // lámina para tocar el palco
      const malla = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO_PALCO, ALTO_PALCO), lamina());
      malla.position.set(0, ALTO_PALCO / 2, 0.05);
      local.add(malla);
      Object.assign(malla.userData, { datos: s, local, vista, geo: { palco: true, local },
        centro: new THREE.Vector3(0, 1.1, 2).applyMatrix4(local.matrixWorld), apagar: () => { fondo.material = apagado; } });
      mallas.push(malla);
    });
  });
  const apagado = new THREE.MeshStandardMaterial({ color: 0x15171d, roughness: 0.9 });
  // Los marcos de cada palco se dibujan aparte para poder quitarlos al entrar
  mallas.filter((m) => m.userData.vista).forEach((m, i) => {
    const marco = new THREE.Mesh(unir(marcos.slice(i * 5, i * 5 + 5)), metal);
    grupo.add(marco);
    m.userData.marco = marco;
  });
  poner(unir(pilares), blanco);

  // ---------- Palco abierto ----------
  let interior = null, abierto = null, noche = false, concierto = false;
  function ponerNoche(n, esConcierto) {
    noche = n; concierto = esConcierto;
    mFondo.emissiveIntensity = n ? 0.8 : 0.4;
    escenaPalco.environment = escena.environment;
    interior?.ponerNoche(n, concierto);
  }
  const escenaPalco = new THREE.Scene();  // contenedor: el interior real se crea la primera vez
  function abrirPalco(malla) {
    cerrarPalco();
    if (!interior) { interior = crearInterior(); interior.ponerNoche(noche, concierto); escenaPalco.add(interior.escena); }
    escenaPalco.environment = escena.environment;
    interior.grupo.position.copy(malla.userData.local.position);
    interior.grupo.position.y += 0.03;  // un pelo por encima del forjado, para que no parpadeen
    interior.grupo.rotation.copy(malla.userData.local.rotation);
    interior.escena.visible = true;
    malla.userData.vista.visible = malla.userData.marco.visible = false;
    abierto = malla;
  }
  function cerrarPalco() {
    if (!abierto) return;
    interior.escena.visible = false;
    abierto.userData.vista.visible = abierto.userData.marco.visible = true;
    abierto = null;
  }

  // ---------- Butacas con detalle cerca de los ojos ----------
  let cerca = null, tapadas = [];
  function detalleDesde(ojos, todas = mallas, radio = 20) {
    quitarDetalle();
    const lista = [];
    for (const m of todas) {
      if (!m.userData.sitios || m.userData.centro.distanceTo(ojos) > radio + 28) continue;
      m.userData.sitios.forEach((s, i) => {
        const d = Math.hypot(s.x - ojos.x, s.y - ojos.y, s.z - ojos.z);
        if (d < radio) lista.push([m.userData.butacas, i, s, d]);
      });
    }
    if (!lista.length) return;
    cerca = new THREE.InstancedMesh(geoCerca, matCerca, lista.length);
    const c = new THREE.Color(), nada = new THREE.Matrix4().makeScale(0, 0, 0);
    lista.forEach(([inst, i, s, d], k) => {
      cerca.setMatrixAt(k, d < 1.25 ? nada : matriz(s));  // la tuya no se dibuja: estás sentado en ella
      inst.getColorAt(i, c);
      cerca.setColorAt(k, c);
      inst.setMatrixAt(i, nada);
      inst.instanceMatrix.needsUpdate = true;
      tapadas.push([inst, i, s]);
    });
    cerca.castShadow = cerca.receiveShadow = true;
    cerca.frustumCulled = false;
    grupo.add(cerca);
  }
  function quitarDetalle() {
    if (cerca) { grupo.remove(cerca); cerca.dispose(); cerca = null; }
    for (const [inst, i, s] of tapadas) { inst.setMatrixAt(i, matriz(s)); inst.instanceMatrix.needsUpdate = true; }
    tapadas = [];
  }

  return { grupo, mallas, escenaPalco, ponerNoche, abrirPalco, cerrarPalco, detalleDesde, quitarDetalle };
}

// Asientos que se pueden comprar de un sector abierto, con la misma forma y sitio que los del estadio
export function crearAsientos(malla, asientos) {
  const g = malla.userData.geo, orden = [];
  let inst, k = 0;
  if (g.palco) {
    inst = new THREE.InstancedMesh(geoSillon, matSillon(), asientos.length);
    const patas = new THREE.InstancedMesh(geoPatas, acero, asientos.length);
    const donde = new Map(puestos().map(([f, n, y, z, x]) => [`${f}-${n}`, [x, y, z]]));
    const m = new THREE.Matrix4();
    for (const a of asientos) {
      const [x, y, z] = donde.get(`${a.fila}-${a.numero}`) || [0, 0, 1.3];
      m.makeTranslation(x, y, z).premultiply(g.local.matrixWorld);
      inst.setMatrixAt(k, m);
      patas.setMatrixAt(k, m);
      orden[k++] = a;
    }
    patas.raycast = () => {};
    inst.add(patas);
  } else {
    const filas = {};
    for (const a of asientos) (filas[a.fila] ??= []).push(a);
    const nums = Object.keys(filas).map(Number).sort((a, b) => a - b);
    inst = new THREE.InstancedMesh(geoCerca, matCerca, asientos.length);
    nums.forEach((f, ri) => {
      const l = filas[f].sort((a, b) => a.numero - b.numero);
      l.forEach((a, ci) => { inst.setMatrixAt(k, matriz(sitioButaca(g, ri, nums.length, ci, l.length))); orden[k++] = a; });
    });
  }
  inst.castShadow = inst.receiveShadow = true;
  inst.userData.asientos = orden;
  return inst;
}
