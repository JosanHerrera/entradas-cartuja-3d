"use strict";

const NOMBRE_ZONA = { preferencia: "Preferencia", fondo: "Fondo", gol_norte: "Gol Norte", gol_sur: "Gol Sur" };
const NOMBRE_NIVEL = {
  baja_nueva: "Baja nueva", baja_antigua: "Baja antigua", media: "Media",
  alta_inferior: "Alta inferior", alta_superior: "Alta superior",
};
const ORDEN_ZONA = Object.keys(NOMBRE_ZONA);   // solo las 4 gradas: son las que se pueden bloquear
// La pista y los palcos son zonas/niveles extra: salen en las tablas, pero no en "Zonas sin venta"
const TODAS_ZONAS = { ...NOMBRE_ZONA, pista: "Pista" };
const TODOS_NIVELES = { ...NOMBRE_NIVEL, palco: "Palcos", pista: "Pista" };
const ORDEN_ZONA_TABLA = Object.keys(TODAS_ZONAS);
const ORDEN_NIVEL_TABLA = Object.keys(TODOS_NIVELES);
const fechaBonita = (f) => {
  const d = new Date(f);
  return isNaN(d) ? String(f).slice(0, 16) : d.toLocaleString("es-ES", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

let clave = sessionStorage.getItem("clave_admin") || "";
let eventos = [];
let seleccionado = null;  // id del evento cuyo detalle se muestra

const $ = (id) => document.getElementById(id);
const euros = (c) => (c / 100).toFixed(2).replace(".", ",") + " €";

// Crea un elemento. El texto siempre va con textContent (los nombres de evento los escribe una persona).
function el(etiqueta, texto = "", propiedades = {}) {
  const e = document.createElement(etiqueta);
  if (texto !== "") e.textContent = texto;
  for (const [k, v] of Object.entries(propiedades)) e[k] = v;
  return e;
}

let temporizadorMensaje = null;
function mensaje(texto, error = false) {
  const m = $("mensaje");
  m.textContent = texto;
  m.className = error ? "error" : "ok";
  m.hidden = false;
  clearTimeout(temporizadorMensaje);
  temporizadorMensaje = setTimeout(() => { m.hidden = true; }, 5000);
}

async function api(ruta, opciones = {}) {
  const respuesta = await fetch(ruta, {
    ...opciones,
    headers: { "X-Admin-Token": clave, "Content-Type": "application/json" },
  });
  if (respuesta.status === 401) {
    const error = new Error("Clave incorrecta");
    error.sinPermiso = true;
    throw error;
  }
  if (!respuesta.ok) {
    let texto = "Error " + respuesta.status;
    try {
      const d = (await respuesta.json()).detail;
      texto = Array.isArray(d) ? d.map((x) => x.msg).join("; ") : d || texto;
    } catch { /* sin detalle */ }
    throw new Error(texto);
  }
  return respuesta.json();
}

function mostrarPanel(si) {
  $("login").hidden = si;
  $("panel").hidden = !si;
}

function salir() {
  clave = "";
  sessionStorage.removeItem("clave_admin");
  seleccionado = null;
  $("detalle").hidden = true;
  mostrarPanel(false);
}

// ---------- Eventos ----------
async function cargarEventos() {
  eventos = await api("/api/admin/eventos");
  pintarEventos();
  const lista = $("ev-copiar");
  lista.replaceChildren(el("option", "El primer evento", { value: "" }));
  for (const e of eventos) lista.append(el("option", e.nombre, { value: String(e.id) }));
  if (seleccionado !== null) await verDetalle(seleccionado);
}

function pintarEventos() {
  const cuerpo = $("tabla-eventos");
  cuerpo.replaceChildren();
  for (const e of eventos) {
    const ocupadas = e.vendidos + e.reservados;
    const porcentaje = e.total_asientos ? (100 * ocupadas) / e.total_asientos : 0;
    const barra = el("span", "", { className: "barra" });
    const relleno = el("span");
    relleno.style.width = Math.min(100, porcentaje) + "%";
    barra.append(relleno);

    const detalle = el("button", "Detalle");
    detalle.addEventListener("click", () => verDetalle(e.id, true));
    const reiniciar = el("button", "Reiniciar", { className: "peligro" });
    reiniciar.addEventListener("click", () => reiniciarEvento(e));

    const fila = el("tr");
    const celdas = [
      [el("td", e.nombre)],
      [el("td", fechaBonita(e.fecha))],
      [el("td", String(e.vendidos), { className: "num" })],
      [el("td", String(e.reservados), { className: "num" })],
      [el("td", String(e.libres), { className: "num" })],
      [(() => { const td = el("td"); td.append(barra, " " + porcentaje.toFixed(1) + " %"); return td; })()],
      [el("td", euros(e.ingresos_centimos), { className: "num" })],
      [(() => { const td = el("td"); td.append(detalle, " ", reiniciar); return td; })()],
    ];
    for (const [celda] of celdas) fila.append(celda);
    cuerpo.append(fila);
  }
}

async function reiniciarEvento(e) {
  if (!confirm(`¿Borrar TODAS las compras y reservas de «${e.nombre}»?\nLos asientos volverán a quedar libres.`)) return;
  try {
    const r = await api(`/api/admin/eventos/${e.id}/reiniciar`, { method: "POST" });
    mensaje(`Reiniciado: ${r.entradas} entradas, ${r.pedidos} pedidos y ${r.reservas} reservas borradas`);
    await cargarEventos();
  } catch (error) {
    mensaje(error.message, true);
  }
}

// ---------- Detalle: ocupación y precios ----------
async function verDetalle(id, desplazar = false) {
  seleccionado = id;
  const [ocupacion, precios] = await Promise.all([
    api(`/api/admin/eventos/${id}/ocupacion`),
    api(`/api/admin/eventos/${id}/precios`),
  ]);
  const precioDe = new Map(precios.map((p) => [p.zona + "|" + p.nivel, p.precio_centimos]));
  const pos = (lista, v) => { const i = lista.indexOf(v); return i < 0 ? 99 : i; };
  ocupacion.sort((a, b) => pos(ORDEN_ZONA_TABLA, a.zona) - pos(ORDEN_ZONA_TABLA, b.zona)
    || pos(ORDEN_NIVEL_TABLA, a.nivel) - pos(ORDEN_NIVEL_TABLA, b.nivel));

  const evento = eventos.find((e) => e.id === id);
  $("detalle-titulo").textContent = "Ocupación y precios · " + (evento ? evento.nombre : id);
  const cuerpo = $("tabla-detalle");
  cuerpo.replaceChildren();
  for (const f of ocupacion) {
    const centimos = precioDe.get(f.zona + "|" + f.nivel);
    const campo = el("input", "", { type: "text", className: "precio", size: 8 });
    campo.setAttribute("inputmode", "decimal");  // en el móvil sale el teclado de números
    campo.value = (centimos / 100).toFixed(2).replace(".", ",");
    campo.dataset.zona = f.zona;
    campo.dataset.nivel = f.nivel;
    campo.dataset.original = String(centimos);
    const tdPrecio = el("td", "", { className: "num" });
    tdPrecio.append(campo);

    const fila = el("tr");
    fila.append(
      el("td", TODAS_ZONAS[f.zona] || f.zona), el("td", TODOS_NIVELES[f.nivel] || f.nivel),
      el("td", String(f.total), { className: "num" }), el("td", String(f.vendidos), { className: "num" }),
      el("td", String(f.reservados), { className: "num" }), el("td", String(f.libres), { className: "num" }),
      el("td", euros(f.ingresos_centimos), { className: "num" }), tdPrecio,
    );
    cuerpo.append(fila);
  }
  await cargarBloqueo(id);
  $("detalle").hidden = false;
  if (desplazar) $("detalle").scrollIntoView({ behavior: "smooth", block: "start" });
}

async function guardarPrecios() {
  if (seleccionado === null) return;
  const cambios = [];
  for (const campo of document.querySelectorAll("#tabla-detalle input.precio")) {
    const centimos = Math.round(parseFloat(campo.value.replace(",", ".")) * 100);
    if (!Number.isFinite(centimos) || centimos < 100 || centimos > 1000000) {
      mensaje("Cada precio debe estar entre 1 € y 10.000 €", true);
      return;
    }
    if (String(centimos) !== campo.dataset.original) {
      cambios.push({ zona: campo.dataset.zona, nivel: campo.dataset.nivel, precio_centimos: centimos });
    }
  }
  if (cambios.length === 0) {
    mensaje("No hay precios cambiados");
    return;
  }
  try {
    await api(`/api/admin/eventos/${seleccionado}/precios`, {
      method: "PUT", body: JSON.stringify({ precios: cambios }),
    });
    mensaje(`Precios guardados (${cambios.length})`);
    await verDetalle(seleccionado);
  } catch (error) {
    mensaje(error.message, true);
  }
}

// ---------- Zonas sin venta (detrás del escenario, etc.) ----------
let panelBloqueo = null;

function crearPanelBloqueo() {
  const panel = el("div", "", { id: "bloqueo" });
  panel.style.cssText = "margin:0 0 14px;padding:10px 12px;border:1px solid #334;border-radius:8px;";
  panel.append(el("strong", "Zonas sin venta"));
  panel.append(el("div", "Las zonas marcadas no se pueden comprar y salen en gris oscuro en el estadio 3D.",
    { className: "ayuda" }));
  const casillas = el("div");
  casillas.style.cssText = "display:flex;flex-wrap:wrap;gap:16px;margin:8px 0;";
  for (const zona of ORDEN_ZONA) {
    const etiqueta = el("label");
    etiqueta.style.cssText = "display:flex;gap:6px;align-items:center;";
    const casilla = el("input", "", { type: "checkbox", value: zona });
    casilla.dataset.zona = zona;
    etiqueta.append(casilla, NOMBRE_ZONA[zona]);
    casillas.append(etiqueta);
  }
  const boton = el("button", "Guardar zonas sin venta", { id: "guardar-bloqueo" });
  boton.addEventListener("click", guardarBloqueo);
  panel.append(casillas, boton, " ", el("span", "", { id: "bloqueo-resumen" }));
  return panel;
}

async function cargarBloqueo(id) {
  if (!panelBloqueo) {
    panelBloqueo = crearPanelBloqueo();
    $("detalle-titulo").after(panelBloqueo);
  }
  const datos = await api(`/api/eventos/${id}/escenario`);
  const marcadas = new Set(datos.zonas_bloqueadas);
  for (const casilla of panelBloqueo.querySelectorAll("input[type=checkbox]")) {
    casilla.checked = marcadas.has(casilla.dataset.zona);
  }
  const evento = eventos.find((e) => e.id === id);
  $("bloqueo-resumen").textContent = evento ? `Asientos bloqueados ahora: ${evento.bloqueados}` : "";
}

async function guardarBloqueo() {
  if (seleccionado === null) return;
  const zonas = [...panelBloqueo.querySelectorAll("input[type=checkbox]:checked")].map((c) => c.value);
  try {
    const r = await api(`/api/admin/eventos/${seleccionado}/escenario`, {
      method: "PUT", body: JSON.stringify({ zonas_bloqueadas: zonas }),
    });
    let texto = `Zonas sin venta guardadas: ${r.bloqueados_nuevos} asientos bloqueados, ${r.liberados} liberados`;
    if (r.omitidos > 0) texto += `. ${r.omitidos} ya estaban vendidos o reservados y no se tocan`;
    mensaje(texto);
    await cargarEventos();
  } catch (error) {
    mensaje(error.message, true);
  }
}

// ---------- Crear evento ----------
async function crearEvento(e) {
  e.preventDefault();
  const origen = $("ev-copiar").value;
  const datos = {
    nombre: $("ev-nombre").value.trim(),
    tipo: $("ev-tipo").value,
    fecha: $("ev-fecha").value,
    multiplicador: parseFloat($("ev-mult").value) || 1,
  };
  if (origen) datos.copiar_precios_de = Number(origen);
  try {
    const nuevo = await api("/api/admin/eventos", { method: "POST", body: JSON.stringify(datos) });
    mensaje(`Evento creado: ${nuevo.nombre}`);
    $("form-evento").reset();
    seleccionado = nuevo.id;
    await cargarEventos();
  } catch (error) {
    mensaje(error.message, true);
  }
}

// ---------- Entrar ----------
async function entrar() {
  clave = $("clave").value.trim();
  try {
    await cargarEventos();
    sessionStorage.setItem("clave_admin", clave);
    $("clave").value = "";
    mostrarPanel(true);
  } catch (error) {
    mensaje(error.sinPermiso ? "Clave incorrecta" : error.message, true);
  }
}

$("entrar").addEventListener("click", entrar);
$("clave").addEventListener("keydown", (e) => { if (e.key === "Enter") entrar(); });
$("salir").addEventListener("click", salir);
$("guardar-precios").addEventListener("click", guardarPrecios);
$("form-evento").addEventListener("submit", crearEvento);

if (clave) {  // si ya entraste en esta pestaña, no pide la clave otra vez
  cargarEventos().then(() => mostrarPanel(true)).catch(() => salir());
}