import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const EVENTO_ID = 1;
const MAX_ASIENTOS = 8;  // el mismo límite que la API
const TEXTO_AVISO = "Maqueta no oficial. Datos de demostración.";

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

const COLORES_ASIENTO = { libre: 0x2ecc71, reservado: 0xf1c40f, vendido: 0x7f8c8d };
const COLOR_ELEGIDO = 0x00d4ff;
const VISTA_GENERAL = new THREE.Vector3(0, 190, 260);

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

const escena = new THREE.Scene();
escena.background = new THREE.Color(0x0b1020);

const camara = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 2000);
camara.position.copy(VISTA_GENERAL);

const render = new THREE.WebGLRenderer({ antialias: true });
render.setSize(innerWidth, innerHeight);
render.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(render.domElement);

const controles = new OrbitControls(camara, render.domElement);
controles.target.set(0, 0, 0);
controles.maxPolarAngle = Math.PI / 2.05;
controles.minDistance = 10;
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

// ---------- Estado ----------
const mallasSector = [];      // los sectores, para saber cuál toca el ratón
const seleccion = new Map();  // asientos elegidos: id -> asiento
let sobre = null;             // sector bajo el ratón
let elegido = null;           // sector seleccionado con un clic
let asientosMalla = null;     // asientos dibujados del sector abierto
let destino = null;           // hacia dónde se mueve la cámara
let reserva = null;           // reserva activa: { caduca: Date }
let intervaloCuenta = null;
let sectorAbierto = null;     // sector en el que estás dentro
let reservando = false;       // evita pulsar el botón dos veces seguidas

// ---------- Sectores ----------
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

// ---------- Asientos de un sector ----------
const colorDe = (a) => seleccion.has(a.id) ? COLOR_ELEGIDO : COLORES_ASIENTO[a.estado];

function dibujarAsientos(malla, asientos) {
  const p = malla.geometry.parameters;  // width, height, depth del sector
  const porFila = {};
  for (const a of asientos) (porFila[a.fila] ??= []).push(a);
  const filas = Object.keys(porFila).map(Number).sort((a, b) => a - b);

  const inst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 0.3, 1),
    new THREE.MeshStandardMaterial({ color: 0xffffff }),
    asientos.length
  );
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  const orden = [];
  let k = 0;
  const dz = p.depth / filas.length;

  filas.forEach((f, ri) => {
    const lista = porFila[f].sort((a, b) => a.numero - b.numero);
    const dx = p.width / lista.length;
    const z = malla.position.z - p.depth / 2 + dz * (ri + 0.5);
    lista.forEach((a, ci) => {
      const x = malla.position.x - p.width / 2 + dx * (ci + 0.5);
      m.makeScale(dx * 0.75, 1, dz * 0.7).setPosition(x, p.height + 0.15, z);
      inst.setMatrixAt(k, m);
      inst.setColorAt(k, color.setHex(colorDe(a)));
      orden[k] = a;
      k++;
    });
  });
  inst.userData.asientos = orden;
  malla.parent.add(inst);  // misma posición y giro que la tribuna
  asientosMalla = inst;
}

async function entrarEnSector(malla) {
  salirDelSector(false);
  sectorAbierto = malla;
  const d = malla.userData.datos;
  const respuesta = await fetch(`/api/eventos/${EVENTO_ID}/sectores/${d.sector}/asientos`);
  if (!respuesta.ok) return;
  const asientos = await respuesta.json();
  asientos.forEach((a) => { a.sector = d.sector; });
  dibujarAsientos(malla, asientos);

  const centro = new THREE.Vector3();
  malla.getWorldPosition(centro);
  centro.y = malla.geometry.parameters.height;  // la superficie donde están los asientos
  const haciaCampo = new THREE.Vector3(-centro.x, 0, -centro.z).normalize();
  destino = {
    target: centro.clone(),
    pos: centro.clone().addScaledVector(haciaCampo, 30).add(new THREE.Vector3(0, 30, 0)),
  };
  botonVolver.style.display = "block";
}

function salirDelSector(volverAVistaGeneral) {
  if (asientosMalla) {
    asientosMalla.parent.remove(asientosMalla);
    asientosMalla.geometry.dispose();
    asientosMalla.material.dispose();
    asientosMalla.dispose();
    asientosMalla = null;
  }
  botonVolver.style.display = "none";
  sectorAbierto = null;
  if (volverAVistaGeneral) {
    destino = { target: new THREE.Vector3(0, 0, 0), pos: VISTA_GENERAL.clone() };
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
  "<br><small>Doble clic en un sector para ver sus asientos</small>" +
  "<br><span style='color:#2ecc71'>■</span> Libre <span style='color:#f1c40f'>■</span> Reservado " +
  "<span style='color:#7f8c8d'>■</span> Ocupado <span style='color:#00d4ff'>■</span> Elegido" +
  "<br><small>Geometría estimada / demo</small>";

const tooltip = crearCaja("display:none;pointer-events:none;");
const panel = crearCaja("right:12px;bottom:12px;display:none;min-width:180px;");
const carrito = crearCaja("right:12px;top:36px;display:none;min-width:240px;");
const botonVolver = crearCaja("left:50%;transform:translateX(-50%);top:36px;display:none;cursor:pointer;");
botonVolver.textContent = "← Volver al estadio";
botonVolver.addEventListener("click", () => salirDelSector(true));
addEventListener("keydown", (e) => { if (e.key === "Escape") salirDelSector(true); });

const euros = c => (c / 100).toFixed(2).replace(".", ",") + " €";
const textoSector = d =>
  `<b>Sector ${d.sector}</b><br>${ZONAS[d.zona].nombre} · ${d.nivel.replace("_", " ")}<br>` +
  `${d.libres} libres de ${d.total}<br>Desde ${euros(d.precio_centimos)}`;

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
    avisar("Tienes una reserva activa");
    return;
  }
  const a = asientosMalla.userData.asientos[i];
  if (a.estado !== "libre") {
    avisar("Ese asiento no está libre");
    return;
  }
  if (seleccion.has(a.id)) {
    seleccion.delete(a.id);
  } else {
    if (seleccion.size >= MAX_ASIENTOS) {
      avisar(`Máximo ${MAX_ASIENTOS} asientos por compra`);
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

function actualizarCarrito() {
  if (seleccion.size === 0) {
    carrito.style.display = "none";
    return;
  }
  let total = 0;
  const lineas = [...seleccion.values()].map((a) => {
    total += a.precio_centimos;
    return `${a.sector} · Fila ${a.fila} · Asiento ${a.numero} · ${euros(a.precio_centimos)}`;
  });
  const pie = reserva
    ? `Tiempo restante: <b id="cuenta">${formatoTiempo(reserva.caduca - new Date())}</b>`
    : `<button id="reservar" style="cursor:pointer;padding:6px 10px;margin-top:4px">Reservar 10 minutos</button>` +
      `<br><a id="vaciar" style="cursor:pointer;text-decoration:underline">Vaciar selección</a>`;
  carrito.innerHTML =
    `<b>${reserva ? "Tu reserva" : "Tu selección"} (${seleccion.size}/${MAX_ASIENTOS})</b><br>${lineas.join("<br>")}` +
    `<br><b>Total: ${euros(total)}</b><br>${pie}`;
  carrito.querySelector("#vaciar")?.addEventListener("click", vaciarSeleccion);
  carrito.querySelector("#reservar")?.addEventListener("click", reservar);
  carrito.style.display = "block";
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
      avisar("Alguien reservó antes algún asiento. Elige otros");
      vaciarSeleccion();
      await refrescarSector();
      return;
    }
    if (!respuesta.ok) {
      avisar("No se pudo reservar. Inténtalo de nuevo");
      return;
    }
    const datos = await respuesta.json();
    reserva = { caduca: new Date(datos.caduca + "Z") };  // la API da hora UTC
    iniciarCuentaAtras();
    actualizarCarrito();
    await refrescarSector();
  } catch (error) {
    console.error(error);
    avisar("No se pudo conectar con el servidor");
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
  avisar("La reserva ha caducado");
  actualizarCarrito();
  await refrescarSector();
}

// ---------- Ratón: hover, clic y doble clic ----------
const rayo = new THREE.Raycaster();
const raton = new THREE.Vector2();

function ponerTooltip(e, html) {
  tooltip.innerHTML = html;
  tooltip.style.left = e.clientX + 14 + "px";
  tooltip.style.top = e.clientY + 14 + "px";
  tooltip.style.display = "block";
}

function apuntar(e) {
  raton.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  rayo.setFromCamera(raton, camara);
}

render.domElement.addEventListener("pointermove", (e) => {
  apuntar(e);

  // 1) ¿Está el ratón sobre un asiento del sector abierto?
  if (asientosMalla) {
    const toque = rayo.intersectObject(asientosMalla)[0];
    if (toque) {
      const a = asientosMalla.userData.asientos[toque.instanceId];
      ponerTooltip(e, `Fila ${a.fila} · Asiento ${a.numero}<br>${a.estado} · ${euros(a.precio_centimos)}` +
        (a.pmr ? "<br>♿ Plaza accesible" : "") +
        (a.estado === "libre" ? "<br><small>Clic para elegir</small>" : ""));
      if (sobre && sobre !== elegido) sobre.material.emissive.setHex(0x000000);
      sobre = null;
      return;
    }
  }

  // 2) Si no, ¿sobre un sector?
  const toque = rayo.intersectObjects(mallasSector)[0];
  const nueva = toque ? toque.object : null;
  if (nueva !== sobre) {
    if (sobre && sobre !== elegido) sobre.material.emissive.setHex(0x000000);
    sobre = nueva;
    if (sobre && sobre !== elegido) sobre.material.emissive.setHex(0x444444);
  }
  if (sobre) ponerTooltip(e, textoSector(sobre.userData.datos));
  else tooltip.style.display = "none";
});

let inicio = null;
render.domElement.addEventListener("pointerdown", (e) => { inicio = [e.clientX, e.clientY]; });
render.domElement.addEventListener("pointerup", (e) => {
  if (!inicio) return;
  const movido = Math.hypot(e.clientX - inicio[0], e.clientY - inicio[1]);
  inicio = null;
  if (movido > 5) return;  // era arrastrar para girar, no un clic

  // ¿Clic en un asiento?
  if (asientosMalla) {
    apuntar(e);
    const toque = rayo.intersectObject(asientosMalla)[0];
    if (toque) {
      alternarAsiento(toque.instanceId);
      return;
    }
  }

  // Si no, clic en un sector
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

render.domElement.addEventListener("dblclick", () => {
  if (sobre) entrarEnSector(sobre);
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
  if (destino) {  // movimiento suave de la cámara
    camara.position.lerp(destino.pos, 0.08);
    controles.target.lerp(destino.target, 0.08);
    if (camara.position.distanceTo(destino.pos) < 0.2) destino = null;
  }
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