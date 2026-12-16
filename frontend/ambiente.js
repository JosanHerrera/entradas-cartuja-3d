// Ambiente del estadio 3D para elegir sector: césped con franjas y líneas, brillo del suelo y resplandor (bloom).
import * as THREE from "three";

// Césped dibujado en un lienzo: franjas de 5,25 m y las líneas reglamentarias (10 px por metro)
export function aplicarCesped(campo, CAMPO) {
  const PX = 10;
  const W = CAMPO.largo * PX, H = CAMPO.ancho * PX;
  const lienzo = document.createElement("canvas");
  lienzo.width = W; lienzo.height = H;
  const c = lienzo.getContext("2d");
  const franja = (CAMPO.largo / 20) * PX;
  for (let i = 0; i < 20; i++) {
    c.fillStyle = i % 2 ? "#0e4a25" : "#0b3d1f";
    c.fillRect(i * franja, 0, franja + 1, H);
  }
  c.strokeStyle = "#cfe6ff";
  c.lineWidth = 3;
  c.strokeRect(2, 2, W - 4, H - 4);                                   // límites del campo
  c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke();  // línea de medio campo
  c.beginPath(); c.arc(W / 2, H / 2, 9.15 * PX, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.arc(W / 2, H / 2, 4, 0, Math.PI * 2); c.fillStyle = "#cfe6ff"; c.fill();
  for (const lado of [0, 1]) {                                         // áreas de cada portería
    const x0 = lado ? W : 0, signo = lado ? -1 : 1;
    for (const [fondo, ancho] of [[16.5, 40.32], [5.5, 18.32]]) {
      c.strokeRect(lado ? W - fondo * PX : 0, H / 2 - (ancho * PX) / 2, fondo * PX, ancho * PX);
    }
    c.beginPath(); c.arc(x0 + signo * 11 * PX, H / 2, 4, 0, Math.PI * 2); c.fill();
  }
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 8;
  campo.material.dispose();
  campo.material = new THREE.MeshStandardMaterial({ map: textura, roughness: 0.85, emissive: 0x0a2a14, emissiveIntensity: 0.6 });
}

// Charco de luz bajo el estadio, para que no flote en el negro
export function crearSuelo(escena) {
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = 512;
  const c = lienzo.getContext("2d");
  const g = c.createRadialGradient(256, 256, 20, 256, 256, 256);
  g.addColorStop(0, "rgba(40,90,190,0.30)");
  g.addColorStop(0.45, "rgba(20,45,110,0.22)");
  g.addColorStop(1, "rgba(5,10,30,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 512);
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  const suelo = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 440),
    new THREE.MeshBasicMaterial({ map: textura, transparent: true, depthWrite: false })
  );
  suelo.rotation.x = -Math.PI / 2;
  suelo.position.y = -0.3;
  escena.add(suelo);
}

// Resplandor en lo que más brilla (asientos, bordes). Si el dispositivo no lo admite, se devuelve null.
export async function crearBloom(render, escena, camara) {
  if (innerWidth < 700) return null;  // en el móvil se prescinde de él para ir fluido
  try {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
      import("three/addons/postprocessing/EffectComposer.js"),
      import("three/addons/postprocessing/RenderPass.js"),
      import("three/addons/postprocessing/UnrealBloomPass.js"),
      import("three/addons/postprocessing/OutputPass.js"),
    ]);
    const objetivo = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
    const compositor = new EffectComposer(render, objetivo);
    compositor.setPixelRatio(render.getPixelRatio());
    compositor.setSize(innerWidth, innerHeight);
    compositor.addPass(new RenderPass(escena, camara));
    compositor.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 1.0, 0.7, 0.6));
    compositor.addPass(new OutputPass());
    return compositor;
  } catch (error) {
    console.warn("Sin resplandor", error);
    return null;
  }
}

// Porterías de neón y vallas LED con publicidad de marcas inventadas
const ANUNCIOS = [
  ["PALCO", "#ff2a55"], ["NEXA", "#19e6ff"], ["VOLTA", "#ffd23d"], ["ORBITA", "#8f6bff"],
  ["SOLERA", "#35ffa0"], ["TURBO COLA", "#ff8a1f"], ["AZULEJO BANK", "#4da3ff"], ["LUMEN", "#ff4fd8"],
];

function texturaVallas(largoM, ancho, altoM) {
  const PX = 40;                                  // píxeles por metro
  const l = document.createElement("canvas");
  l.width = Math.round(largoM * PX); l.height = Math.round(altoM * PX);
  const c = l.getContext("2d");
  const n = Math.max(1, Math.round(largoM / 50));  // un rótulo cada ~36 m
  const w = l.width / n;
  c.font = `bold ${Math.round(l.height * 0.42)}px Arial, sans-serif`;
  if ("letterSpacing" in c) c.letterSpacing = "6px";
  c.textAlign = "center"; c.textBaseline = "middle";
  c.fillStyle = "rgba(255,255,255,0.55)";
  for (let i = 0; i < n; i++) c.fillText("ESTADIO LA CARTUJA", i * w + w / 2, l.height / 2 + 2);
  c.fillStyle = "rgba(255,255,255,0.28)";
  c.fillRect(0, 4, l.width, 3);
  c.fillRect(0, l.height - 7, l.width, 3);
  const t = new THREE.CanvasTexture(l);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function crearPorteriasYVallas(escena, CAMPO) {
  const g = new THREE.Group();
  g.name = "adornosCampo";
  const mx = CAMPO.largo / 2, mz = CAMPO.ancho / 2;

  // Publicidad pintada en el suelo (se lee desde arriba), alrededor del campo
  const ALTO = 5.4;
  const pegatina = (largo, x, z, giroY, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(largo, ALTO),
      new THREE.MeshBasicMaterial({ map: texturaVallas(largo, k, ALTO), transparent: true, depthWrite: false, toneMapped: false }));
    m.rotation.order = "YXZ";
    m.rotation.x = -Math.PI / 2;
    m.rotation.y = giroY;
    m.position.set(x, 0.04, z);
    g.add(m);
  };
  const Z = mz + 4.1, X = mx + 6.5;
  pegatina(2 * mx + 8, 0, Z, 0, 0);
  pegatina(2 * mx + 8, 0, -Z, 0, 3);
  pegatina(2 * mz - 12, X, 0, Math.PI / 2, 5);
  pegatina(2 * mz - 12, -X, 0, -Math.PI / 2, 1);

  // Porterías
  const luz = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const redMat = new THREE.LineBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.55 });
  const A = 7.32, H = 2.44, P = 2.2;
  for (const lado of [-1, 1]) {
    const x0 = lado * mx;
    const xf = x0 + lado * P;
    const poste = (y0, y1, x, z) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, y1 - y0, 8), luz);
      m.position.set(x, (y0 + y1) / 2, z);
      g.add(m);
    };
    poste(0, H, x0, -A / 2); poste(0, H, x0, A / 2);
    const larg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, A, 8), luz);
    larg.rotation.x = Math.PI / 2; larg.position.set(x0, H, 0); g.add(larg);
    const pts = [];
    const lin = (a, b) => pts.push(new THREE.Vector3(...a), new THREE.Vector3(...b));
    for (let z = -A / 2; z <= A / 2 + 0.01; z += 0.5) { lin([x0, H, z], [xf, 1.2, z]); lin([xf, 1.2, z], [xf, 0, z]); }
    for (let y = 0; y <= H + 0.01; y += 0.4) lin([xf, Math.min(y, 1.2), -A / 2], [xf, Math.min(y, 1.2), A / 2]);
    for (const z of [-A / 2, A / 2]) {
      for (let y = 0; y <= H + 0.01; y += 0.4) lin([x0, y, z], [xf, Math.min(y, 1.2) * 0 + (y < 1.2 ? y : 1.2), z]);
      lin([x0, H, z], [xf, 1.2, z]); lin([xf, 1.2, z], [xf, 0, z]);
    }
    const linea = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), redMat);
    g.add(linea);
  }
  escena.add(g);
  return g;
}
