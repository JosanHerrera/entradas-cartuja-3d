// Ambiente del estadio: cielo, sol o noche, césped, porterías y vallas. Todo el dibujo es DEMO.
import * as THREE from "three";
import { crearCiudad } from "/ciudad.js?v=3";
import { ruido, fbm, tabla, N, lienzo, pixeles, textura, metal, texHormigon } from "/texturas.js?v=1";

const MOVIL = Math.min(innerWidth, innerHeight) < 700;

function cieloDeDia() {
  return pixeles(1024, 512, (x, y) => {
    const el = (0.5 - y / 512) * Math.PI, e = Math.max(0, Math.sin(el));
    if (el <= 0) return [203, 220, 236];
    let r = 205 - 143 * Math.pow(e, 0.45), g = 222 - 104 * Math.pow(e, 0.5), b = 240 - 44 * Math.pow(e, 0.6);
    const s = 1 / (e + 0.16), nx = x / 128, ny = s * 1.1;
    let n = fbm(nx, ny + 3, 8, 6);
    n = Math.min(1, Math.max(0, (n - 0.5) * 4.2)) * Math.min(1, e * 5);
    if (n > 0) { const luz = 236 + fbm(nx + 0.15, ny + 3.2, 8, 4) * 30; r += (luz - r) * n; g += (luz - g) * n; b += (luz + 4 - b) * n; }
    return [Math.min(255, r), Math.min(255, g), Math.min(255, b)];
  });
}
function cieloDeNoche() {
  return lienzo(2048, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#03050d"); g.addColorStop(0.38, "#070c1e"); g.addColorStop(0.5, "#16203f"); g.addColorStop(0.52, "#0a0f1f"); g.addColorStop(1, "#05070f");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const y = Math.pow(tabla[i], 0.8) * h * 0.44, a = 0.08 + tabla[i + 900] * 0.4;
      c.fillStyle = `rgba(220,230,255,${a})`; c.fillRect(tabla[i + 450] * w, y, 1, 1);
    }
  });
}

function dibujarCesped() {
  const px = MOVIL ? 14 : 20, W = 121 * px, H = 80 * px;
  return lienzo(W, H, (c) => {
    const d = c.createImageData(W, H);
    for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k += 4) {
      const mx = x / px - 8, mz = y / px - 6;
      const franja = Math.floor((mx + 105) / 5.25) % 2, fuera = mx < 0 || mx > 105 || mz < 0 || mz > 68;
      const n = ruido(mx * 0.35 + 20, mz * 0.35 + 20, 256) * 0.6 + ruido(mx * 1.7 + 20, mz * 1.7 + 20, 256) * 0.4;
      const q = tabla[((y * 7 + x * 3) % N) * N + ((x * 5 + (y >> 3)) % N)];
      const l = (fuera ? 0.86 : franja ? 1.13 : 0.87) * (0.86 + 0.2 * n) * (0.86 + 0.28 * q);
      d.data[k] = 74 * l; d.data[k + 1] = 112 * l; d.data[k + 2] = 42 * l; d.data[k + 3] = 255;
    }
    c.putImageData(d, 0, 0);
    // líneas reglamentarias
    c.translate(8 * px, 6 * px); c.scale(px, px);
    c.strokeStyle = c.fillStyle = "rgba(244,247,240,.93)"; c.lineWidth = 0.14;
    c.strokeRect(0, 0, 105, 68);
    c.beginPath(); c.moveTo(52.5, 0); c.lineTo(52.5, 68); c.stroke();
    const arco = (x, y, r, a, b, lleno) => { c.beginPath(); c.arc(x, y, r, a, b); lleno ? c.fill() : c.stroke(); };
    arco(52.5, 34, 9.15, 0, 7); arco(52.5, 34, 0.2, 0, 7, true);
    const t = Math.acos(5.5 / 9.15);
    for (const s of [0, 1]) {
      for (const [a, b] of [[16.5, 40.32], [5.5, 18.32]]) c.strokeRect(s ? 105 - a : 0, 34 - b / 2, a, b);
      arco(s ? 94 : 11, 34, 0.2, 0, 7, true);
      s ? arco(94, 34, 9.15, Math.PI - t, Math.PI + t) : arco(11, 34, 9.15, -t, t);
      arco(s ? 105 : 0, 0, 1, s ? Math.PI / 2 : 0, s ? Math.PI : Math.PI / 2);
      arco(s ? 105 : 0, 68, 1, s ? Math.PI : -Math.PI / 2, s ? Math.PI * 1.5 : 0);
    }
  });
}

function adornosCampo(escena) {
  const g = new THREE.Group();
  g.name = "adornosCampo";
  escena.add(g);
  const poner = (geo, mat, x, y, z, giro = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.y = giro; m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  };
  // Porterías con red
  const poste = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  const red = new THREE.LineBasicMaterial({ color: 0xf2f5f8, transparent: true, opacity: 0.42 });
  for (const s of [-1, 1]) {
    const x = s * 52.5, f = x + s * 2, l = [];
    for (const z of [-3.66, 3.66]) poner(new THREE.CylinderGeometry(0.06, 0.06, 2.44, 10), poste, x, 1.22, z);
    poner(new THREE.CylinderGeometry(0.06, 0.06, 7.44, 10).rotateX(Math.PI / 2), poste, x, 2.44, 0);
    for (let z = -3.66; z <= 3.67; z += 0.244) l.push(x, 2.44, z, f, 2.2, z, f, 2.2, z, f, 0, z);
    for (let y = 0; y <= 2.2; y += 0.244) { l.push(f, y, -3.66, f, y, 3.66); for (const z of [-3.66, 3.66]) l.push(x, y, z, f, y, z); }
    for (let i = 0; i < 8; i++) {
      const X = x + s * 2 * i / 8, y = 2.44 - 0.24 * i / 8;
      l.push(X, y, -3.66, X, y, 3.66);
      for (const z of [-3.66, 3.66]) l.push(X, 0, z, X, y, z);
    }
    const b = new THREE.BufferGeometry();
    b.setAttribute("position", new THREE.Float32BufferAttribute(l, 3));
    g.add(new THREE.LineSegments(b, red));
  }
  // Vallas con el rótulo de la maqueta (sin marcas reales)
  const rotulo = lienzo(1024, 64, (c, w, h) => {
    const d = c.createLinearGradient(0, 0, w, 0);
    d.addColorStop(0, "#141c58"); d.addColorStop(0.5, "#24308a"); d.addColorStop(1, "#141c58");
    c.fillStyle = d; c.fillRect(0, 0, w, h);
    c.font = "800 36px Arial, sans-serif"; c.textBaseline = "middle"; c.textAlign = "center";
    c.fillStyle = "#fff"; c.fillText("ESTADIO LA CARTUJA", w * 0.27, h / 2 + 2);
    c.fillStyle = "#ffb21e"; c.fillText("PALCO · DEMO", w * 0.77, h / 2 + 2);
  });
  const valla = (largo, x, z, giro) => {
    const t = textura(rotulo, Math.round(largo / 16), 1);
    const cara = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.5 });
    poner(new THREE.BoxGeometry(largo, 0.95, 0.12), [metal, metal, metal, metal, cara, cara], x, 0.5, z, giro);
  };
  valla(108, 0, -39, 0); valla(108, 0, 39, 0); valla(66, -59, 0, Math.PI / 2); valla(66, 59, 0, Math.PI / 2);
}

// Monta cielo, luz, ciudad y campo. Devuelve ponerNoche(true/false) para cambiar entre día y noche al momento
export function crearAmbiente(escena, render, campo, concierto) {
  render.toneMapping = THREE.ACESFilmicToneMapping;
  render.shadowMap.enabled = true;
  render.shadowMap.type = THREE.PCFSoftShadowMap;
  render.shadowMap.autoUpdate = false;  // el sol no se mueve: las sombras se calculan una vez
  escena.fog = new THREE.Fog(0xcbdcec, 700, 3200);

  const sol = new THREE.DirectionalLight();
  sol.castShadow = true;
  sol.shadow.mapSize.setScalar(MOVIL ? 2048 : 4096);
  Object.assign(sol.shadow.camera, { left: -165, right: 165, top: 150, bottom: -150, near: 20, far: 620 });
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.35;
  const sala = new THREE.HemisphereLight(0x8d9be0, 0x2a2350, 0);  // de noche: las gradas se siguen viendo
  // focos del estadio en los partidos de noche: un cono que solo alumbra el estadio
  const focos = new THREE.SpotLight(0xf2f6ff, 0, 0, 0.5, 0.35, 0);
  focos.position.set(40, 260, -30);
  escena.add(sol, sala, focos, focos.target);

  const plano = (ancho, fondo, y, mat) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, fondo).rotateX(-Math.PI / 2), mat);
    m.position.y = y; m.receiveShadow = true; escena.add(m);
    return m;
  };
  const s = texHormigon.clone();
  s.repeat.set(40, 30);
  const borde = plano(190, 150, -0.14, new THREE.MeshStandardMaterial({ map: s, roughness: 0.95, envMapIntensity: 0.5 }));
  const ciudad = crearCiudad(escena);

  campo.receiveShadow = true;
  campo.material.dispose();
  if (concierto) {
    campo.material = new THREE.MeshStandardMaterial({ color: 0x24232c, roughness: 0.75, envMapIntensity: 0.6 });
  } else {
    const t = textura(dibujarCesped());
    campo.visible = false;  // el césped nuevo es algo mayor que el terreno de juego
    plano(121, 80, 0, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, envMapIntensity: 0.45 }));
    adornosCampo(escena);
  }

  const cielos = {};  // cada cielo se dibuja la primera vez que se usa
  function cielo(n) {
    if (cielos[n]) return cielos[n];
    const t = textura(n ? cieloDeNoche() : cieloDeDia());
    t.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(render);
    cielos[n] = { fondo: t, reflejo: pmrem.fromEquirectangular(t).texture };
    pmrem.dispose();
    return cielos[n];
  }
  return {
    mover: (t) => ciudad.mover(t),
    ponerNoche(n) {
      const c = cielo(n);
      escena.background = c.fondo;
      escena.environment = c.reflejo;
      escena.fog.color.setHex(n ? 0x131b36 : 0xcbdcec);
      render.toneMappingExposure = n ? (concierto ? 1.35 : 1.1) : 0.9;
      focos.intensity = n && !concierto ? 2.6 : 0;
      sol.color.setHex(n ? 0x8fa6ff : 0xffe6c2);
      sol.intensity = n ? 0.9 : 3.9;
      sol.position.set(0.8, n ? 1.3 : 0.62, -0.42).normalize().multiplyScalar(300);
      sala.intensity = n ? (concierto ? 1.1 : 1.7) : 0;
      sala.groundColor.setHex(concierto ? 0x2a2350 : 0x9aa0b8);  // en el partido, el césped iluminado devuelve luz a los respaldos
      borde.material.color.setHex(n ? 0x55555c : 0x9a9a96);
      ciudad.ponerNoche(n);
      render.shadowMap.needsUpdate = true;
    },
  };
}

// Resplandor de los focos (solo en conciertos y en ordenador). Si no se puede, devuelve null
export async function crearBloom(render, escenas, camara) {
  if (MOVIL) return null;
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
    escenas.forEach((e, i) => {
      const paso = new RenderPass(e, camara);
      if (i) { paso.clear = false; paso.clearDepth = false; }
      compositor.addPass(paso);
    });
    compositor.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.45, 0.6, 0.85));
    compositor.addPass(new OutputPass());
    return compositor;
  } catch (error) {
    console.warn("Sin resplandor", error);
    return null;
  }
}
