// Cuadro de búsqueda en lenguaje natural.
// main.js le pasa (en "app") las funciones que necesita del estadio.
import { t, idioma } from "/i18n.js";

export function iniciarBusqueda(app) {
  const caja = document.createElement("div");
  caja.className = "pnl bus";
  caja.style.cssText =
    "position:fixed;left:50%;transform:translateX(-50%);bottom:12px;z-index:2;" +
    "width:min(560px,calc(100vw - 24px));";

  const resultado = document.createElement("div");
  resultado.className = "bus-res";
  resultado.style.display = "none";

  const fila = document.createElement("div");
  fila.className = "bus-fila";
  const campo = document.createElement("input");
  campo.type = "text";
  campo.maxLength = 200;
  campo.placeholder = t("bus_ph");
  const boton = document.createElement("button");
  boton.textContent = t("bus_buscar");
  fila.append(campo, boton);

  const nota = document.createElement("small");
  nota.className = "bus-nota";
  nota.textContent = t("bus_nota");

  caja.append(resultado, fila, nota);
  document.body.appendChild(caja);

  // Móvil: el buscador se pliega a un botón y se abre al tocarlo, para no tapar el estadio
  const ES_EN = idioma === "en";
  const cerrarMovil = document.createElement("button");
  cerrarMovil.className = "bus-cerrar-movil";
  cerrarMovil.setAttribute("aria-label", ES_EN ? "Close search" : "Cerrar buscador");
  cerrarMovil.textContent = "×";
  caja.append(cerrarMovil);
  const abrirBoton = document.createElement("button");
  abrirBoton.className = "bus-abrir";
  abrirBoton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
    (ES_EN ? "Search seats" : "Buscar asientos");
  (document.getElementById("barra-inferior") || document.body).append(abrirBoton);
  function abrirBusqueda() { caja.classList.add("abierto"); }
  function cerrarBusqueda() { caja.classList.remove("abierto"); campo.blur(); }
  abrirBoton.addEventListener("click", () => { abrirBusqueda(); campo.focus(); });
  cerrarMovil.addEventListener("click", cerrarBusqueda);

  function linea(texto, clase = "") {
    const d = document.createElement("div");
    d.className = clase;
    d.textContent = texto;
    return d;
  }

  function describir(p) {
    const filas = [...new Set(p.asientos.map((a) => a.fila))];
    const numeros = p.asientos.map((a) => a.numero);
    const precios = new Set(p.asientos.map((a) => a.precio_centimos));
    const donde = filas.length === 1
      ? t(numeros.length > 1 ? "bus_fila_varios" : "bus_fila_uno", { fila: filas[0], numeros: numeros.join(", ") })
      : p.asientos.map((a) => t("bus_fila_suelto", { fila: a.fila, numero: a.numero })).join(" · ");
    const cadaUno = precios.size === 1 ? t("bus_cada_uno", { precio: app.euros([...precios][0]) }) : "";
    return t("bus_descripcion", { sector: p.sector, donde, cada: cadaUno, total: app.euros(p.total_centimos) });
  }

  // Lleva la cámara al sector y marca los asientos propuestos
  async function elegir(p) {
    if (app.hayReserva()) {
      app.avisar(t("av_reserva_activa"));
      return;
    }
    const malla = app.sectores.find((m) => m.userData.datos.sector === p.sector);
    if (!malla) {
      app.avisar(t("bus_no_sector"));
      return;
    }
    app.vaciarSeleccion();
    await app.entrarEnSector(malla);
    const dibujados = app.asientosDelSector();
    if (!dibujados) return;
    const ids = new Set(p.asientos.map((a) => a.id));
    dibujados.userData.asientos.forEach((a, i) => {
      if (ids.has(a.id)) app.alternarAsiento(i);
    });
    cerrar();  // ya has elegido: se quitan las opciones
    cerrarBusqueda();  // en el móvil el buscador se pliega para ver los asientos
  }

  function cerrar() {
    resultado.replaceChildren();
    resultado.style.display = "none";
  }

  function mostrar(datos) {
    resultado.replaceChildren();
    resultado.style.display = "grid";
    const cabecera = document.createElement("div");
    cabecera.className = "bus-ent";
    const botonCerrar = document.createElement("button");
    botonCerrar.className = "bus-x";
    botonCerrar.textContent = t("bus_cerrar");
    botonCerrar.addEventListener("click", cerrar);
    cabecera.append(linea(datos.entendido), botonCerrar);
    resultado.append(cabecera);
    for (const aviso of datos.avisos) resultado.append(linea("⚠ " + aviso, "bus-av"));
    resultado.append(linea(datos.explicacion));
    datos.propuestas.forEach((p, i) => {
      const b = document.createElement("button");
      b.className = "bus-opcion";
      b.textContent = t("bus_opcion", { n: i + 1, desc: describir(p) });
      b.addEventListener("click", () => elegir(p));
      resultado.append(b);
    });
  }

  let buscando = false;
  async function buscar() {
    const q = campo.value.trim();
    if (!q || buscando) return;
    abrirBusqueda();
    buscando = true;
    boton.disabled = true;
    boton.textContent = t("bus_buscando");
    try {
      const respuesta = await fetch(`/api/eventos/${app.eventoId}/buscar?q=${encodeURIComponent(q)}&lang=${idioma}`);
      if (!respuesta.ok) {
        resultado.replaceChildren(linea(t("bus_error")));
        resultado.style.display = "grid";
        return;
      }
      mostrar(await respuesta.json());
    } catch (error) {
      console.error(error);
      resultado.replaceChildren(linea(t("av_sin_servidor")));
      resultado.style.display = "grid";
    } finally {
      buscando = false;
      boton.disabled = false;
      boton.textContent = t("bus_buscar");
    }
  }

  boton.addEventListener("click", buscar);
  campo.addEventListener("keydown", (e) => {
    if (e.key === "Enter") buscar();
    if (e.key === "Escape") { cerrar(); cerrarBusqueda(); }
  });

  // Si llegas desde la portada con ?q=..., se busca solo
  const frasePortada = new URLSearchParams(location.search).get("q");
  if (frasePortada) { campo.value = frasePortada.slice(0, 200); buscar(); }
}
