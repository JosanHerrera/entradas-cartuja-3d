// Pista de concierto: sectores sobre el césped, con asientos numerados.
// Todo el dibujo es DEMO (medidas inventadas). Los datos (sectores, precios, asientos) vienen de la API.
import * as THREE from "three";

export const COLOR_PISTA = 0xb98aff;  // color de la pista en tarjetas y entradas

// Zona de la pista (metros): deja libre el frente del escenario, que está en el lado de Gol Norte (-x)
const AREA = { x0: -44, x1: 48, z0: -30, z1: 30 };
const HUECO = 1.4;  // pasillo entre sectores
// PIS-A..PIS-F: 3 columnas (del escenario hacia el fondo) x 2 filas de sectores
const REJILLA = { A: [0, 0], B: [1, 0], C: [2, 0], D: [0, 1], E: [1, 1], F: [2, 1] };
const COLUMNAS = 3, FILAS_SECTOR = 2;

function etiqueta(texto) {
  const lienzo = document.createElement("canvas");
  lienzo.width = 256; lienzo.height = 128;
  const c = lienzo.getContext("2d");
  c.font = "700 84px 'Public Sans', system-ui, sans-serif";
  c.textAlign = "center"; c.textBaseline = "middle";
  c.fillStyle = "rgba(15,20,51,.55)"; c.beginPath(); c.roundRect(28, 14, 200, 100, 28); c.fill();
  c.fillStyle = "#ffffff"; c.fillText(texto, 128, 66);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(lienzo), transparent: true }));
  sprite.scale.set(6.5, 3.2, 1);
  return sprite;
}

export function construirPista({ sectores, escena }) {
  const grupo = new THREE.Group();
  escena.add(grupo);
  const lineas = new THREE.LineBasicMaterial({ color: 0xd9c4ff, transparent: true, opacity: 0.9 });
  const ancho = (AREA.x1 - AREA.x0 - HUECO * (COLUMNAS - 1)) / COLUMNAS;
  const fondo = (AREA.z1 - AREA.z0 - HUECO * (FILAS_SECTOR - 1)) / FILAS_SECTOR;
  const mallas = [];
  for (const s of sectores) {
    const pos = REJILLA[String(s.sector).split("-").pop()];
    if (!pos) continue;
    const x0 = AREA.x0 + pos[0] * (ancho + HUECO), z0 = AREA.z0 + pos[1] * (fondo + HUECO);
    const x1 = x0 + ancho, z1 = z0 + fondo;
    const caja = new THREE.BoxGeometry(ancho, 0.3, fondo);
    const material = new THREE.MeshStandardMaterial({
      color: 0x6d3fe0, emissive: 0x3a1c9c, emissiveIntensity: 1, roughness: 0.6,
      transparent: true, opacity: 0.6 });
    const malla = new THREE.Mesh(caja, material);
    malla.position.set((x0 + x1) / 2, 0.3, (z0 + z1) / 2);
    malla.userData.datos = s;
    malla.userData.emisivoBase = material.emissive.clone();
    malla.userData.geo = { pista: true, x0, x1, z0, z1, y: 0.55 };
    malla.userData.centro = new THREE.Vector3((x0 + x1) / 2, 0.5, (z0 + z1) / 2);
    grupo.add(malla);
    const borde = new THREE.LineSegments(new THREE.EdgesGeometry(caja), lineas);
    borde.position.copy(malla.position);
    grupo.add(borde);
    const letra = etiqueta(String(s.sector).split("-").pop());
    letra.position.set((x0 + x1) / 2, 3.2, (z0 + z1) / 2);
    grupo.add(letra);
    malla.userData.etiqueta = letra;
    mallas.push(malla);
  }
  return mallas;
}
