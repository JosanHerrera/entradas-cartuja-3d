// Las butacas: la de grada (con detalle de cerca y simple de lejos) y el sillón de cuero de los palcos.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { tabla, N, ruido, relieve, textura } from "/texturas.js?v=1";

// Une piezas aunque unas lleven índice y otras no
export function unir(piezas) {
  return mergeGeometries(piezas.map((p) => {
    const g = p.index ? p.toNonIndexed() : p;
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
    return g;
  }));
}

// Concha curva: base y respaldo. El asiento mira hacia -z y mide 45 cm de ancho
function concha(nu, perfil, grosor) {
  const pos = [], idx = [], uv = [], nf = perfil.length;
  const cara = (o) => {
    const b = pos.length / 3, w = nu + 1;
    perfil.forEach(([z, y], i) => {
      const k = i / (nf - 1), ancho = 0.225 * (k < 0.1 ? 0.92 : k > 0.92 ? 0.86 : 1), base = k < 0.5;
      for (let j = 0; j <= nu; j++) {
        const u = j / nu * 2 - 1, c = u * u * 0.035;
        pos.push(u * ancho, y + (base ? c - o : 0), z + (base ? 0 : o - c)); uv.push(j / nu, k);
      }
    });
    for (let i = 0; i < nf - 1; i++) for (let j = 0; j < nu; j++) {
      const a = b + i * w + j;
      if (o) idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); else idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  };
  cara(0);
  if (grosor) cara(grosor);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const PERFIL = [[-.21, .40], [-.20, .425], [-.12, .415], [0, .405], [.13, .41], [.19, .44], [.215, .52], [.235, .66], [.255, .79], [.26, .815]];
export const geoLejos = concha(1, [PERFIL[1], PERFIL[4], PERFIL[5], PERFIL[9]], 0).scale(1, 1.04, 1.15);
export const geoCerca = unir([concha(8, PERFIL, 0.028),
  new RoundedBoxGeometry(0.07, 0.36, 0.09, 1, 0.02).translate(0, 0.2, 0.1),
  new RoundedBoxGeometry(0.4, 0.03, 0.12, 1, 0.01).translate(0, 0.385, 0.08)]);
export const matLejos = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.35, side: THREE.DoubleSide });
export const matCerca = new THREE.MeshStandardMaterial({ roughness: 0.5, envMapIntensity: 0.5, side: THREE.DoubleSide });

// ---------- Sillón de cuero ----------
function cojin(w, h, d, r, bulto) {
  const g = new RoundedBoxGeometry(w, h, d, 6, r), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / w * 2, y = p.getY(i) / h * 2, z = p.getZ(i) / d * 2;
    p.setY(i, p.getY(i) + Math.sign(y) * bulto * Math.max(0, (1 - x * x) * (1 - z * z)) * Math.abs(y));
    p.setZ(i, p.getZ(i) + Math.sign(z) * bulto * Math.max(0, (1 - x * x) * (1 - y * y)) * Math.abs(z));
  }
  g.computeVertexNormals();
  return g;
}
export const geoSillon = unir([
  cojin(.60, .17, .60, .06, .035).translate(0, .42, -.05),                                   // asiento
  new RoundedBoxGeometry(.80, .22, .74, 4, .04).translate(0, .25, 0),                        // base
  cojin(.62, .62, .17, .07, .035).rotateX(.16).translate(0, .76, .27),                       // respaldo
  new RoundedBoxGeometry(.76, .74, .12, 5, .05).rotateX(.14).translate(0, .62, .37),         // trasera
  cojin(.50, .17, .13, .06, .02).rotateX(.16).translate(0, 1.03, .30),                       // reposacabezas
  cojin(.13, .40, .72, .055, .012).translate(-.36, .42, -.01), cojin(.13, .40, .72, .055, .012).translate(.36, .42, -.01),
]);
export const geoPatas = unir([-1, 1].flatMap((s) => [-1, 1].map((q) => new THREE.CylinderGeometry(.018, .014, .14, 10).translate(s * .33, .07, q * .3))));
let cuero = null;
export function matSillon() {  // se crea la primera vez que se abre un palco
  if (cuero) return cuero;
  const mapa = relieve(256, (x, y) => {
    let m = 9;
    const u = x / 256 * 26, v = y / 256 * 26;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
      const i = (Math.floor(u) + a + 26) % 26, j = (Math.floor(v) + b + 26) % 26;
      const dx = Math.floor(u) + a + tabla[j * N + i] - u, dy = Math.floor(v) + b + tabla[(j + 90) * N + i] - v;
      m = Math.min(m, dx * dx + dy * dy);
    }
    return -Math.sqrt(m) + 0.3 * ruido(x / 32, y / 32, 8);
  }, 0.9);
  cuero = new THREE.MeshPhysicalMaterial({ roughness: 0.46, normalMap: textura(mapa, 2, 2, false),
    normalScale: new THREE.Vector2(0.45, 0.45), clearcoat: 0.18, clearcoatRoughness: 0.45, envMapIntensity: 0.4 });
  return cuero;
}
