import { inyectarEstilos } from "/ui.js?v=12";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { t, nombreZona, nombreNivel, nombreEvento, euros, montarBotonIdioma, traducirPagina } from "/i18n.js";
import { construirOvalo, crearAsientos } from "/oval.js?v=14";
import { construirPista, crearAsientosPista, COLOR_PISTA } from "/pista.js?v=7";
import { crearAmbiente, crearBloom } from "/ambiente.js?v=5";
import { crearExterior } from "/exterior.js?v=3";
import { prepararFotos, fotoMasCercana, cargarFoto, mostrarFoto, ocultarFoto } from "/vistas360.js";
traducirPagina();  // título, idioma de la página y aviso fijo

// El evento sale de la dirección: /?evento=2. Si no hay ninguno, el 1
const EVENTO_ID = Number(new URLSearchParams(location.search).get("evento")) || 1;
const MAX_ASIENTOS = 8;  // el mismo límite que la API
const TEXTO_AVISO = t("aviso");

// CONFIRMADO: campo de 105 x 68 m
const CAMPO = { largo: 105, ancho: 68 };
// ESTIMADO (prensa): distancia del campo a la primera fila
const DIST_LATERAL = 8.5;
const DIST_GOL = 14;
// ESTIMADO: altura de los ojos de una persona sentada sobre el asiento
const ALTURA_OJOS = 1.1;
// En vertical (móvil) se amplía el ángulo para que el estadio quepa a lo ancho
function fovParaPantalla() {
  const aspecto = innerWidth / innerHeight;
  if (aspecto >= 1) return 50;
  // En vertical se amplía el ángulo, pero sin pasarse (más de ~78° deforma): el resto lo hace alejar la cámara
  return Math.min(78, (2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(25)) / aspecto) * 180) / Math.PI);
}
let FOV_NORMAL = fovParaPantalla();

// Los nombres de las zonas salen de i18n.js (nombreZona)
const ZONAS = {
  preferencia: { color: 0xb3202e },
  fondo:       { color: 0xb3202e },
  gol_norte:   { color: 0x2f62b8 },
  gol_sur:     { color: 0x2f62b8 },
};

// DEMO: cada nivel es una rampa. "altura" es la altura del borde de atrás;
// el borde de delante empieza a la altura del nivel anterior
const ORDEN_NIVELES = ["baja_nueva", "baja_antigua", "media", "palco", "alta_inferior", "alta_superior"];
const NIVELES = {
  baja_nueva:    { profundidad: 12, altura: 6,  tono: 1.0 },
  baja_antigua:  { profundidad: 10, altura: 10, tono: 0.85 },
  media:         { profundidad: 16, altura: 18, tono: 0.7 },
  palco:         { profundidad: 6,  altura: 24, tono: 0.6 },   // fila de palcos de cristal
  alta_inferior: { profundidad: 14, altura: 32, tono: 0.55 },
  alta_superior: { profundidad: 14, altura: 40, tono: 0.4 },
};

// DEMO: qué lado del campo es cada zona
const COLOCACION = {
  preferencia: { largo: CAMPO.largo + 20, dist: DIST_LATERAL, pos: [0, 0, CAMPO.ancho / 2], giro: 0 },
  fondo:       { largo: CAMPO.largo + 20, dist: DIST_LATERAL, pos: [0, 0, -CAMPO.ancho / 2], giro: Math.PI },
  gol_norte:   { largo: CAMPO.ancho + 2 * DIST_LATERAL, dist: DIST_GOL, pos: [-CAMPO.largo / 2, 0, 0], giro: -Math.PI / 2 },
  gol_sur:     { largo: CAMPO.ancho + 2 * DIST_LATERAL, dist: DIST_GOL, pos: [CAMPO.largo / 2, 0, 0], giro: Math.PI / 2 },
};

const COLORES_ASIENTO = { libre: 0xc4cad8, reservado: 0xffd21f, vendido: 0x363c55 };
const COLOR_ELEGIDO = 0x1e6bff;
const COLOR_HOVER = 0xffffff;  // asiento bajo el ratón
const VISTA_BASE = new THREE.Vector3(0, 196, 282);
// En vertical, el estadio entero cabe a lo ancho alejando la cámara
function factorVista() {
  const aspecto = innerWidth / innerHeight;
  if (aspecto >= 1) return 1;
  const mitadAncho = Math.tan(THREE.MathUtils.degToRad(fovParaPantalla() / 2)) * aspecto;
  return Math.max(1, 182 / mitadAncho / VISTA_BASE.length());
}
const VISTA_GENERAL = VISTA_BASE.clone().multiplyScalar(factorVista());
const factorSector = () => (innerWidth / innerHeight < 1 ? 1.25 : 1);  // en vertical, más lejos para que el sector quepa

// Identificador de tu navegador para las reservas (uno por pestaña)
const SESION = (() => {
  try {
    let s = sessionStorage.getItem("sesion");
    if (!s) {
      s = crypto.randomUUID();
      sessionStorage.setItem("sesion", s);
    }
    return s;
  } catch {
    return crypto.randomUUID();
  }
})();

// El tipo de evento decide el ambiente: los partidos son de día y los conciertos de noche
let eventosWeb = null;
try {
  eventosWeb = await (await fetch("/api/eventos")).json();
} catch (error) {
  console.error(error);
}
const TIPO_INICIAL = (eventosWeb?.find((e) => e.id === EVENTO_ID) || {}).tipo || "futbol";
const CONCIERTO = TIPO_INICIAL === "concierto";
let noche = CONCIERTO;  // el partido empieza de día y el concierto de noche; un botón lo cambia

const escena = new THREE.Scene();
let estadio = null;             // gradas, butacas y palcos (oval.js)

// Solo se dibuja cuando algo cambia: ahorra batería y calor en el móvil
let dibujarHasta = 0;
function despertar(ms = 700) { dibujarHasta = Math.max(dibujarHasta, performance.now() + ms); }
for (const ev of ["pointermove", "pointerdown", "pointerup", "click", "keydown", "wheel", "resize"]) addEventListener(ev, () => despertar(), { capture: true, passive: true });

const camara = new THREE.PerspectiveCamera(FOV_NORMAL, innerWidth / innerHeight, 0.1, 9000);
camara.position.copy(VISTA_GENERAL);

const render = new THREE.WebGLRenderer({ antialias: true });
render.setSize(innerWidth, innerHeight);
render.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(render.domElement);

const controles = new OrbitControls(camara, render.domElement);
controles.target.set(0, 0, 0);
controles.maxPolarAngle = 1.36;
controles.minDistance = 10;
controles.maxDistance = Math.max(500, VISTA_GENERAL.length() * 1.6);
controles.enableDamping = true;
controles.enableZoom = false;  // el zoom lo hacemos nosotros, más abajo

const campo = new THREE.Mesh(
  new THREE.PlaneGeometry(CAMPO.largo, CAMPO.ancho),
  new THREE.MeshStandardMaterial({ color: 0x2e8b3d })
);
campo.rotation.x = -Math.PI / 2;
escena.add(campo);
const ambiente = crearAmbiente(escena, render, campo, CONCIERTO);
ambiente.ponerNoche(noche);
const exterior = crearExterior(escena, CAMPO, DIST_LATERAL, DIST_GOL);
exterior.ponerNoche(noche, CONCIERTO);
let compositor = null;  // resplandor de los focos: solo en conciertos

// ---------- Estado ----------
const mallasSector = [];      // los sectores, para saber cuál toca el ratón
const seleccion = new Map();  // asientos elegidos: id -> asiento
let sobre = null;             // sector bajo el ratón
let elegido = null;           // sector seleccionado con un clic
let asientosMalla = null;     // asientos dibujados del sector abierto
let asientoSobre = -1;        // asiento bajo el ratón (-1 = ninguno)
let destino = null;           // hacia dónde se mueve la cámara
let camaraSector = null;      // vista del sector, para volver desde "ver desde el asiento"
let modoVista = false;        // true cuando miras desde un asiento
let miradaLibre = false;      // true cuando ya llegaste al asiento y puedes girar la cabeza
let yaw = 0;                  // giro de la cabeza a izquierda/derecha
let pitch = 0;                // giro de la cabeza arriba/abajo
let arrastrando = false;
let ultimoPunto = null;
let reserva = null;           // reserva activa: { caduca: Date }
let intervaloCuenta = null;
let sectorAbierto = null;     // sector en el que estás dentro
let reservando = false;       // evita pulsar el botón dos veces seguidas
let pagando = false;          // lo mismo para el botón de pagar
let emailEscrito = "";        // el email se conserva aunque se redibuje el cuadro
const USAR_FOTOS = false;      // true = vista con fotos de Blender (desactivada)
let tipoEvento = null;        // "futbol" o "concierto" (las fotos realistas solo existen de fútbol)
let fotoActual = null;        // foto 360° del asiento desde el que miras (null = vista 3D de siempre)
let numeroFoto = 0;           // para ignorar fotos que llegan tarde, cuando ya saliste de la vista

// ---------- Sectores ----------
let pidiendoResplandor = false;
function prepararResplandor() {  // el resplandor solo se carga la primera vez que se hace de noche
  if (!noche || compositor || pidiendoResplandor || !estadio) return;
  pidiendoResplandor = true;
  crearBloom(render, [escena, estadio.escenaPalco], camara).then((c) => { compositor = c; despertar(); });
}
function construirEstadio(sectores) {
  estadio = construirOvalo({ sectores, CAMPO, DIST_LATERAL, DIST_GOL, ORDEN_NIVELES, NIVELES, escena });
  estadio.ponerNoche(noche, CONCIERTO);
  mallasSector.push(...estadio.mallas);
  const pista = sectores.filter((s) => s.zona === "pista");  // solo hay pista en los conciertos
  if (pista.length) mallasSector.push(...construirPista({ sectores: pista, escena }));
  render.shadowMap.needsUpdate = true;
  despertar(3000);
  prepararResplandor();
}

// ---------- Asientos de un sector ----------
const COLOR_PMR = 0xff6fb5;  // plaza accesible libre (rosa)
const COLOR_CUERO = 0x54291b;  // sillón de palco libre: su color real
const esPalcoAbierto = () => sectorAbierto?.userData.datos.nivel === "palco";
const colorDe = (a) => modoVista && esPalcoAbierto() ? COLOR_CUERO  // sentado en el palco se ve todo el cuero
  : a.estado === "libre" && !seleccion.has(a.id) && esPalcoAbierto() ? COLOR_CUERO : colorEstado(a);
const colorEstado = (a) => seleccion.has(a.id) ? COLOR_ELEGIDO
  : (a.pmr && a.estado === "libre") ? COLOR_PMR : COLORES_ASIENTO[a.estado];

let asientoResaltado = -1;
function resaltarAsiento(i) {
  if (!asientosMalla) { asientoResaltado = -1; return; }
  if (i === asientoResaltado) return;
  const lista = asientosMalla.userData.asientos;
  const c = new THREE.Color();
  if (asientoResaltado >= 0 && lista[asientoResaltado]) asientosMalla.setColorAt(asientoResaltado, c.setHex(colorDe(lista[asientoResaltado])));
  if (i >= 0) asientosMalla.setColorAt(i, c.setHex(COLOR_HOVER));
  asientoResaltado = i;
  asientosMalla.instanceColor.needsUpdate = true;
}

// Color de un sector según el ratón: normal, bajo el ratón (blanco suave) o elegido (blanco)
function pintarSector(malla, estado) {
  if (!malla) return;
  const mat = malla.material;
  if (malla.userData.geo?.pista) {
    if (estado === "normal") mat.emissive.copy(malla.userData.emisivoBase);
    else mat.emissive.setHex(estado === "hover" ? 0x4d566e : 0x8a93ad);
  } else {  // lámina de luz sobre las butacas del sector
    mat.opacity = malla === sectorAbierto || estado === "normal" ? 0 : estado === "hover" ? 0.28 : 0.42;
    mat.visible = mat.opacity > 0;
  }
  despertar();
}

function dibujarAsientos(malla, asientos) {
  asientoResaltado = -1;
  const inst = malla.userData.geo.pista ? crearAsientosPista(malla, asientos) : crearAsientos(malla, asientos);
  const color = new THREE.Color();
  inst.userData.asientos.forEach((a, i) => inst.setColorAt(i, color.setHex(colorDe(a))));
  if (malla.userData.geo.palco) {
    estadio.abrirPalco(malla);
    estadio.escenaPalco.add(inst);
  } else {
    escena.add(inst);
  }
  if (malla.userData.butacas) malla.userData.butacas.visible = false;  // las sustituyen las que se pueden elegir
  asientosMalla = inst;
  if (modoVista) prepararVista(true);
  despertar(1500);
}

// Al mirar desde un asiento se ven las butacas reales del estadio, no los colores de libre/ocupado
let asientoVista = -1, matrizVista = null;
function prepararVista(entrar) {
  if (!asientosMalla || !sectorAbierto) { estadio?.quitarDetalle(); return; }
  if (esPalcoAbierto()) {  // en el palco solo se quita tu sillón
    if (entrar && asientoVista >= 0) {
      matrizVista ??= new THREE.Matrix4();
      asientosMalla.getMatrixAt(asientoVista, matrizVista);
      asientosMalla.setMatrixAt(asientoVista, new THREE.Matrix4().makeScale(0, 0, 0));
    } else if (!entrar && matrizVista && asientoVista >= 0) {
      asientosMalla.setMatrixAt(asientoVista, matrizVista);
    }
    asientosMalla.instanceMatrix.needsUpdate = true;
    pintarAsientos();
  } else {
    asientosMalla.visible = !entrar;
    if (sectorAbierto.userData.butacas) sectorAbierto.userData.butacas.visible = entrar;
    if (entrar) estadio.detalleDesde(ojosVista, mallasSector); else estadio.quitarDetalle();
  }
  despertar(1500);
}
const ojosVista = new THREE.Vector3();

async function entrarEnSector(malla) {
  salirDelSector(false);
  ponerTecho(false, true);
  sectorAbierto = malla;
  panel.style.display = "none";
  const d = malla.userData.datos;
  pintarSector(malla, "normal");  // quita la luz de "elegido"
  if (elegido && elegido !== malla) pintarSector(elegido, "normal");
  if (sobre && sobre !== malla) pintarSector(sobre, "normal");
  const respuesta = await fetch(`/api/eventos/${EVENTO_ID}/sectores/${d.sector}/asientos`);
  if (!respuesta.ok) return;
  const asientos = await respuesta.json();
  asientos.forEach((a) => { a.sector = d.sector; });
  dibujarAsientos(malla, asientos);

  // Si estás mirando desde un asiento (por ejemplo, al caducar la reserva),
  // solo se refrescan los colores y la cámara no se mueve
  if (modoVista) return;

  const esPalco = d.nivel === "palco";
  if (esPalco) {  // se ve el palco por dentro: su cristal se oculta mientras está abierto
    pintarSector(malla, "normal");
    botonPalco.style.display = "block";
  }
  const centro = malla.userData.centro.clone();
  const esPista = d.zona === "pista";
  if (esPista) { malla.material.opacity = 0.03; if (malla.userData.etiqueta) malla.userData.etiqueta.visible = false; }
  const haciaCampo = esPalco ? new THREE.Vector3(0, 0, -1).applyQuaternion(malla.userData.local.quaternion)
    : new THREE.Vector3(-centro.x, 0, -centro.z).normalize();
  const distancia = (esPalco ? (innerWidth < 700 ? 11 : 10) : (innerWidth < 700 ? 17 : 30)) * factorSector();  // en el móvil en vertical, más cerca
  camaraSector = {
    target: centro.clone(),
    pos: esPista ? centro.clone().add(new THREE.Vector3(8, 36, 24).multiplyScalar(factorSector()))
      : centro.clone().addScaledVector(haciaCampo, distancia).add(new THREE.Vector3(0, esPalco ? 1.3 : distancia, 0)),
  };
  limitarAltura();
  destino = { target: camaraSector.target.clone(), pos: camaraSector.pos.clone() };
  botonVolver.style.display = "block";
}

function salirDelSector(volverAVistaGeneral) {
  if (asientosMalla) {
    asientosMalla.parent.remove(asientosMalla);
    asientosMalla.dispose();  // la forma y el material son compartidos: no se tiran
    asientosMalla = null;
  }
  asientoSobre = -1;
  botonVolver.style.display = "none";
  botonPalco.style.display = "none";
  const antes = sectorAbierto;
  estadio?.cerrarPalco();
  estadio?.quitarDetalle();
  if (antes?.userData.butacas) antes.userData.butacas.visible = true;
  sectorAbierto = null;
  if (antes) pintarSector(antes, "normal");  // el cristal del palco vuelve
  if (antes && antes.userData.geo?.pista) { antes.material.opacity = 0.2; if (antes.userData.etiqueta) antes.userData.etiqueta.visible = true; }
  limitarAltura();
  if (volverAVistaGeneral) {
    destino = { target: new THREE.Vector3(0, 0, 0), pos: VISTA_GENERAL.clone() };
  }
}

// ---------- Vista desde el asiento ----------
const etiquetasPista = (ver) => mallasSector.forEach((s) => {
  if (s.userData.etiqueta) s.userData.etiqueta.visible = ver && s !== sectorAbierto;
});
// En un concierto se mira al escenario; en fútbol, al centro del campo
const puntoDeMira = () => tipoEvento === "concierto"
  ? new THREE.Vector3(-(CAMPO.largo / 2 + 2.5), 7, 0) : new THREE.Vector3(0, 0, 0);
function vistaDesdeAsiento(i) {
  const m = new THREE.Matrix4();
  asientosMalla.getMatrixAt(i, m);
  const ojos = new THREE.Vector3().setFromMatrixPosition(m);
  asientosMalla.localToWorld(ojos);  // de coordenadas de la tribuna a las del estadio
  ojos.y += ALTURA_OJOS;
  asientoVista = i;
  ojosVista.copy(ojos);

  modoVista = true;
  miradaLibre = false;
  carritoPlegado = true; actualizarCarrito();  // vista completa: el panel queda en una barra pequeña
  etiquetasPista(false);  // sin letras de sector flotando
  prepararVista(true);
  if (sobre) pintarSector(sobre, "normal");
  if (elegido) pintarSector(elegido, "normal");
  camara.fov = Math.max(FOV_NORMAL, 60);
  camara.updateProjectionMatrix();
  controles.enabled = false;
  tooltip.style.display = "none";
  botonVolver.style.display = "none";
  botonSector.style.display = "block";
  botonPalco.style.display = "none";
  destino = { target: puntoDeMira(), pos: ojos };  // primero mira al centro del campo (o al escenario)
  pedirFoto();
}

// Busca la foto realista del asiento de muestra más cercano y la va cargando mientras viajas al asiento
function pedirFoto() {
  fotoActual = null;
  const miNumero = ++numeroFoto;
  const d = sectorAbierto?.userData.datos;
  if (!d || tipoEvento !== "futbol" || !USAR_FOTOS) return;
  const hermanos = mallasSector
    .map((m) => m.userData.datos)
    .filter((x) => x.zona === d.zona && x.nivel === d.nivel)
    .map((x) => x.sector)
    .sort((a, b) => a.localeCompare(b));
  const archivo = fotoMasCercana(d.zona, d.nivel, hermanos.indexOf(d.sector));
  if (!archivo) return;
  cargarFoto(archivo).then((textura) => {
    if (miNumero !== numeroFoto || !modoVista) return;
    fotoActual = textura;
    if (miradaLibre) activarFoto();  // si ya llegaste, se cambia ahora
  }).catch((error) => console.warn("Sin foto realista, se queda la vista 3D", error));
}

function activarFoto() {
  mostrarFoto(escena, camara, fotoActual);
  notaFoto.style.display = "block";
}

// Al llegar al asiento, la cabeza empieza mirando al campo y ya puedes girarla
function iniciarMiradaLibre() {
  camara.lookAt(puntoDeMira());  // apunta al centro del campo (o al escenario) sin los límites de OrbitControls
  const e = new THREE.Euler().setFromQuaternion(camara.quaternion, "YXZ");
  yaw = e.y;
  pitch = e.x;
  miradaLibre = true;
  if (fotoActual) activarFoto();
}

function salirDeVista() {
  etiquetasPista(true);
  numeroFoto++;
  fotoActual = null;
  ocultarFoto(escena);
  notaFoto.style.display = "none";
  modoVista = false;
  miradaLibre = false;
  prepararVista(false);
  carritoPlegado = false; actualizarCarrito();
  controles.enabled = true;
  camara.fov = FOV_NORMAL;
  camara.updateProjectionMatrix();
  botonSector.style.display = "none";
  if (sectorAbierto && camaraSector) {
    if (esPalcoAbierto()) botonPalco.style.display = "block";
    botonVolver.style.display = "block";
    destino = { target: camaraSector.target.clone(), pos: camaraSector.pos.clone() };
  } else {
    salirDelSector(true);
  }
}

// ---------- Textos en pantalla ----------
function crearCaja(css, clase = "") {
  const d = document.createElement("div");
  d.className = "pnl " + clase;
  d.style.cssText = "position:fixed;z-index:2;" + css;
  document.body.appendChild(d);
  return d;
}

inyectarEstilos();

// Los palcos son sectores "XXX-P01": se muestran como "Palco 1"
const ES_EN = document.documentElement.lang === "en";
const etiquetaSector = (codigo) => {
  const p = /-P(\d+)$/.exec(codigo);
  const pi = /^PIS-([A-F])$/.exec(codigo);
  if (pi) return `${ES_EN ? "Floor" : "Pista"} ${pi[1]}`;
  return p ? `${ES_EN ? "Box" : "Palco"} ${Number(p[1])}` : codigo;
};
const nivelTxt = (n) => (n === "palco" ? (ES_EN ? "Box" : "Palco") : n === "pista" ? (ES_EN ? "Floor" : "Pista") : nombreNivel(n));
const zonaTxt = (z) => (z === "pista" ? (ES_EN ? "Floor" : "Pista") : nombreZona(z));
const esSectorEspecial = (s) => /-P\d+$/.test(s) || /^PIS-[A-F]$/.test(s);  // palco o sector de pista

const leyenda = crearCaja("left:12px;bottom:12px;", "ley");
const hexColor = (c) => "#" + c.toString(16).padStart(6, "0");
const leyendaCompleta =
  `<div class="ley-cuerpo"><div class="ley-zonas">` +
  Object.entries(ZONAS)
    .map(([zona, z]) => `<span class="chip-z" style="--c:${hexColor(z.color)}"><i></i>${nombreZona(zona)}</span>`)
    .join("") +
  `</div><div class="ley-estados">` +
  [["#c4cad8", "ley_libre"], ["#ffd21f", "ley_reservado"], ["#363c55", "ley_ocupado"],
   ["#1e6bff", "ley_elegido"], ["#ff6fb5", "ley_accesible"]]
    .map(([c, k]) => `<span><i class="punto" style="background:${c}"></i>${t(k)}</span>`).join("") +
  `</div><div class="ley-ayuda">` + (matchMedia("(hover: none)").matches
    ? (ES_EN ? "<div>Tap a section, then press “View seats”</div><div>Tap a seat, then “View from here”</div><div>From the seat: drag to look around, pinch to zoom</div>"
             : "<div>Toca un sector y pulsa «Ver asientos»</div><div>Toca un asiento y pulsa «Ver desde aquí»</div><div>Desde el asiento: arrastra para girar, pellizca para el zoom</div>")
    : `<div>${t("ley_doble")}</div><div>${t("ley_v")}</div><div>${t("ley_girar")}</div>`) + `</div>` +
  `<p class="ley-pie">${t("ley_geo")}</p></div>`;

// Plegable: empieza abierta solo en pantallas grandes
let leyendaAbierta = innerWidth >= 1300 && innerHeight >= 700;
function pintarLeyenda() {
  leyenda.classList.toggle("cerrada", !leyendaAbierta);
  leyenda.innerHTML =
    `<button id="alternar-leyenda" class="ley-cab"><span>${ES_EN ? "Legend" : "Leyenda"}</span><i>▾</i></button>` +
    (leyendaAbierta ? leyendaCompleta : "");
  leyenda.querySelector("#alternar-leyenda").addEventListener("click", () => {
    leyendaAbierta = !leyendaAbierta;
    pintarLeyenda();
  });
}
pintarLeyenda();

const tooltip = crearCaja("display:none;pointer-events:none;", "tip");
const panel = crearCaja("right:12px;bottom:12px;display:none;min-width:230px;");
panel.id = "panel-sector";
const carrito = crearCaja("right:12px;top:92px;display:none;width:310px;max-width:calc(100vw - 24px);");
carrito.id = "carrito-pnl";
const botonVolver = crearCaja("left:50%;transform:translateX(-50%);top:44px;display:none;", "pill");
botonVolver.textContent = t("volver_estadio");
botonVolver.addEventListener("click", () => salirDelSector(true));
const botonSector = crearCaja("left:50%;transform:translateX(-50%);top:44px;display:none;", "pill");
botonSector.textContent = t("volver_sector");
botonSector.addEventListener("click", salirDeVista);

// Botón "ver desde aquí": sale al tocar un asiento (en el móvil no hay tecla V)
const botonPalco = crearCaja("left:50%;transform:translateX(-50%);top:140px;display:none;", "pill");
botonPalco.textContent = ES_EN ? "Select the whole box" : "Elegir el palco completo";
botonPalco.addEventListener("click", () => {
  if (!asientosMalla) return;
  asientosMalla.userData.asientos.forEach((a, i) => {
    if (a.estado === "libre" && !seleccion.has(a.id)) alternarAsiento(i);
  });
});
const botonVista = crearCaja("left:50%;transform:translateX(-50%);top:92px;display:none;", "pill");
let asientoTocado = -1;        // último asiento tocado o clicado
let asientoTocadoMalla = null; // de qué sector era, para no confundirlo al cambiar de sector
botonVista.addEventListener("click", () => {
  if (asientoTocado >= 0 && asientoTocadoMalla === asientosMalla && !modoVista) vistaDesdeAsiento(asientoTocado);
});

// Aviso honesto: la foto es del asiento de muestra más cercano, no del asiento exacto
const notaFoto = crearCaja("left:50%;transform:translateX(-50%);top:84px;display:none;max-width:320px;text-align:center;");
notaFoto.innerHTML = document.documentElement.lang === "en"
  ? "<small>Approximate realistic view: photo from the nearest sample seat</small>"
  : "<small>Vista realista aproximada: foto del asiento de muestra más cercano</small>";

// ---------- Móvil ----------
// Las posiciones de móvil viven en ui.js (clase "movil" en <body>). Aquí solo se agrupan los botones:
// arriba una fila de acciones y abajo una barra con Leyenda, Luces y Buscar, para que no se pisen.
const consultaMovil = matchMedia("(max-width: 700px), (max-height: 520px)");
const esMovil = () => consultaMovil.matches;
const sinPasar = matchMedia("(hover: none)");  // pantallas táctiles: no hay "pasar por encima"
function marcarMovil() {
  document.body.classList.toggle("movil", esMovil());
  document.body.classList.toggle("horizontal", innerWidth > innerHeight);
  // En el móvil no se deja bajar la cámara hasta el suelo: el estadio se vería como una tira plana
  limitarAltura();
}
function limitarAltura() {  // a un palco se entra casi de frente: ahí sí se puede bajar la cámara
  controles.maxPolarAngle = esPalcoAbierto() ? Math.PI / 2.05 : esMovil() ? 1.2 : sectorAbierto ? Math.PI / 2.05 : 1.36;  // sin meterse entre los edificios
}
marcarMovil();
addEventListener("resize", marcarMovil);
const acciones = document.createElement("div");
acciones.id = "acciones-movil";
const barraInferior = document.createElement("div");
barraInferior.id = "barra-inferior";
document.body.append(acciones, barraInferior);
acciones.append(...[document.getElementById("volver-web"), botonVolver, botonSector, botonVista, botonPalco].filter(Boolean));
barraInferior.append(leyenda);

// Que el carrito (arriba) y la tarjeta del sector (abajo) nunca se tapen entre sí (solo en ordenador)
function ajustarPaneles() {
  if (esMovil()) return;
  const libre = panel.style.display === "none" ? 0 : panel.offsetHeight + 12;
  carrito.style.maxHeight = `${Math.max(180, innerHeight - 92 - 12 - libre)}px`;
}
new ResizeObserver(ajustarPaneles).observe(panel);
addEventListener("resize", ajustarPaneles);

// Selector de evento (arriba a la izquierda)
const selectorEvento = crearCaja("left:12px;top:44px;", "sel-evento");
try {
  const eventos = eventosWeb ?? await (await fetch("/api/eventos")).json();
  tipoEvento = (eventos.find((e) => e.id === EVENTO_ID) || {}).tipo || null;
  // Las fotos de Blender están desactivadas: se usa la vista 3D limpia del óvalo
  // await prepararFotos(tipoEvento);
  const opciones = eventos
    .map((e) => `<option value="${e.id}"${e.id === EVENTO_ID ? " selected" : ""}>${nombreEvento(e.nombre)}</option>`)
    .join("");
  selectorEvento.innerHTML = `<select id="evento">${opciones}</select>`;
  const lista = selectorEvento.querySelector("#evento");
  lista.addEventListener("change", () => {
    if (reserva) {
      avisar(t("av_cambiar_evento"));
      lista.value = String(EVENTO_ID);
      return;
    }
    location.search = `?evento=${lista.value}`;
  });
} catch (error) {
  console.error(error);
  selectorEvento.style.display = "none";
}

// Cubierta: se ve el estadio por fuera y se quita para elegir sitio en las gradas
const botonTecho = document.createElement("button");
botonTecho.id = "techo-btn";
botonTecho.style.cssText = "position:fixed;left:440px;top:44px;z-index:2;padding:13px 18px;border:1px solid rgba(255,255,255,.3);border-radius:999px;" +
  "font:600 13px/1 'Public Sans',system-ui,sans-serif;cursor:pointer;color:#fff;background:#1b2570;box-shadow:0 6px 18px rgba(0,0,0,.25);";
function pintarBotonTecho() {
  botonTecho.textContent = exterior.puesto ? (ES_EN ? "Remove the roof" : "Quitar cubierta") : (esMovil() ? (ES_EN ? "With roof" : "Con cubierta") : (ES_EN ? "View stadium with roof" : "Ver estadio con cubierta"));
}
function ponerTecho(si, deGolpe = false) {
  if (exterior.puesto === si) return;
  exterior.ponerTecho(si, () => despertar(300), deGolpe);
  pintarBotonTecho();
}
// Con la cubierta solo se mira: se gira y se amplía, pero no se elige sitio. La cámara no se mueve sola
botonTecho.addEventListener("click", () => {
  ponerTecho(!exterior.puesto);
  panel.style.display = "none";
  if (elegido) pintarSector(elegido, "normal");
  elegido = null;
});
pintarBotonTecho();
addEventListener("resize", pintarBotonTecho);
acciones.append(botonTecho);

// Botón de día o de noche, en partidos y conciertos
{
  const botonDia = document.createElement("button");
  botonDia.id = "dia-btn";
  botonDia.style.cssText = "position:fixed;left:12px;top:" + (CONCIERTO ? 228 : 104) + "px;z-index:2;padding:7px 14px;border:1px solid rgba(255,255,255,.35);border-radius:999px;" +
    "font:600 12px 'Public Sans',system-ui,sans-serif;cursor:pointer;color:#fff;background:#1b2570;";
  const pintarBoton = () => {
    const texto = noche ? (ES_EN ? "See it by day" : "Ver de día") : (ES_EN ? "See it at night" : "Ver de noche");
    botonDia.textContent = (noche ? "☀️" : "🌙") + (esMovil() ? "" : " " + texto);
    botonDia.setAttribute("aria-label", texto);
  };
  pintarBoton();
  addEventListener("resize", pintarBoton);
  botonDia.addEventListener("click", () => {
    noche = !noche;
    ambiente.ponerNoche(noche);
    estadio?.ponerNoche(noche, CONCIERTO);
    exterior.ponerNoche(noche, CONCIERTO);
    prepararResplandor();
    pintarBoton();
    despertar(2000);
  });
  barraInferior.append(botonDia);
}

// Botón de idioma ES | EN (no deja cambiar con una reserva en curso)
montarBotonIdioma(() => reserva !== null, avisar);

// Pantalla con las entradas compradas
const pantallaEntradas = document.createElement("div");
pantallaEntradas.style.cssText =
  "position:fixed;inset:0;background:#000d;z-index:5;overflow:auto;padding:24px;display:none;";
document.body.appendChild(pantallaEntradas);

function cerrarEntradas() {
  pantallaEntradas.style.display = "none";
  pantallaEntradas.innerHTML = "";
}

addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (pantallaEntradas.style.display === "block") cerrarEntradas();
    else if (modoVista) salirDeVista();
    else salirDelSector(true);
    return;
  }
  if (e.target instanceof HTMLInputElement) return;  // escribiendo en un campo: nada de atajos
  if ((e.key === "v" || e.key === "V") && asientoSobre >= 0 && !modoVista) {
    vistaDesdeAsiento(asientoSobre);
  }
});

const textoSector = (d) => {
  const pct = d.total ? Math.round((100 * d.libres) / d.total) : 0;
  const pista = d.zona === "pista";
  const c = hexColor(pista ? COLOR_PISTA : (ZONAS[d.zona] || { color: 0xffb21e }).color);
  const palco = d.nivel === "palco";
  const num = palco ? "P" + Number(/-P(\d+)$/.exec(d.sector)?.[1] ?? 0) : String(d.sector).split("-").pop();
  const titulo = palco || pista ? etiquetaSector(d.sector) : t("sector", { sector: d.sector });
  return `<div class="sec-cab" style="--c:${c}"><div class="sec-ins">${num}</div>` +
    `<div><div class="sec-titulo">${titulo}</div>` +
    `<div class="sec-sub" style="margin:0">${pista ? (ES_EN ? "Floor · numbered seats" : "Pista · asientos numerados") : `${nombreZona(d.zona)} · ${nivelTxt(d.nivel)}`}</div></div></div>` +
    `<div class="barra"><i style="width:${pct}%"></i></div>` +
    `<div class="sec-fila"><span>${palco ? (ES_EN ? `${d.libres} of ${d.total} seats free` : `${d.libres} de ${d.total} asientos libres`) : t("libres_de", { libres: d.libres, total: d.total })}</span></div>` +
    `<div class="sec-precio"><span>${t("desde", { precio: "" }).replace(/\s*$/, "")}${palco || pista ? (ES_EN ? " · per seat" : " · por asiento") : ""}</span><b>${euros(d.precio_centimos)}</b></div>`;
};

let temporizadorAviso = null;
function avisar(texto) {
  const aviso = document.getElementById("aviso");
  aviso.textContent = texto;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => { aviso.textContent = TEXTO_AVISO; }, 2500);
}

// ---------- Selección de asientos ----------
function pintarAsientos() {
  if (!asientosMalla) return;
  const color = new THREE.Color();
  asientosMalla.userData.asientos.forEach((a, i) => {
    asientosMalla.setColorAt(i, color.setHex(colorDe(a)));
  });
  asientosMalla.instanceColor.needsUpdate = true;
}

function alternarAsiento(i) {
  if (reserva) {
    avisar(t("av_reserva_activa"));
    return;
  }
  const a = asientosMalla.userData.asientos[i];
  if (a.estado !== "libre") {
    avisar(t("av_no_libre"));
    return;
  }
  if (seleccion.has(a.id)) {
    seleccion.delete(a.id);
  } else {
    if (seleccion.size >= MAX_ASIENTOS) {
      avisar(t("av_maximo", { max: MAX_ASIENTOS }));
      return;
    }
    seleccion.set(a.id, a);
  }
  pintarAsientos();
  actualizarCarrito();
}

function vaciarSeleccion() {
  seleccion.clear();
  pintarAsientos();
  actualizarCarrito();
}

const formatoTiempo = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
};

let carritoPlegado = false;  // el carrito se puede encoger para ver el estadio (y se encoge solo al mirar desde un asiento)
function actualizarCarrito() {
  if (seleccion.size === 0) {
    carrito.style.display = "none";
    return;
  }
  let total = 0;
  const lineas = [...seleccion.values()].map((a) => {
    total += a.precio_centimos;
    return `<div class="lin"><div class="d"><b>${etiquetaSector(a.sector)}</b><small>${t("asiento", { fila: a.fila, numero: a.numero })}</small></div>` +
      `<div class="p">${euros(a.precio_centimos)}</div></div>`;
  });
  const pie = reserva
    ? `<div class="crono"><span>${t("tiempo_restante")}</span><b id="cuenta">${formatoTiempo(reserva.caduca - new Date())}</b></div>` +
      `<input id="email" class="campo" type="email" placeholder="${t("email_ph")}" autocomplete="email">` +
      `<button id="pagar" class="btn btn-main">${t("pagar")}</button>` +
      `<div class="fila-enlace" style="text-align:center"><button id="anular" class="enlace">${ES_EN ? "Cancel hold" : "Anular reserva"}</button></div>` +
      `<small class="nota">${t("no_cobra")}</small>`
    : `<button id="reservar" class="btn btn-main">${t("reservar")}</button>` +
      `<div class="fila-enlace" style="text-align:center"><button id="vaciar" class="enlace">${t("vaciar")}</button></div>`;
  const pasos = `<div class="pasos"><span data-n="1" class="hecho">${ES_EN ? "Seats" : "Asientos"}</span><hr>` +
    `<span data-n="2" class="${reserva ? "hecho" : "on"}">${ES_EN ? "Hold" : "Reserva"}</span><hr>` +
    `<span data-n="3" class="${reserva ? "on" : ""}">${ES_EN ? "Pay" : "Pago"}</span></div>`;
  carrito.innerHTML = pasos +
    `<div class="cesta-cab" id="cesta-cab"><b style="font-size:15px">${reserva ? t("tu_reserva") : t("tu_seleccion").replace(/\s*\(.*$/, "")}</b>` +
    `<span class="n">${seleccion.size}/${MAX_ASIENTOS}<i class="cesta-chev">▾</i></span></div>` +
    `<div class="cesta-lista">${lineas.join("")}</div>` +
    `<div class="total"><span>${t("total", { precio: "" }).replace(/[:：]?\s*$/, "")}</span><span>${euros(total)}</span></div>${pie}`;
  carrito.classList.toggle("plegado", carritoPlegado);
  carrito.querySelector("#cesta-cab").addEventListener("click", () => {
    carritoPlegado = !carritoPlegado;
    carrito.classList.toggle("plegado", carritoPlegado);
  });
  carrito.querySelector("#vaciar")?.addEventListener("click", vaciarSeleccion);
  carrito.querySelector("#reservar")?.addEventListener("click", reservar);
  carrito.querySelector("#pagar")?.addEventListener("click", pagar);
  carrito.querySelector("#anular")?.addEventListener("click", anularReserva);
  const campoEmail = carrito.querySelector("#email");
  if (campoEmail) {
    campoEmail.value = emailEscrito;
    campoEmail.addEventListener("input", () => { emailEscrito = campoEmail.value; });
    campoEmail.addEventListener("keydown", (e) => { if (e.key === "Enter") pagar(); });
  }
  carrito.style.display = "flex";
}

// ---------- Reserva con cuenta atrás ----------
async function refrescarSector() {
  const malla = sectorAbierto;
  if (malla) await entrarEnSector(malla);  // vuelve a pedir los estados a la API
}

async function reservar() {
  if (seleccion.size === 0 || reserva || reservando) return;
  reservando = true;
  try {
    const respuesta = await fetch(`/api/eventos/${EVENTO_ID}/reservas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: SESION, asiento_ids: [...seleccion.keys()] }),
    });
    if (respuesta.status === 409) {
      avisar(t("av_409"));
      vaciarSeleccion();
      await refrescarSector();
      return;
    }
    if (!respuesta.ok) {
      avisar(t("av_reserva_error"));
      return;
    }
    const datos = await respuesta.json();
    reserva = { caduca: new Date(datos.caduca + "Z") };  // la API da hora UTC
    iniciarCuentaAtras();
    actualizarCarrito();
    await refrescarSector();
  } catch (error) {
    console.error(error);
    avisar(t("av_sin_servidor"));
  } finally {
    reservando = false;
  }
}

function iniciarCuentaAtras() {
  clearInterval(intervaloCuenta);
  intervaloCuenta = setInterval(() => {
    const resto = reserva.caduca - new Date();
    if (resto <= 0) {
      expirarReserva();
      return;
    }
    const cuenta = document.getElementById("cuenta");
    if (cuenta) cuenta.textContent = formatoTiempo(resto);
  }, 1000);
}

async function expirarReserva() {
  clearInterval(intervaloCuenta);
  reserva = null;
  seleccion.clear();
  avisar(t("av_caducada"));
  actualizarCarrito();
  await refrescarSector();
}

// Anular la reserva: los asientos quedan libres al momento y se cierra todo el cuadro
async function anularReserva() {
  if (!reserva) return;
  const ids = [...seleccion.keys()];
  try {
    await fetch(`/api/eventos/${EVENTO_ID}/reservas`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: SESION, asiento_ids: ids }),
    });
  } catch (error) {
    console.error(error);  // si el servidor no responde, la reserva caduca sola en 10 minutos
  }
  clearInterval(intervaloCuenta);
  reserva = null;
  seleccion.clear();
  avisar(ES_EN ? "Hold cancelled. The seats are free again." : "Reserva anulada. Los asientos vuelven a estar libres.");
  actualizarCarrito();
  await refrescarSector();
}

// ---------- Pago simulado y entradas ----------
async function pagar() {
  if (!reserva || pagando) return;
  const email = emailEscrito.trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    avisar(t("av_email"));
    return;
  }
  pagando = true;
  try {
    const respuesta = await fetch(`/api/eventos/${EVENTO_ID}/pagos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: SESION, asiento_ids: [...seleccion.keys()], email }),
    });
    if (respuesta.status === 410) {
      await expirarReserva();
      return;
    }
    if (!respuesta.ok) {
      avisar(t("av_pago_error"));
      return;
    }
    const pedido = await respuesta.json();

        try {  // anota los códigos de las entradas en este navegador para "Mis entradas"
      const guardadas = JSON.parse(localStorage.getItem("mis_entradas") || "[]");
      for (const ent of pedido.entradas) guardadas.push(ent.qr_token);
      localStorage.setItem("mis_entradas", JSON.stringify(guardadas));
    } catch { /* sin almacenamiento: las entradas se siguen viendo en pantalla */ }
    
    clearInterval(intervaloCuenta);
    reserva = null;
    seleccion.clear();
    actualizarCarrito();
    await refrescarSector();  // los asientos pagados pasan a gris
    mostrarEntradas(pedido);
  } catch (error) {
    console.error(error);
    avisar(t("av_sin_servidor"));
  } finally {
    pagando = false;
  }
}

function mostrarEntradas(pedido) {
  const tarjetas = pedido.entradas.map((ent) => `
    <div class="entrada">
      <div class="top"><b>${ent.zona === "pista" ? zonaTxt(ent.zona) : `${nombreZona(ent.zona)} · ${nivelTxt(ent.nivel)}`}</b><span>${esSectorEspecial(ent.sector) ? etiquetaSector(ent.sector) : t("ticket_sector", { sector: ent.sector })}</span></div>
      <div class="cuerpo">
        <div class="fila"><span>${t("asiento", { fila: ent.fila, numero: ent.numero })}</span><b>${euros(ent.precio_centimos)}</b></div>
      </div>
      <div class="corte"></div>
      <div class="qr">
        <a href="/entrada.html?t=${ent.qr_token}" target="_blank" rel="noopener">
          <img src="/api/entradas/${ent.qr_token}/qr.svg" alt="${t("qr_alt")}" width="170" height="170">
        </a>
        <a class="d" href="/api/entradas/${ent.qr_token}/qr.svg" download="entrada-${ent.codigo_asiento}.svg">${t("descargar_qr")}</a>
      </div>
    </div>`).join("");
  pantallaEntradas.className = "ent-fondo";
  pantallaEntradas.innerHTML = `
    <div style="max-width:980px;margin:0 auto;color:#fff;font-family:Inter,'Segoe UI',system-ui,sans-serif">
      <div class="ent-cab"><h2>${t("compra_ok")}</h2>
      <p>${t("pedido", { id: pedido.pedido_id, precio: euros(pedido.total_centimos) })}<br>
      <small style="color:#9fb0cf">${t("entradas_demo")}</small></p></div>
      <div class="ent-lista">${tarjetas}</div>
      <button id="cerrar-entradas" class="btn btn-suave" style="margin:28px 0 40px">${t("cerrar")}</button>
    </div>`;
  pantallaEntradas.querySelector("#cerrar-entradas").addEventListener("click", cerrarEntradas);
  pantallaEntradas.style.display = "block";
}

// ---------- Ratón: hover, clic y doble clic ----------
const rayo = new THREE.Raycaster();
const raton = new THREE.Vector2();

function ponerTooltip(e, html) {
  if (sinPasar.matches) return;  // con el dedo no hay "pasar por encima": el cartel se quedaría pegado
  tooltip.innerHTML = html;
  tooltip.style.left = e.clientX + 14 + "px";
  tooltip.style.top = e.clientY + 14 + "px";
  tooltip.style.display = "block";
}

// Distancia a la fachada que hay bajo el puntero: lo que quede detrás no se puede elegir
const distanciaPared = (r) => r.intersectObjects(exterior.paredes, false)[0]?.distance ?? Infinity;
function sectorBajo(r) {
  const toque = r.intersectObjects(mallasSector)[0];
  return toque && toque.distance < distanciaPared(r) ? toque : null;
}
function asientoBajo(r) {
  const toque = r.intersectObject(asientosMalla)[0];
  return toque && toque.distance < distanciaPared(r) ? toque : null;
}

function apuntar(e) {
  raton.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  rayo.setFromCamera(raton, camara);
}

render.domElement.addEventListener("pointermove", (e) => {
  // Desde el asiento: arrastrar gira la cabeza
  if (modoVista) {
    if (miradaLibre && arrastrando && ultimoPunto) {
      yaw += (e.clientX - ultimoPunto[0]) * 0.004;
      pitch = THREE.MathUtils.clamp(pitch + (e.clientY - ultimoPunto[1]) * 0.004, -1.5, 1.5);
      ultimoPunto = [e.clientX, e.clientY];
    }
    return;
  }

  if (arrastrando && inicio && Math.hypot(e.clientX - inicio[0], e.clientY - inicio[1]) > 5) destino = null;  // girar a mano también manda
  if (exterior.puesto) { tooltip.style.display = "none"; return; }  // con la cubierta puesta no hay gradas que señalar
  apuntar(e);
  asientoSobre = -1;

  // 1) ¿Está el ratón sobre un asiento del sector abierto?
  if (asientosMalla) {
    const toque = asientoBajo(rayo);
    if (toque) {
      asientoSobre = toque.instanceId;
      resaltarAsiento(asientoSobre);
      const a = asientosMalla.userData.asientos[asientoSobre];
      ponerTooltip(e, `${t("asiento", { fila: a.fila, numero: a.numero })}<br>${t("estado_" + a.estado)} · ${euros(a.precio_centimos)}` +
        (a.pmr ? `<br>${t("plaza_accesible")}` : "") +
        (a.estado === "libre" ? `<br><small>${t("clic_elegir")}</small>` : "") +
        `<br><small>${t("v_ver_aqui")}</small>`);
      if (sobre && sobre !== elegido) pintarSector(sobre, "normal");
      sobre = null;
      return;
    }
  }

  resaltarAsiento(-1);
  // 2) Si no, ¿sobre un sector?
  const toque = sectorBajo(rayo);
  const nueva = toque ? toque.object : null;
  if (nueva !== sobre) {
    if (sobre && sobre !== elegido) pintarSector(sobre, "normal");
    sobre = nueva;
    if (sobre && sobre !== elegido) pintarSector(sobre, "hover");
  }
  if (sobre && sobre !== sectorAbierto) ponerTooltip(e, textoSector(sobre.userData.datos));  // dentro del sector no hace falta su tarjeta
  else tooltip.style.display = "none";
});

let inicio = null;
render.domElement.addEventListener("pointerdown", (e) => {
  inicio = [e.clientX, e.clientY];
  arrastrando = true;
  ultimoPunto = [e.clientX, e.clientY];
});
render.domElement.addEventListener("pointerup", (e) => {
  arrastrando = false;
  if (tocoPellizco) { inicio = null; if (dedos.size === 0) tocoPellizco = false; return; }
  if (!inicio) return;
  const movido = Math.hypot(e.clientX - inicio[0], e.clientY - inicio[1]);
  inicio = null;
  if (modoVista) return;
  if (movido > 5) return;  // era arrastrar para girar, no un clic
  if (exterior.puesto) {
    avisar(ES_EN ? "Remove the roof to choose your seat" : "Quita la cubierta para elegir asiento");
    return;
  }

  // ¿Clic en un asiento?
  if (asientosMalla) {
    apuntar(e);
    const toque = asientoBajo(rayo);
    if (toque) {
      asientoTocado = toque.instanceId;
      asientoTocadoMalla = asientosMalla;
      const a = asientosMalla.userData.asientos[asientoTocado];
      botonVista.textContent = esMovil() ? (ES_EN ? "View from here" : "Ver desde aquí") : t("ver_desde", { fila: a.fila, numero: a.numero });
      alternarAsiento(toque.instanceId);
      return;
    }
  }

  // Si no, toque o clic en un sector (se calcula aquí: con el dedo no hay "pasar por encima" antes)
  apuntar(e);
  const tocado = sectorBajo(rayo);
  sobre = tocado ? tocado.object : null;
  if (elegido) pintarSector(elegido, "normal");
  elegido = sobre;
  if (elegido) {
    pintarSector(elegido, "elegido");
    if (elegido.userData.bloqueado) {  // zona sin venta (la marca escenario.js)
      panel.innerHTML = `<div class="sec-titulo">${t("sector", { sector: elegido.userData.datos.sector })}</div>` +
        `<div class="sec-sub">${t("zona_restringida")}</div><small>${t("no_disponible_concierto")}</small>`;
    } else {
      panel.innerHTML = textoSector(elegido.userData.datos) +
        `<button id="ver-asientos" class="btn btn-main" style="margin-top:10px">${t("ver_asientos")}</button>`;
      const sectorTocado = elegido;
      panel.querySelector("#ver-asientos").addEventListener("click", () => {
        panel.style.display = "none";  // el cuadro ya cumplió: no se queda tapando
        entrarEnSector(sectorTocado);
      });
    }
    panel.insertAdjacentHTML("beforeend", `<button class="panel-x" aria-label="${ES_EN ? "Close" : "Cerrar"}">×</button>`);
    panel.querySelector(".panel-x").addEventListener("click", () => {
      panel.style.display = "none";
      if (elegido) pintarSector(elegido, "normal");
      elegido = null;
    });
    panel.style.display = sectorAbierto ? "none" : "block";  // dentro de un sector no se muestra: tapaba el carrito
  } else {
    panel.style.display = "none";
  }
});

render.domElement.addEventListener("dblclick", () => {
  if (modoVista) return;
  if (sobre && !exterior.puesto) entrarEnSector(sobre);
});

// Zoom propio: cada paso de rueda cambia un 8 %, sin importar lo grande
// que sea el paso que mande el ratón
let ultimaRueda = 0;
render.domElement.addEventListener("wheel", (e) => {
  e.preventDefault();
  const ahora = performance.now();
  if (ahora - ultimaRueda < 80) return;
  ultimaRueda = ahora;
  const paso = 1 + Math.sign(e.deltaY) * 0.08;

  // Desde el asiento: la rueda cambia el campo de visión (como unos prismáticos)
  if (modoVista) {
    if (miradaLibre) {
      camara.fov = THREE.MathUtils.clamp(camara.fov * paso, 20, 90);
      camara.updateProjectionMatrix();
    }
    return;
  }

  destino = null;  // si amplías tú, la cámara deja de moverse sola
  const desplazamiento = camara.position.clone().sub(controles.target);
  const nueva = THREE.MathUtils.clamp(
    desplazamiento.length() * paso,
    controles.minDistance,
    controles.maxDistance
  );
  desplazamiento.setLength(nueva);
  camara.position.copy(controles.target).add(desplazamiento);
}, { passive: false });

// Pellizco con dos dedos: hace el mismo zoom que la rueda del ratón
function aplicarZoom(paso) {
  if (modoVista) {
    if (miradaLibre) {
      camara.fov = THREE.MathUtils.clamp(camara.fov * paso, 20, 90);
      camara.updateProjectionMatrix();
    }
    return;
  }
  destino = null;
  const desplazamiento = camara.position.clone().sub(controles.target);
  desplazamiento.setLength(
    THREE.MathUtils.clamp(desplazamiento.length() * paso, controles.minDistance, controles.maxDistance)
  );
  camara.position.copy(controles.target).add(desplazamiento);
}

const dedos = new Map();  // dedos que tocan ahora la pantalla: id -> [x, y]
let distanciaDedos = 0;
let huboPellizco = false;

// Estos oyentes van en fase de captura: se ejecutan antes que los de girar y tocar
render.domElement.addEventListener("pointerdown", (e) => {
  if (e.isPrimary) { dedos.clear(); huboPellizco = false; tocoPellizco = false; }  // primer dedo: se olvidan toques que se hubieran quedado colgados
  dedos.set(e.pointerId, [e.clientX, e.clientY]);
  distanciaDedos = 0;
  if (dedos.size >= 2) huboPellizco = true;
}, true);

render.domElement.addEventListener("pointermove", (e) => {
  if (!dedos.has(e.pointerId)) return;
  dedos.set(e.pointerId, [e.clientX, e.clientY]);
  if (dedos.size < 2) return;
  e.stopImmediatePropagation();  // con dos dedos no se gira la cabeza
  const [a, b] = [...dedos.values()];
  const distancia = Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (distanciaDedos > 0 && distancia > 0) {
    aplicarZoom(THREE.MathUtils.clamp(distanciaDedos / distancia, 0.9, 1.1));
  }
  distanciaDedos = distancia;
}, true);

// Levantar los dedos tras pellizcar no cuenta como un toque. Ojo: el aviso de "dedo levantado" NO se
// bloquea, porque OrbitControls lo necesita para olvidar los dedos; si no, después de pellizcar ya no gira.
let tocoPellizco = false;
function soltarDedo(e) {
  dedos.delete(e.pointerId);
  distanciaDedos = 0;
  if (huboPellizco) {
    tocoPellizco = true;
    arrastrando = false;
    inicio = null;
    if (dedos.size === 0) huboPellizco = false;
  }
}
render.domElement.addEventListener("pointerup", soltarDedo, true);
render.domElement.addEventListener("pointercancel", soltarDedo, true);

addEventListener("resize", () => {
  camara.aspect = innerWidth / innerHeight;
  FOV_NORMAL = fovParaPantalla();
  VISTA_GENERAL.copy(VISTA_BASE).multiplyScalar(factorVista());
  if (!modoVista) camara.fov = FOV_NORMAL;
  camara.updateProjectionMatrix();
  render.setSize(innerWidth, innerHeight);
  if (compositor) compositor.setSize(innerWidth, innerHeight);
});

const ultimaPos = new THREE.Vector3(), ultimoGiro = new THREE.Quaternion();
let ultimoFov = 0, ultimoCuadro = 0, sumaCuadros = 0, numCuadros = 0;
// Si el aparato va justo, baja un poco la nitidez para que el giro siga siendo suave
function medirFluidez(ahora) {
  const dt = ahora - ultimoCuadro;
  ultimoCuadro = ahora;
  if (dt > 250 || ahora < 6000 || (dt > 29 && dt < 40 && (sinPasar.matches || !CONCIERTO))) return;
  sumaCuadros += dt;
  if (++numCuadros < 45) return;
  const media = sumaCuadros / numCuadros;
  sumaCuadros = numCuadros = 0;
  const actual = render.getPixelRatio();
  if (media > 30 && actual > 1) {
    const nueva = Math.max(1, actual * 0.8);
    render.setPixelRatio(nueva);
    compositor?.setPixelRatio(nueva);
  }
}

render.setAnimationLoop(() => {
  if (destino) {  // movimiento suave de la cámara
    camara.position.lerp(destino.pos, 0.08);
    controles.target.lerp(destino.target, 0.08);
    if (camara.position.distanceTo(destino.pos) < 0.2) {
      camara.position.copy(destino.pos);
      destino = null;
      if (modoVista) iniciarMiradaLibre();
    }
  }
  if (modoVista && miradaLibre) {
    camara.rotation.set(pitch, yaw, 0, "YXZ");  // girar la cabeza con el ratón
  } else if (modoVista) {
    camara.lookAt(controles.target);  // viajando al asiento: mira al campo sin límites
  } else {
    controles.update();
  }
  botonVista.style.display = (asientosMalla && asientoTocadoMalla === asientosMalla && !modoVista) ? "block" : "none";

  // La bruma empieza siempre más allá del estadio, por lejos que esté la cámara
  botonTecho.style.display = sectorAbierto || modoVista ? "none" : "block";
  const lejos = camara.position.length();
  escena.fog.near = lejos + 350; escena.fog.far = lejos + 2700;

  // El plano cercano se ajusta a la distancia: evita parpadeos en superficies casi pegadas
  const cerca = modoVista ? 0.1 : THREE.MathUtils.clamp(camara.position.distanceTo(controles.target) * 0.03, 0.2, 6);
  if (Math.abs(cerca - camara.near) > cerca * 0.1) { camara.near = cerca; camara.updateProjectionMatrix(); }

  const ahora = performance.now();
  const quieta = camara.position.distanceToSquared(ultimaPos) < 1e-8 && camara.quaternion.angleTo(ultimoGiro) < 1e-5 && camara.fov === ultimoFov;
  if (!quieta) { ultimaPos.copy(camara.position); ultimoGiro.copy(camara.quaternion); ultimoFov = camara.fov; }
  else if (ahora > dibujarHasta) {
    if (!CONCIERTO && (sinPasar.matches || sectorAbierto || modoVista)) { ultimoCuadro = 0; return; }                        // en un partido y sin moverte no hay nada que redibujar
    if ((sinPasar.matches || !CONCIERTO) && ahora - ultimoCuadro < 31) return;        // luces del concierto a 30 imágenes por segundo en el móvil
  }
  medirFluidez(ahora);
  if (!sectorAbierto && !modoVista) ambiente.mover(ahora / 1000);  // tráfico de la autovía
  // Al elegir asiento en un concierto se da más luz: los colores de libre y ocupado se tienen que leer bien
  if (noche && CONCIERTO) render.toneMappingExposure = asientosMalla && !modoVista && !esPalcoAbierto() ? 2.6 : 1.35;
  if (compositor && noche && (!asientosMalla || modoVista)) compositor.render();
  else {
    render.autoClear = true;
    render.render(escena, camara);
    if (asientosMalla && esPalcoAbierto()) {  // el interior del palco va encima, con sus propias luces
      render.autoClear = false;
      render.render(estadio.escenaPalco, camara);
    }
  }
});


// ---------- Búsqueda en lenguaje natural (el código está en busqueda.js) ----------
const { iniciarBusqueda } = await import("/busqueda.js?v=8");
iniciarBusqueda({
  eventoId: EVENTO_ID,
  sectores: mallasSector,
  entrarEnSector,
  alternarAsiento,
  vaciarSeleccion,
  avisar,
  euros,
  hayReserva: () => reserva !== null,
  asientosDelSector: () => asientosMalla,
});


// ---------- Escenario de concierto y zonas sin venta (código en escenario.js) ----------
const { iniciarEscenario } = await import("/escenario.js?v=18");
iniciarEscenario({
  THREE,
  escena,
  campo,
  mallasSector,
  esNoche: () => noche,
  sectorBajo,
  eventoId: EVENTO_ID,
  lienzo: render.domElement,
  camara,
  avisar,
});


// ---------- Datos de la API ----------
try {
  const respuesta = await fetch(`/api/eventos/${EVENTO_ID}/sectores`);
  if (!respuesta.ok) throw new Error("La API respondió " + respuesta.status);
  construirEstadio(await respuesta.json());
} catch (error) {
  console.error(error);
  document.getElementById("aviso").textContent = t("av_sectores_error");
}