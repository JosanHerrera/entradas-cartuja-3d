// Vistas realistas desde el asiento: fotos 360° hechas con Blender (frontend/vistas/futbol).
// Si algo falla (no hay foto, no carga, el evento es un concierto), main.js sigue con la vista 3D de siempre.
import * as THREE from "three";

let indice = [];
const cache = new Map();            // archivo -> textura
const cargador = new THREE.TextureLoader();
let esfera = null;
let ocultos = [];

// Carga la lista de fotos disponibles (solo hay de fútbol)
export async function prepararFotos(tipoEvento) {
  indice = [];
  if (tipoEvento !== "futbol") return;
  try {
    const r = await fetch("/vistas/futbol/indice.json");
    if (r.ok) indice = (await r.json()).vistas || [];
  } catch {
    indice = [];
  }
}

// La foto de la misma zona y nivel cuyo sector esté más cerca del tuyo (por posición en la lista del nivel)
export function fotoMasCercana(zona, nivel, indiceSector) {
  let mejor = null;
  for (const v of indice) {
    if (v.zona !== zona || v.nivel !== nivel) continue;
    if (!mejor || Math.abs(v.indice_sector - indiceSector) < Math.abs(mejor.indice_sector - indiceSector)) mejor = v;
  }
  return mejor ? mejor.archivo : null;
}

export function cargarFoto(archivo) {
  if (cache.has(archivo)) return Promise.resolve(cache.get(archivo));
  return new Promise((resolver, rechazar) => {
    cargador.load(`/vistas/futbol/${archivo}`, (tx) => {
      tx.colorSpace = THREE.SRGBColorSpace;
      tx.generateMipmaps = false;           // sin mipmaps: el cálculo del ángulo no deja costuras
      tx.minFilter = THREE.LinearFilter;
      tx.magFilter = THREE.LinearFilter;
      tx.anisotropy = 1;
      cache.set(archivo, tx);
      resolver(tx);
    }, undefined, rechazar);
  });
}

const VERTICE = `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Blender guardó la foto con el centro mirando al centro del campo y el horizonte recto
const FRAGMENTO = `
  uniform sampler2D mapa;
  uniform vec3 adelante;
  uniform vec3 derecha;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float lon = atan(dot(d, derecha), dot(d, adelante));
    float lat = asin(clamp(d.y, -1.0, 1.0));
    vec2 uv = vec2(lon / 6.2831853 + 0.5, lat / 3.1415927 + 0.5);
    gl_FragColor = vec4(texture2D(mapa, uv).rgb, 1.0);
    #include <colorspace_fragment>
  }`;

// Muestra la foto alrededor de la cámara y esconde el estadio 3D
export function mostrarFoto(escena, camara, textura) {
  ocultarFoto(escena);
  const adelante = new THREE.Vector3(-camara.position.x, 0, -camara.position.z).normalize();
  const derecha = new THREE.Vector3().crossVectors(adelante, new THREE.Vector3(0, 1, 0));
  esfera = new THREE.Mesh(
    new THREE.SphereGeometry(500, 64, 32),
    new THREE.ShaderMaterial({
      uniforms: { mapa: { value: textura }, adelante: { value: adelante }, derecha: { value: derecha } },
      vertexShader: VERTICE,
      fragmentShader: FRAGMENTO,
      side: THREE.BackSide,
      depthWrite: false,
    })
  );
  esfera.position.copy(camara.position);
  esfera.frustumCulled = false;
  ocultos = escena.children.filter((o) => o.visible);
  ocultos.forEach((o) => { o.visible = false; });
  escena.add(esfera);
}

export function ocultarFoto(escena) {
  if (esfera) {
    escena.remove(esfera);
    esfera.geometry.dispose();
    esfera.material.dispose();
    esfera = null;
  }
  ocultos.forEach((o) => { o.visible = true; });
  ocultos = [];
}
