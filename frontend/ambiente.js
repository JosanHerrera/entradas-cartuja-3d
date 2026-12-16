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
