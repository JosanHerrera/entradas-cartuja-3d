// Textos de la web en español e inglés. El resto del código solo llama a t("clave").
// Los datos (nombres de eventos) vienen del servidor y no se traducen.

const TEXTOS = {
  es: {
    titulo: "Estadio La Cartuja 3D (maqueta no oficial)",
    aviso: "Maqueta no oficial. Datos de demostración.",
    // Zonas y gradas
    zona_preferencia: "Preferencia", zona_fondo: "Fondo", zona_gol_norte: "Gol Norte", zona_gol_sur: "Gol Sur",
    nivel_baja_nueva: "Baja nueva", nivel_baja_antigua: "Baja antigua", nivel_media: "Media",
    nivel_alta_inferior: "Alta inferior", nivel_alta_superior: "Alta superior",
    estado_libre: "libre", estado_reservado: "reservado", estado_vendido: "vendido",
    // Leyenda
    ley_doble: "Doble clic en un sector para ver sus asientos",
    ley_v: "En un asiento, pulsa V para ver desde ahí",
    ley_girar: "Desde el asiento: arrastra para girar, rueda para zoom",
    ley_libre: "Libre", ley_reservado: "Reservado", ley_ocupado: "Ocupado", ley_elegido: "Elegido",
    ley_accesible: "♿ Accesible",
    ley_geo: "Geometría estimada / demo",
    ley_ocultar: "Ocultar leyenda", ley_mostrar: "ℹ Leyenda",
    // Botones y cuadros
    volver_estadio: "← Volver al estadio", volver_sector: "← Volver al sector",
    ver_desde: "👁 Ver desde Fila {fila} · Asiento {numero}",
    ver_asientos: "Ver asientos",
    sector: "Sector {sector}",
    libres_de: "{libres} libres de {total}",
    desde: "Desde {precio}",
    asiento: "Fila {fila} · Asiento {numero}",
    plaza_accesible: "♿ Plaza accesible",
    clic_elegir: "Clic para elegir",
    v_ver_aqui: "V: ver desde aquí",
    zona_restringida: "Zona restringida",
    no_disponible_concierto: "No disponible para este concierto",
    cartel_restringida: "Zona restringida · no disponible para este concierto",
    nota_concierto: "Concierto: escenario en el lado Gol Norte y pista de pie (demo). Los sectores en gris oscuro no están a la venta.",
    // Carrito
    tu_reserva: "Tu reserva", tu_seleccion: "Tu selección",
    linea_carrito: "{sector} · Fila {fila} · Asiento {numero} · {precio}",
    total: "Total: {precio}",
    tiempo_restante: "Tiempo restante:",
    email_ph: "tu@email.com",
    pagar: "Pagar (simulado)",
    no_cobra: "No se cobra nada. No escribas datos reales de pago.",
    reservar: "Reservar 10 minutos",
    vaciar: "Vaciar selección",
    // Entradas
    compra_ok: "¡Compra simulada completada!",
    pedido: "Pedido #{id} · Total {precio}",
    entradas_demo: "Maqueta no oficial. Entradas de demostración sin validez real.",
    qr_alt: "QR de la entrada", descargar_qr: "Descargar QR", cerrar: "Cerrar",
    ticket_sector: "Sector {sector}",
    // Avisos
    av_cambiar_evento: "Paga o espera a que caduque tu reserva antes de cambiar de evento",
    av_reserva_activa: "Tienes una reserva activa",
    av_no_libre: "Ese asiento no está libre",
    av_maximo: "Máximo {max} asientos por compra",
    av_409: "Alguien reservó antes algún asiento. Elige otros",
    av_reserva_error: "No se pudo reservar. Inténtalo de nuevo",
    av_sin_servidor: "No se pudo conectar con el servidor",
    av_caducada: "La reserva ha caducado",
    av_email: "Escribe un email válido",
    av_pago_error: "No se pudo completar el pago",
    av_sectores_error: "No se pudieron cargar los sectores. ¿Está el servidor encendido?",
    av_sin_venta: "Zona sin venta: está detrás del escenario",
    // Buscador
    bus_ph: "Ej.: 2 juntas, centradas, menos de 60 €",
    bus_buscar: "Buscar", bus_buscando: "Buscando…", bus_cerrar: "✕ Cerrar",
    bus_nota: "Búsqueda por reglas (sin IA externa). Solo propone asientos libres.",
    bus_opcion: "Opción {n}: {desc}",
    bus_descripcion: "Sector {sector}, {donde} · {cada}total {total}",
    bus_fila_uno: "fila {fila}, asiento {numeros}",
    bus_fila_varios: "fila {fila}, asientos {numeros}",
    bus_fila_suelto: "fila {fila} asiento {numero}",
    bus_cada_uno: "{precio} cada uno · ",
    bus_no_sector: "No encuentro ese sector",
    bus_error: "No se pudo buscar. Inténtalo de nuevo",
    idioma_cambiar: "Idioma",
  },
  en: {
    titulo: "La Cartuja Stadium 3D (unofficial mockup)",
    aviso: "Unofficial mockup. Demo data.",
    zona_preferencia: "Preferred", zona_fondo: "Back stand", zona_gol_norte: "North End", zona_gol_sur: "South End",
    nivel_baja_nueva: "New lower", nivel_baja_antigua: "Old lower", nivel_media: "Middle",
    nivel_alta_inferior: "Upper (low)", nivel_alta_superior: "Upper (high)",
    estado_libre: "free", estado_reservado: "reserved", estado_vendido: "sold",
    ley_doble: "Double-click a section to see its seats",
    ley_v: "On a seat, press V to view from there",
    ley_girar: "From the seat: drag to look around, wheel to zoom",
    ley_libre: "Free", ley_reservado: "Reserved", ley_ocupado: "Taken", ley_elegido: "Selected",
    ley_accesible: "♿ Accessible",
    ley_geo: "Estimated geometry / demo",
    ley_ocultar: "Hide legend", ley_mostrar: "ℹ Legend",
    volver_estadio: "← Back to the stadium", volver_sector: "← Back to the section",
    ver_desde: "👁 View from Row {fila} · Seat {numero}",
    ver_asientos: "View seats",
    sector: "Section {sector}",
    libres_de: "{libres} free of {total}",
    desde: "From {precio}",
    asiento: "Row {fila} · Seat {numero}",
    plaza_accesible: "♿ Accessible space",
    clic_elegir: "Click to select",
    v_ver_aqui: "V: view from here",
    zona_restringida: "Restricted area",
    no_disponible_concierto: "Not available for this concert",
    cartel_restringida: "Restricted area · not available for this concert",
    nota_concierto: "Concert: stage at the North End and standing pitch (demo). Dark grey sections are not on sale.",
    tu_reserva: "Your hold", tu_seleccion: "Your selection",
    linea_carrito: "{sector} · Row {fila} · Seat {numero} · {precio}",
    total: "Total: {precio}",
    tiempo_restante: "Time left:",
    email_ph: "you@email.com",
    pagar: "Pay (simulated)",
    no_cobra: "Nothing is charged. Do not enter real payment details.",
    reservar: "Hold for 10 minutes",
    vaciar: "Clear selection",
    compra_ok: "Simulated purchase completed!",
    pedido: "Order #{id} · Total {precio}",
    entradas_demo: "Unofficial mockup. Demo tickets with no real validity.",
    qr_alt: "Ticket QR", descargar_qr: "Download QR", cerrar: "Close",
    ticket_sector: "Section {sector}",
    av_cambiar_evento: "Pay or wait for your hold to expire before switching events",
    av_reserva_activa: "You have an active hold",
    av_no_libre: "That seat is not available",
    av_maximo: "Maximum {max} seats per purchase",
    av_409: "Someone reserved a seat before you. Pick others",
    av_reserva_error: "Could not reserve. Please try again",
    av_sin_servidor: "Could not reach the server",
    av_caducada: "Your hold has expired",
    av_email: "Enter a valid email",
    av_pago_error: "Payment could not be completed",
    av_sectores_error: "Could not load the sections. Is the server running?",
    av_sin_venta: "Not on sale: behind the stage",
    bus_ph: "E.g.: 2 together, central, under €60",
    bus_buscar: "Search", bus_buscando: "Searching…", bus_cerrar: "✕ Close",
    bus_nota: "Rule-based search (no external AI). Only suggests free seats.",
    bus_opcion: "Option {n}: {desc}",
    bus_descripcion: "Section {sector}, {donde} · {cada}total {total}",
    bus_fila_uno: "row {fila}, seat {numeros}",
    bus_fila_varios: "row {fila}, seats {numeros}",
    bus_fila_suelto: "row {fila} seat {numero}",
    bus_cada_uno: "{precio} each · ",
    bus_no_sector: "I can't find that section",
    bus_error: "Search failed. Please try again",
    idioma_cambiar: "Language",
  },
};

const IDIOMAS = Object.keys(TEXTOS);

function elegirIdioma() {
  try {
    const guardado = localStorage.getItem("idioma");
    if (IDIOMAS.includes(guardado)) return guardado;
  } catch { /* sin almacenamiento: se sigue */ }
  return (navigator.language || "es").toLowerCase().startsWith("en") ? "en" : "es";
}

export const idioma = elegirIdioma();

// t("asiento", { fila: 3, numero: 7 }) -> "Fila 3 · Asiento 7"
export function t(clave, datos = {}) {
  const texto = TEXTOS[idioma][clave] ?? TEXTOS.es[clave] ?? clave;
  return texto.replace(/\{(\w+)\}/g, (_, nombre) => (datos[nombre] ?? `{${nombre}}`));
}

export const nombreZona = (zona) => t("zona_" + zona);
export const nombreNivel = (nivel) => t("nivel_" + nivel);

// Nombres de los eventos de demostración en inglés (los eventos nuevos se ven como se escriban)
const EVENTOS_EN = {
  "Festival de Verano Demo": "Summer Festival Demo",
  "Partido de demostración": "Demo Match",
  "Concierto de demostración": "Demo Concert",
  "Noche de Rock Ficticia": "Fictional Rock Night",
  "Gran Final de Copa de demostración": "Demo Cup Grand Final",
};
export const nombreEvento = (nombre) => (idioma === "en" ? EVENTOS_EN[nombre] : undefined) ?? nombre;

export function euros(centimos) {
  const valor = (centimos / 100).toFixed(2);
  return idioma === "en" ? "€" + valor : valor.replace(".", ",") + " €";
}

// Botón ES | EN arriba a la derecha. "bloqueado()" dice si ahora no se puede cambiar (reserva en curso)
export function montarBotonIdioma(bloqueado = () => false, avisar = () => {}) {
  const caja = document.createElement("div");
  caja.style.cssText = "position:fixed;top:" + (innerWidth < 700 ? "44px" : "3px") + ";right:8px;z-index:3;font-size:12px;display:flex;gap:4px;";
  for (const codigo of IDIOMAS) {
    const boton = document.createElement("button");
    boton.textContent = codigo.toUpperCase();
    boton.title = t("idioma_cambiar");
    boton.style.cssText = "cursor:pointer;padding:1px 7px;border-radius:4px;border:1px solid #555;" +
      (codigo === idioma ? "background:#fff;color:#000;" : "background:#0008;color:#fff;");
    boton.addEventListener("click", () => {
      if (codigo === idioma) return;
      if (bloqueado()) {
        avisar(t("av_cambiar_evento"));
        return;
      }
      try { localStorage.setItem("idioma", codigo); } catch { /* sin almacenamiento */ }
      location.reload();
    });
    caja.append(boton);
  }
  document.body.appendChild(caja);
}

// Textos fijos de la página (index.html)
export function traducirPagina() {
  document.documentElement.lang = idioma;
  document.title = t("titulo");
  const aviso = document.getElementById("aviso");
  if (aviso) aviso.textContent = t("aviso");
}