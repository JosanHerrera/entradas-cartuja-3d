// El palco por dentro: madera, moqueta, barra y cristalera. Se construye una vez y se coloca en el palco que abres.
// La decoración es DEMO (inventada). Va en una escena aparte para que sus lámparas no recalculen todo el estadio.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { fbm, ruido, tabla, N, lienzo, pixeles, textura, metal, acero } from "/texturas.js?v=1";
import { unir } from "/butacas.js?v=1";

export const ANCHO = 9, FONDO = 5.9, ALTO = 3.05;
export const TARIMA = 0.32;  // la segunda fila va un escalón más alta

export function crearInterior() {
  const escena = new THREE.Scene();
  const G = new THREE.Group();
  escena.add(G);
  const W = ANCHO / 2, F = FONDO, AL = ALTO, tenue = { envMapIntensity: 0.22 };
  const poner = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); G.add(m); return m; };
  const luz = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });

  const vetas = (r, g, b, k) => pixeles(512, 512, (x, y) => {
    const n = fbm(x / 512 * 24, y / 512 * 2, 24, 4), v = Math.sin((x / 512 * 10 + n * 3) * 6.283) * 0.5 + 0.5, p = ruido(x / 512 * 200, y / 512 * 6, 200);
    const l = 0.72 + 0.26 * v * k + 0.16 * n + 0.12 * p;
    return [r * l, g * l, b * l];
  });
  const mMad = new THREE.MeshStandardMaterial({ map: textura(vetas(122, 78, 46, 1)), roughness: 0.5, ...tenue });
  const mOsc = new THREE.MeshStandardMaterial({ map: textura(vetas(62, 40, 28, 0.7)), roughness: 0.38, envMapIntensity: 0.35 });
  const mSuelo = new THREE.MeshStandardMaterial({ roughness: 1, ...tenue, map: textura(pixeles(256, 256, (x, y) => {
    const v = 0.72 + 0.36 * tabla[y * N + x] + 0.16 * ruido(x / 16, y / 16, 16);
    return [74 * v, 68 * v, 66 * v];
  }), 5, 5) });
  const mTecho = new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.9, ...tenue });
  const mBlanco = new THREE.MeshStandardMaterial({ color: 0xe2e1dc, roughness: 0.7, ...tenue });
  const mMarmol = new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 0.6, envMapIntensity: 0.6, map: textura(pixeles(512, 256, (x, y) => {
    const n = fbm(x / 64, y / 64, 8, 5), v = Math.pow(1 - Math.abs(Math.sin(x / 90 + y / 60 + n * 5)), 9), b = 34 + n * 18 + v * 150;
    return [b, b * 0.98, b * 0.95];
  })) });

  // suelo, tarima y techo
  poner(new THREE.BoxGeometry(ANCHO, .12, F), mSuelo, 0, -.06, F / 2);
  poner(new THREE.BoxGeometry(ANCHO, .12, F), mTecho, 0, AL + .06, F / 2);
  poner(new THREE.BoxGeometry(ANCHO, .16, .34), mBlanco, 0, -.08, -.15);
  poner(new RoundedBoxGeometry(6.7, TARIMA, 1.5, 2, .015), mSuelo, -.95, TARIMA / 2, 3.05);
  poner(new THREE.BoxGeometry(6.7, .012, .012), luz(2.2, 1.5, .8), -.95, .3, 2.296);
  // paredes: paneles de madera a los lados y listones al fondo
  for (const s of [-1, 1]) {
    poner(new THREE.BoxGeometry(.1, AL, F), mOsc, s * (W + .05), AL / 2, F / 2);
    for (let i = 0; i < 5; i++) {
      const g = new RoundedBoxGeometry(.05, AL - .5, F / 5 - .03, 2, .012), u = g.attributes.uv;
      for (let k = 0; k < u.count; k++) u.setX(k, u.getX(k) * .5 + i * .37 + (s > 0 ? .2 : 0));
      poner(g, mMad, s * (W - .02), AL / 2, (i + .5) * F / 5);
    }
    poner(new THREE.BoxGeometry(.06, .12, F), metal, s * (W - .02), .06, F / 2);
    poner(new THREE.BoxGeometry(.03, .02, F), luz(3, 2.1, 1.2), s * (W - .06), AL - .13, F / 2);
  }
  poner(new THREE.BoxGeometry(ANCHO, AL, .1), mOsc, 0, AL / 2, F + .05);
  const listones = [];
  for (let x = -W + .06; x < W; x += .12) listones.push(new THREE.BoxGeometry(.06, AL, .05).translate(x, AL / 2, F - .02));
  poner(unir(listones), mMad, 0, 0, 0);

  // barra con mármol, cubitera, copas y botellas sin marca
  const x = W - .36, z0 = 3.35, L = 2.4, zc = z0 + L / 2;
  poner(new RoundedBoxGeometry(.62, .86, L, 2, .01), mOsc, x, .5, zc);
  poner(new RoundedBoxGeometry(.7, .045, L + .08, 2, .012), mMarmol, x - .02, .955, zc);
  poner(new THREE.BoxGeometry(.5, .08, L - .05), metal, x + .03, .04, zc);
  for (let i = 0; i < 4; i++) {
    poner(new THREE.BoxGeometry(.012, .8, .008), metal, x - .312, .5, z0 + L * i / 4 + .002);
    poner(new THREE.CylinderGeometry(.008, .008, .22, 8), acero, x - .335, .68, z0 + L * (i + .5) / 4 + (i % 2 ? -.22 : .22));
  }
  const torno = (pts) => new THREE.LatheGeometry(pts.map((a) => new THREE.Vector2(...a)), 18);
  const botella = torno([[0, 0], [.038, 0], [.04, .02], [.04, .19], [.03, .23], [.014, .265], [.014, .32], [.017, .325], [.017, .335], [0, .335]]);
  const copa = torno([[0, 0], [.032, 0], [.032, .004], [.004, .01], [.004, .09], [.02, .105], [.036, .14], [.034, .19], [.03, .21]]);
  const vCopa = new THREE.MeshPhysicalMaterial({ roughness: .03, transparent: true, opacity: .24, envMapIntensity: 1.4, side: THREE.DoubleSide, depthWrite: false });
  const vBot = [0x17321d, 0x4a2210, 0x10151c, 0x5b3a12].map((color) => new THREE.MeshPhysicalMaterial({ color, roughness: .1, clearcoat: 1 }));
  poner(new THREE.CylinderGeometry(.13, .1, .24, 28, 1, true), acero, x, 1.1, z0 + .45);
  poner(botella, vBot[0], x + .03, 1.06, z0 + .45).rotation.z = .35;
  for (let i = 0; i < 3; i++) poner(botella, vBot[i], x + .14, .978, z0 + 1.05 + i * .13);
  for (let i = 0; i < 6; i++) poner(copa, vCopa, x - .12 - (i % 2) * .1, .978, z0 + 1.65 + Math.floor(i / 2) * .12);
  for (const y of [1.65, 2.1]) {
    poner(new RoundedBoxGeometry(.24, .035, L - .2, 2, .008), mOsc, W - .17, y, zc);
    poner(new THREE.BoxGeometry(.02, .01, L - .3), luz(3.4, 2.3, 1.3), W - .07, y - .024, zc);
    for (let i = 0; i < 7; i++) poner(i % 3 ? botella : copa, i % 3 ? vBot[i % 4] : vCopa, W - .17, y + .018, z0 + .3 + i * .3);
  }
  // pantalla apagada
  poner(new RoundedBoxGeometry(.05, .85, 1.5, 2, .015), new THREE.MeshPhysicalMaterial({ color: 0x05060a, roughness: .12, clearcoat: 1, envMapIntensity: .8 }), -W + .05, 1.75, 4.3);
  // mesitas entre los sillones de la primera fila
  for (const mx of [-2.35, .85]) {
    poner(new THREE.CylinderGeometry(.17, .17, .025, 32), mMarmol, mx, .52, 1.25);
    poner(new THREE.CylinderGeometry(.015, .015, .5, 12), acero, mx, .26, 1.25);
    poner(new THREE.CylinderGeometry(.13, .14, .015, 28), acero, mx, .012, 1.25);
  }
  // cristalera abierta y barandilla de vidrio
  const vidrio = new THREE.MeshPhysicalMaterial({ color: 0xcfe4e6, roughness: .02, transparent: true, opacity: .1, envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false });
  for (const s of [-1, 1]) {
    poner(new THREE.BoxGeometry(1.1, AL - .1, .02), vidrio, s * (W - .58), AL / 2, .3);
    poner(new THREE.BoxGeometry(.055, AL, .07), metal, s * (W - 1.13), AL / 2, .3);
    poner(new THREE.BoxGeometry(.055, AL, .09), metal, s * (W - .03), AL / 2, .3);
  }
  poner(new THREE.BoxGeometry(ANCHO, .08, .12), metal, 0, AL - .04, .3);
  poner(new THREE.BoxGeometry(ANCHO, .03, .12), metal, 0, .015, .3);
  poner(new THREE.BoxGeometry(ANCHO, .85, .02), vidrio, 0, .45, -.2);
  poner(new RoundedBoxGeometry(ANCHO, .045, .06, 2, .02), acero, 0, .9, -.2);

  // focos del techo y luces
  const foco = luz(5, 4, 2.8);
  for (const z of [1.3, 3, 4.7]) for (const fx of [-3.3, -1.1, 1.1, 3.3]) {
    poner(new THREE.CylinderGeometry(.055, .055, .01, 20), foco, fx, AL - .004, z);
    poner(new THREE.TorusGeometry(.066, .012, 8, 24).rotateX(Math.PI / 2), acero, fx, AL - .003, z);
  }
  const lamparas = [];
  for (const [lx, z] of [[-2.2, 1.7], [2.2, 1.7], [-2.2, 4.3], [2.2, 4.3]]) {
    const l = new THREE.PointLight(0xffd3a0, 6.5, 8, 1.7);
    lamparas.push(l);
    l.position.set(lx, AL - .45, z);
    G.add(l);
  }
  const barra = new THREE.PointLight(0xffb878, 2.2, 2.6, 1.8);
  barra.position.set(W - .5, 1.85, 4.55);
  const fuera = new THREE.SpotLight(0xdce8ff, 28, 14, 1.05, 1, 1.4);  // lo que entra por la cristalera
  fuera.position.set(0, 2.4, -3.2);
  fuera.target.position.set(0, .3, 4);
  G.add(barra, fuera, fuera.target);

  // sombra suave bajo cada sillón
  const mancha = textura(lienzo(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 12, 64, 64, 64);
    g.addColorStop(0, "rgba(0,0,0,.85)"); g.addColorStop(.55, "rgba(0,0,0,.55)"); g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  }));
  const mMancha = new THREE.MeshBasicMaterial({ map: mancha, transparent: true, depthWrite: false });
  for (const [, , y, z, sx] of puestos()) poner(new THREE.PlaneGeometry(1.25, 1.2).rotateX(-Math.PI / 2), mMancha, sx, y + .006, z + .03);
  escena.visible = false;
  const ponerNoche = (n, concierto) => {
    vidrio.envMapIntensity = n ? 0.5 : 1.2;
    lamparas.forEach((l) => { l.intensity = n ? 8 : 6.5; });
    fuera.color.setHex(n && concierto ? 0xa58bff : 0xdce8ff);
    fuera.intensity = n ? 14 : 28;
  };
  return { escena, grupo: G, ponerNoche };
}

// Sitio de cada sillón: [fila, número, altura, distancia al cristal, lado]
export function puestos() {
  const r = [];
  for (const f of [1, 2]) for (let n = 1; n <= 4; n++) r.push([f, n, f === 1 ? 0 : TARIMA, f === 1 ? 1.3 : 3.05, -3.15 + (n - 1) * 1.6]);
  return r;
}
