import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const EVENTO_ID = 1;

// CONFIRMADO: campo de 105 x 68 m
const CAMPO = { largo: 105, ancho: 68 };
// ESTIMADO (prensa): distancia del campo a la primera fila
const DIST_LATERAL = 8.5;
const DIST_GOL = 14;

const ZONAS = {
  preferencia: { nombre: "Preferencia", color: 0xe67e22 },
  fondo:       { nombre: "Fondo",       color: 0x3498db },
  gol_norte:   { nombre: "Gol Norte",   color: 0x2ecc71 },
  gol_sur:     { nombre: "Gol Sur",     color: 0x9b59b6 },
};

// DEMO: dimensiones de cada nivel (de más cerca a más lejos del campo)
const ORDEN_NIVELES = ["baja_nueva", "baja_antigua", "media", "alta_inferior", "alta_superior"];
const NIVELES = {
  baja_nueva:    { profundidad: 12, altura: 6,  tono: 1.0 },
  baja_antigua:  { profundidad: 10, altura: 10, tono: 0.85 },
  media:         { profundidad: 16, altura: 16, tono: 0.7 },
  alta_inferior: { profundidad: 14, altura: 24, tono: 0.55 },
  alta_superior: { profundidad: 14, altura: 32, tono: 0.4 },
};

// DEMO: qué lado del campo es cada zona
const COLOCACION = {
  preferencia: { largo: CAMPO.largo + 20, dist: DIST_LATERAL, pos: [0, 0, CAMPO.ancho / 2], giro: 0 },
  fondo:       { largo: CAMPO.largo + 20, dist: DIST_LATERAL, pos: [0, 0, -CAMPO.ancho / 2], giro: Math.PI },
  gol_norte:   { largo: CAMPO.ancho + 2 * DIST_LATERAL, dist: DIST_GOL, pos: [-CAMPO.largo / 2, 0, 0], giro: -Math.PI / 2 },
  gol_sur:     { largo: CAMPO.ancho + 2 * DIST_LATERAL, dist: DIST_GOL, pos: [CAMPO.largo / 2, 0, 0], giro: Math.PI / 2 },
};

const escena = new THREE.Scene();
escena.background = new THREE.Color(0x0b1020);

const camara = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 2000);
camara.position.set(0, 190, 260);

const render = new THREE.WebGLRenderer({ antialias: true });
render.setSize(innerWidth, innerHeight);
render.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(render.domElement);

const controles = new OrbitControls(camara, render.domElement);
controles.target.set(0, 0, 0);
controles.maxPolarAngle = Math.PI / 2.05;
controles.minDistance = 40;
controles.maxDistance = 500;
controles.enableDamping = true;
controles.enableZoom = false;  // el zoom lo hacemos nosotros, más abajo

escena.add(new THREE.AmbientLight(0xffffff, 0.8));
const sol = new THREE.DirectionalLight(0xffffff, 1.2);
sol.position.set(100, 200, 80);
escena.add(sol);

const campo = new THREE.Mesh(
  new THREE.PlaneGeometry(CAMPO.largo, CAMPO.ancho),
  new THREE.MeshStandardMaterial({ color: 0x2e8b3d })
);
campo.rotation.x = -Math.PI / 2;
escena.add(campo);

// ---------- Sectores ----------
const mallasSector = [];  // las usa el ratón para saber qué sector tocas

function construirEstadio(sectores) {
  const grupos = {};
  for (const s of sectores) {
    (grupos[`${s.zona}|${s.nivel}`] ??= []).push(s);
  }
  for (const [zona, col] of Object.entries(COLOCACION)) {
    const g = new THREE.Group();
    let offset = col.dist;
    for (const nivel of ORDEN_NIVELES) {
      const lista = grupos[`${zona}|${nivel}`];
      if (!lista) continue;
      lista.sort((a, b) => a.sector.localeCompare(b.sector));
      const dim = NIVELES[nivel];
      const ancho = col.largo / lista.length;
      const color = new THREE.Color(ZONAS[zona].color).multiplyScalar(dim.tono);
      lista.forEach((s, i) => {
        const malla = new THREE.Mesh(
          new THREE.BoxGeometry(ancho - 0.6, dim.altura, dim.profundidad),
          new THREE.MeshStandardMaterial({ color: color.clone(), emissive: 0x000000 })
        );
        malla.position.set(
          -col.largo / 2 + ancho * (i + 0.5),
          dim.altura / 2,
          offset + dim.profundidad / 2
        );
        malla.userData.datos = s;
        g.add(malla);
        mallasSector.push(malla);
      });
      offset += dim.profundidad;
    }
    g.position.set(...col.pos);
    g.rotation.y = col.giro;
    escena.add(g);
  }
}

// ---------- Textos en pantalla ----------
function crearCaja(css) {
  const d = document.createElement("div");
  d.style.cssText = "position:fixed;background:#000c;padding:8px 12px;border-radius:8px;" +
    "font-size:13px;line-height:1.6;z-index:2;" + css;
  document.body.appendChild(d);
  return d;
}

const leyenda = crearCaja("left:12px;bottom:12px;");
leyenda.innerHTML =
  Object.values(ZONAS)
    .map(z => `<span style="color:#${z.color.toString(16).padStart(6, "0")}">■</span> ${z.nombre}`)
    .join("<br>") +
  "<br><small>Geometría estimada / demo</small>";

const tooltip = crearCaja("display:none;pointer-events:none;");
const panel = crearCaja("right:12px;bottom:12px;display:none;min-width:180px;");

const euros = c => (c / 100).toFixed(2).replace(".", ",") + " €";
const textoSector = d =>
  `<b>Sector ${d.sector}</b><br>${ZONAS[d.zona].nombre} · ${d.nivel.replace("_", " ")}<br>` +
  `${d.libres} libres de ${d.total}<br>Desde ${euros(d.precio_centimos)}`;

// ---------- Ratón: hover y clic ----------
const rayo = new THREE.Raycaster();
const raton = new THREE.Vector2();
let sobre = null;
let elegido = null;

render.domElement.addEventListener("pointermove", (e) => {
  raton.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  rayo.setFromCamera(raton, camara);
  const toque = rayo.intersectObjects(mallasSector)[0];
  const nueva = toque ? toque.object : null;
  if (nueva !== sobre) {
    if (sobre && sobre !== elegido) sobre.material.emissive.setHex(0x000000);
    sobre = nueva;
    if (sobre && sobre !== elegido) sobre.material.emissive.setHex(0x444444);
  }
  if (sobre) {
    tooltip.innerHTML = textoSector(sobre.userData.datos);
    tooltip.style.left = e.clientX + 14 + "px";
    tooltip.style.top = e.clientY + 14 + "px";
    tooltip.style.display = "block";
  } else {
    tooltip.style.display = "none";
  }
});

let inicio = null;
render.domElement.addEventListener("pointerdown", (e) => { inicio = [e.clientX, e.clientY]; });
render.domElement.addEventListener("pointerup", (e) => {
  if (!inicio) return;
  const movido = Math.hypot(e.clientX - inicio[0], e.clientY - inicio[1]);
  inicio = null;
  if (movido > 5) return;  // era arrastrar para girar, no un clic
  if (elegido) elegido.material.emissive.setHex(0x000000);
  elegido = sobre;
  if (elegido) {
    elegido.material.emissive.setHex(0x886600);
    panel.innerHTML = textoSector(elegido.userData.datos);
    panel.style.display = "block";
  } else {
    panel.style.display = "none";
  }
});

// Zoom propio: cada paso de rueda cambia la distancia un 8 %,
// sin importar lo grande que sea el paso que mande el ratón
let ultimaRueda = 0;
render.domElement.addEventListener("wheel", (e) => {
  e.preventDefault();
  const ahora = performance.now();
  if (ahora - ultimaRueda < 80) return;
  ultimaRueda = ahora;
  const desplazamiento = camara.position.clone().sub(controles.target);
  const nueva = THREE.MathUtils.clamp(
    desplazamiento.length() * (1 + Math.sign(e.deltaY) * 0.08),
    controles.minDistance,
    controles.maxDistance
  );
  desplazamiento.setLength(nueva);
  camara.position.copy(controles.target).add(desplazamiento);
}, { passive: false });

addEventListener("resize", () => {
  camara.aspect = innerWidth / innerHeight;
  camara.updateProjectionMatrix();
  render.setSize(innerWidth, innerHeight);
});

render.setAnimationLoop(() => {
  controles.update();
  render.render(escena, camara);
});

// ---------- Datos de la API ----------
try {
  const respuesta = await fetch(`/api/eventos/${EVENTO_ID}/sectores`);
  if (!respuesta.ok) throw new Error("La API respondió " + respuesta.status);
  construirEstadio(await respuesta.json());
} catch (error) {
  console.error(error);
  document.getElementById("aviso").textContent = "No se pudieron cargar los sectores. ¿Está el servidor encendido?";
}