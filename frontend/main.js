import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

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

// DEMO: tres niveles escalonados (baja, media, alta)
const NIVELES = [
  { profundidad: 22, altura: 9 },
  { profundidad: 22, altura: 20 },
  { profundidad: 22, altura: 32 },
];

const escena = new THREE.Scene();
escena.background = new THREE.Color(0x0b1020);

const camara = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 2000);
camara.position.set(0, 170, 230);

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
controles.enableZoom = false;  // el zoom lo hacemos nosotros, abajo

escena.add(new THREE.AmbientLight(0xffffff, 0.8));
const sol = new THREE.DirectionalLight(0xffffff, 1.2);
sol.position.set(100, 200, 80);
escena.add(sol);

// Campo
const campo = new THREE.Mesh(
  new THREE.PlaneGeometry(CAMPO.largo, CAMPO.ancho),
  new THREE.MeshStandardMaterial({ color: 0x2e8b3d })
);
campo.rotation.x = -Math.PI / 2;
escena.add(campo);

// Una tribuna: se construye mirando al campo y luego se coloca y se gira
function crearTribuna(zona, largo, distancia, posicion, giro) {
  const g = new THREE.Group();
  let offset = distancia;
  NIVELES.forEach((n, i) => {
    const color = new THREE.Color(ZONAS[zona].color).multiplyScalar(1 - i * 0.25);
    const caja = new THREE.Mesh(
      new THREE.BoxGeometry(largo, n.altura, n.profundidad),
      new THREE.MeshStandardMaterial({ color })
    );
    caja.position.set(0, n.altura / 2, offset + n.profundidad / 2);
    g.add(caja);
    offset += n.profundidad;
  });
  g.position.set(...posicion);
  g.rotation.y = giro;
  g.userData.zona = zona;
  escena.add(g);
}

const largoLateral = CAMPO.largo + 20;
const largoGol = CAMPO.ancho + 2 * DIST_LATERAL;

// DEMO: qué lado es cada zona
crearTribuna("preferencia", largoLateral, DIST_LATERAL, [0, 0,  CAMPO.ancho / 2], 0);
crearTribuna("fondo",       largoLateral, DIST_LATERAL, [0, 0, -CAMPO.ancho / 2], Math.PI);
crearTribuna("gol_norte",   largoGol,     DIST_GOL,     [-CAMPO.largo / 2, 0, 0], -Math.PI / 2);
crearTribuna("gol_sur",     largoGol,     DIST_GOL,     [ CAMPO.largo / 2, 0, 0],  Math.PI / 2);

// Leyenda
const leyenda = document.createElement("div");
leyenda.style.cssText =
  "position:fixed;left:12px;bottom:12px;background:#000a;padding:8px 12px;" +
  "border-radius:8px;font-size:13px;line-height:1.6;z-index:2";
leyenda.innerHTML =
  Object.values(ZONAS)
    .map(z => `<span style="color:#${z.color.toString(16).padStart(6, "0")}">■</span> ${z.nombre}`)
    .join("<br>") +
  "<br><small>Geometría estimada / demo</small>";
document.body.appendChild(leyenda);

// Zoom propio: cada paso de rueda cambia la distancia un 8 %,
// sin importar lo grande que sea el paso que mande el ratón
let ultimaRueda = 0;
render.domElement.addEventListener("wheel", (e) => {
  e.preventDefault();
  const ahora = performance.now();
  if (ahora - ultimaRueda < 80) return;  // ignora ráfagas muy seguidas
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