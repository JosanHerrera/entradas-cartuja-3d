// Texturas y materiales dibujados por código (sin descargar imágenes): hormigón, césped, cielo, madera, cuero…
import * as THREE from "three";

let semilla = 7;
export const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
export const N = 256;
export const tabla = new Float32Array(N * N);
for (let i = 0; i < N * N; i++) tabla[i] = azar();

// Ruido suave. "p" es el periodo: así la textura encaja consigo misma al repetirse
export function ruido(x, y, p) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let u = x - xi, v = y - yi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const m = (a) => ((a % p) + p) % p, t = (a, b) => tabla[(m(b) % N) * N + (m(a) % N)];
  return (t(xi, yi) * (1 - u) + t(xi + 1, yi) * u) * (1 - v) + (t(xi, yi + 1) * (1 - u) + t(xi + 1, yi + 1) * u) * v;
}
export function fbm(x, y, p, octavas = 5) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < octavas; i++) { s += a * ruido(x * f, y * f, p * f); a *= 0.5; f *= 2; }
  return s;
}
export function lienzo(w, h, dibujar) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  dibujar(c.getContext("2d"), w, h);
  return c;
}
export function pixeles(w, h, color) {  // color(x, y) devuelve [r, g, b]
  return lienzo(w, h, (c) => {
    const d = c.createImageData(w, h);
    for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
      const r = color(x, y);
      d.data[k] = r[0]; d.data[k + 1] = r[1]; d.data[k + 2] = r[2]; d.data[k + 3] = 255;
    }
    c.putImageData(d, 0, 0);
  });
}
export function textura(c, rx = 1, ry = 1, color = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function relieve(w, altura, fuerza) {  // mapa de relieve (normales) a partir de una altura
  const h = new Float32Array(w * w);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) h[y * w + x] = altura(x, y);
  const g = (x, y) => h[((y + w) % w) * w + ((x + w) % w)];
  return pixeles(w, w, (x, y) => {
    const dx = (g(x - 1, y) - g(x + 1, y)) * fuerza, dy = (g(x, y - 1) - g(x, y + 1)) * fuerza, l = Math.hypot(dx, dy, 1);
    return [(dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255];
  });
}

// Materiales que comparten las gradas y los palcos
const horm = textura(pixeles(256, 256, (x, y) => {
  const n = fbm(x / 32, y / 32, 8, 5), q = tabla[(y % N) * N + x % N], v = 140 + n * 62 + q * 10;
  return [v, v * 0.985, v * 0.95];
}));
export const hormigon = new THREE.MeshStandardMaterial({ map: horm, roughness: 0.92, envMapIntensity: 0.55, side: THREE.DoubleSide });
export const texHormigon = horm;
export const blanco = new THREE.MeshStandardMaterial({ color: 0xe2e1dc, roughness: 0.7, envMapIntensity: 0.55, side: THREE.DoubleSide });
export const metal = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.35, metalness: 0.85 });
export const acero = new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.3, metalness: 0.95, side: THREE.DoubleSide });
