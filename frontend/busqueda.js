// Cuadro de búsqueda en lenguaje natural.
// main.js le pasa (en "app") las funciones que necesita del estadio.
import { t, idioma } from "/i18n.js";

export function iniciarBusqueda(app) {
  const caja = document.createElement("div");
  caja.style.cssText =
    "position:fixed;left:50%;transform:translateX(-50%);bottom:12px;z-index:2;" +
    "width:min(540px,calc(100vw - 24px));background:#000c;padding:8px 12px;" +
    "border-radius:8px;font-size:13px;line-height:1.5;";

  const resultado = document.createElement("div");
  resultado.style.cssText = "margin-bottom:6px;max-height:40vh;overflow:auto;";

  const fila = document.createElement("div");
  fila.style.cssText = "display:flex;gap:6px;";
  const campo = document.createElement("input");
  campo.type = "text";
  campo.maxLength = 200;
  campo.placeholder = t("bus_ph");
  campo.style.cssText = "flex:1;padding:6px;min-width:0;";
  const boton = document.createElement("button");
  boton.textContent = t("bus_buscar");
  boton.style.cssText = "cursor:pointer;padding:6px 10px;";
  fila.append(campo, boton);

  const nota = document.createElement("small");
  nota.textContent = t("bus_nota");

  caja.append(resultado, fila, nota);
  document.body.appendChild(caja);

  function linea(texto, css = "") {
    const d = document.createElement("div");
    d.style.cssText = css;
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
  }

  function cerrar() {
    resultado.replaceChildren();
  }

  function mostrar(datos) {
    resultado.replaceChildren();
    const cabecera = document.createElement("div");
    cabecera.style.cssText = "display:flex;justify-content:space-between;gap:8px;";
    const botonCerrar = document.createElement("button");
    botonCerrar.textContent = t("bus_cerrar");
    botonCerrar.style.cssText = "cursor:pointer;padding:2px 8px;flex:none;";
    botonCerrar.addEventListener("click", cerrar);
    cabecera.append(linea(datos.entendido, "color:#9fd3ff"), botonCerrar);
    resultado.append(cabecera);
    for (const aviso of datos.avisos) resultado.append(linea("⚠ " + aviso));
    resultado.append(linea(datos.explicacion, "margin:4px 0"));
    datos.propuestas.forEach((p, i) => {
      const b = document.createElement("button");
      b.style.cssText = "display:block;width:100%;text-align:left;margin:4px 0;padding:6px;cursor:pointer;";
      b.textContent = t("bus_opcion", { n: i + 1, desc: describir(p) });
      b.addEventListener("click", () => elegir(p));
      resultado.append(b);
    });
  }

  let buscando = false;
  async function buscar() {
    const q = campo.value.trim();
    if (!q || buscando) return;
    buscando = true;
    boton.disabled = true;
    boton.textContent = t("bus_buscando");
    try {
            const respuesta = await fetch(`/api/eventos/${app.eventoId}/buscar?q=${encodeURIComponent(q)}&lang=${idioma}`);
      if (!respuesta.ok) {
        resultado.replaceChildren(linea(t("bus_error")));
        return;
      }
      mostrar(await respuesta.json());
    } catch (error) {
      console.error(error);
      resultado.replaceChildren(linea(t("av_sin_servidor")));
    } finally {
      buscando = false;
      boton.disabled = false;
      boton.textContent = t("bus_buscar");
    }
  }

  boton.addEventListener("click", buscar);
  campo.addEventListener("keydown", (e) => {
    if (e.key === "Enter") buscar();
    if (e.key === "Escape") cerrar();
  });
}

const frasePortada = new URLSearchParams(location.search).get("q");
if (frasePortada) { campo.value = frasePortada.slice(0, 200); buscar(); }