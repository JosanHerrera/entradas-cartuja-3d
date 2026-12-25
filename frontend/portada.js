// Portada: textos en español/inglés, lista de eventos con su precio mínimo y buscador.
import { idioma, euros, nombreEvento } from "/i18n.js";

const TEXTOS = {
  es: {
    doc_titulo: "Palco · Entradas con vista 3D (maqueta no oficial)",
    aviso: "Maqueta no oficial. Datos de demostración.",
    nav_eventos: "Eventos", nav_como: "Cómo funciona", nav_real: "Qué es real", nav_entradas: "Mis entradas",
    h1: "Elige tu asiento.\nMíralo antes de comprar.",
    intro: "Recorre el estadio en 3D, mira el campo desde tu butaca y reserva 10 minutos mientras decides.",
    buscar_label: "Cuéntanos qué buscas", buscar_ph: "2 juntas, centradas, menos de 60 €",
    evento_label: "Evento", buscar_boton: "Buscar asientos",
    ver_3d: "Explorar el estadio en 3D",
    ilu_alt: "Vista del campo desde la grada, sacada del estadio en 3D",
    pin: "Imagen sacada del estadio 3D de esta web",
    palco_h: "O míralo desde un palco", palco_p: "Ocho butacas de cuero, barra y cristalera al campo. Puedes elegir una butaca o el palco completo.", palco_b: "Entrar al estadio",
    eventos_h: "Próximos eventos", eventos_sub: "Todos son de demostración: no se vende ninguna entrada.",
    cargando: "Cargando eventos…",
    error_eventos: "No se pudieron cargar los eventos. Comprueba que el servidor está encendido y recarga la página.",
    tipo_futbol: "Fútbol", tipo_concierto: "Concierto", lugar: "Estadio La Cartuja, Sevilla",
    desde: "Desde", elegir: "Elegir asientos",
    como_h: "Cómo funciona", como_sub: "Cuatro pasos, de la búsqueda a la entrada con QR.",
    p1_h: "Busca o explora", p1: "Escribe lo que quieres, como «2 juntas, centradas, menos de 60 €», o recorre el estadio en 3D.",
    p2_h: "Míralo desde tu asiento", p2: "Elige un sector, toca un asiento y mira el campo desde donde te sentarías.",
    p3_h: "Resérvalo 10 minutos", p3: "Los asientos quedan bloqueados para ti mientras completas la compra.",
    p4_h: "Paga y descarga el QR", p4: "El pago es simulado: no se cobra nada y la entrada no tiene validez real.",
    real_h: "Qué es real y qué no", real_sub: "Es un proyecto de portfolio. Cada dato dice de dónde sale.",
    chip_confirmado: "Confirmado", real1_h: "El campo y el aforo", real1: "El campo mide 105 × 68 m y el aforo es de 70.000 asientos. Son los dos datos que damos por confirmados.",
    chip_estimado: "Estimado", real2_h: "Las distancias", real2: "La separación entre el campo y las gradas sale de datos de prensa y de cálculos propios. Pueden no coincidir con el estadio real.",
    chip_demo: "Demo", real3_h: "Todo lo demás", real3: "Eventos, precios, numeración de filas y asientos, plazas accesibles y el escenario del concierto son inventados. No hay escudos ni logos.",
    pie_aviso: "Maqueta no oficial. Datos de demostración. No se vende ninguna entrada ni se cobra nada.",
    pie_codigo: "Código en GitHub", pie_autor: "Hecho por Josan Herrera con FastAPI, SQLite y three.js.",
  },
  en: {
    doc_titulo: "Palco · Tickets with a 3D seat view (unofficial mockup)",
    aviso: "Unofficial mockup. Demo data.",
    nav_eventos: "Events", nav_como: "How it works", nav_real: "What is real", nav_entradas: "My tickets",
    h1: "Pick your seat.\nSee the view before you buy.",
    intro: "Walk around the stadium in 3D, see the pitch from your seat and hold it for 10 minutes while you decide.",
    buscar_label: "Tell us what you're after", buscar_ph: "2 together, central, under €60",
    evento_label: "Event", buscar_boton: "Find seats",
    ver_3d: "Explore the stadium in 3D",
    ilu_alt: "View of the pitch from the stands, taken from the 3D stadium",
    pin: "Image taken from this site's 3D stadium",
    palco_h: "Or watch from a private box", palco_p: "Eight leather armchairs, a bar and a glass front over the pitch. Pick one seat or take the whole box.", palco_b: "Enter the stadium",
    eventos_h: "Upcoming events", eventos_sub: "All of them are demos: no tickets are sold.",
    cargando: "Loading events…",
    error_eventos: "The events could not be loaded. Check that the server is running and reload the page.",
    tipo_futbol: "Football", tipo_concierto: "Concert", lugar: "La Cartuja Stadium, Seville",
    desde: "From", elegir: "Choose seats",
    como_h: "How it works", como_sub: "Four steps, from search to a ticket with a QR code.",
    p1_h: "Search or explore", p1: "Type what you want, like “2 together, central, under €60”, or walk around the stadium in 3D.",
    p2_h: "See it from your seat", p2: "Pick a section, tap a seat and look at the pitch from where you would sit.",
    p3_h: "Hold it for 10 minutes", p3: "The seats stay blocked for you while you complete the purchase.",
    p4_h: "Pay and download the QR", p4: "Payment is simulated: nothing is charged and the ticket has no real validity.",
    real_h: "What is real and what is not", real_sub: "This is a portfolio project. Every piece of data says where it comes from.",
    chip_confirmado: "Confirmed", real1_h: "Pitch and capacity", real1: "The pitch measures 105 × 68 m and the capacity is 70,000 seats. Those are the two figures we treat as confirmed.",
    chip_estimado: "Estimated", real2_h: "The distances", real2: "The gap between the pitch and the stands comes from press data and our own calculations. It may not match the real stadium.",
    chip_demo: "Demo", real3_h: "Everything else", real3: "Events, prices, row and seat numbering, accessible spaces and the concert stage are made up. There are no crests or logos.",
    pie_aviso: "Unofficial mockup. Demo data. No tickets are sold and nothing is charged.",
    pie_codigo: "Code on GitHub", pie_autor: "Made by Josan Herrera with FastAPI, SQLite and three.js.",
  },
};
const T = TEXTOS[idioma] ?? TEXTOS.es;
const lugar = idioma === "en" ? "en-GB" : "es-ES";

// ---------- Textos fijos ----------
document.documentElement.lang = idioma;
document.title = T.doc_titulo;
for (const el of document.querySelectorAll("[data-t]")) el.textContent = T[el.dataset.t] ?? el.textContent;
for (const el of document.querySelectorAll("[data-t-ph]")) el.placeholder = T[el.dataset.tPh];
for (const el of document.querySelectorAll("[data-t-aria]")) el.setAttribute("aria-label", T[el.dataset.tAria]);
document.getElementById("pin-texto").textContent = T.pin;

// Contador de "Mis entradas" (los códigos se guardan en este navegador al pagar)
try {
  const n = JSON.parse(localStorage.getItem("mis_entradas") || "[]").length;
  const c = document.getElementById("contador");
  if (n > 0) { c.textContent = n; c.hidden = false; }
} catch { /* sin almacenamiento */ }

// Botones ES | EN (la elección se guarda y la página se recarga)
for (const b of document.querySelectorAll("#idiomas button")) {
  b.setAttribute("aria-pressed", String(b.dataset.idioma === idioma));
  b.addEventListener("click", () => {
    if (b.dataset.idioma === idioma) return;
    try { localStorage.setItem("idioma", b.dataset.idioma); } catch { /* sin almacenamiento */ }
    location.reload();
  });
}

// ---------- Eventos ----------
const lista = document.getElementById("entradas");
const selector = document.getElementById("evento");
const enlace3d = document.getElementById("ver-3d");

function crear(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

// Fotos sacadas del estadio 3D. Se reparten por orden entre los eventos de cada tipo
const FOTOS = {
  futbol: ["partido-dia", "partido-noche"],
  concierto: ["concierto-noche", "concierto-dia", "concierto-pista"],
};

function tarjeta(evento, precioMinimo, destacada, foto) {
  const fecha = new Date(evento.fecha);
  const li = crear("li", destacada ? "destacada" : "");
  const art = crear("article", `entrada ${evento.tipo}`);
  const imagen = crear("img", "foto");
  imagen.src = `/fotos/${foto}.webp`;
  imagen.alt = "";
  imagen.loading = "lazy";

  const talon = crear("div", "talon");
  talon.append(
    crear("span", "dia", String(fecha.getDate())),
    crear("span", "mes", `${fecha.toLocaleDateString(lugar, { month: "short" }).replace(".", "")} ${fecha.getFullYear()}`),
  );

  const cuerpo = crear("div", "cuerpo");
  const dia = fecha.toLocaleDateString(lugar, { weekday: "short" }).replace(".", "");
  const hora = fecha.toLocaleTimeString(lugar, { hour: "2-digit", minute: "2-digit" });
  const tipo = evento.tipo === "futbol" ? T.tipo_futbol : T.tipo_concierto;
  const pie = crear("div", "pie");
  if (precioMinimo !== null) {
    const precio = crear("span", "precio", `${T.desde} `);
    precio.append(crear("b", "", euros(precioMinimo)));
    pie.append(precio);
  }
  const boton = crear("a", "boton", T.elegir);
  boton.href = `/asientos.html?evento=${evento.id}`;
  pie.append(boton);
  cuerpo.append(crear("p", "tipo", `${tipo} · ${dia} ${hora}`), crear("h3", "", nombreEvento(evento.nombre)),
                crear("p", "lugar", T.lugar), pie);

  art.append(imagen, talon, cuerpo);
  li.append(art);
  return li;
}

async function precioMinimo(id) {
  try {
    const r = await fetch(`/api/eventos/${id}/sectores`);
    if (!r.ok) return null;
    const sectores = await r.json();
    return Math.min(...sectores.map((s) => s.precio_centimos));
  } catch {
    return null;
  }
}

// La imagen de la portada acompaña al evento elegido: partido o concierto
function cambiarEscena(tipo) {
  for (const img of document.querySelectorAll("#escena img")) {
    const toca = img.dataset.tipo === tipo;
    if (toca && img.dataset.src) { img.src = img.dataset.src; delete img.dataset.src; }
    img.classList.toggle("visible", toca);
  }
}

async function cargarEventos() {
  try {
    const r = await fetch("/api/eventos");
    if (!r.ok) throw new Error("API " + r.status);
    const eventos = await r.json();
    const precios = await Promise.all(eventos.map((e) => precioMinimo(e.id)));
    const usadas = { futbol: 0, concierto: 0 };
    lista.replaceChildren(...eventos.map((e, i) => {
      const fotos = FOTOS[e.tipo] ?? FOTOS.futbol;
      const n = usadas[e.tipo] ?? 0;
      usadas[e.tipo] = n + 1;
      const foto = fotos[n % fotos.length];
      return tarjeta(e, Number.isFinite(precios[i]) ? precios[i] : null, i === 0, foto);
    }));
    selector.replaceChildren(...eventos.map((e) => {
      const o = crear("option", "", nombreEvento(e.nombre));
      o.value = e.id;
      return o;
    }));
    selector.disabled = eventos.length === 0;
    enlace3d.href = eventos.length ? `/asientos.html?evento=${eventos[0].id}` : "/asientos.html";
    selector.addEventListener("change", () => {
      enlace3d.href = `/asientos.html?evento=${selector.value}`;
      cambiarEscena(eventos.find((e) => String(e.id) === selector.value)?.tipo);
    });
  } catch (error) {
    console.error(error);
    lista.replaceChildren(crear("li", "vacio", T.error_eventos));
  }
}
cargarEventos();

// ---------- Buscador: lleva la frase a la pantalla de asientos, que la ejecuta ----------
document.getElementById("buscador").addEventListener("submit", (e) => {
  e.preventDefault();
  const frase = document.getElementById("frase").value.trim().slice(0, 200);
  const params = new URLSearchParams();
  if (selector.value) params.set("evento", selector.value);
  if (frase) params.set("q", frase);
  location.href = `/asientos.html${params.size ? "?" + params : ""}`;
});
