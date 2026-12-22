// Mis entradas: lee los códigos guardados en este navegador y pide cada entrada al servidor.
import { idioma, euros, nombreEvento, nombreZona, nombreNivel } from "/i18n.js";

const TEXTOS = {
  es: {
    doc_titulo: "Mis entradas · Palco", aviso: "Maqueta no oficial. Datos de demostración.",
    titulo: "Mis entradas",
    sub: "Las entradas que has comprado en este navegador. Son de demostración y no tienen validez real.",
    volver: "‹ Volver a Palco", cargando: "Cargando tus entradas…",
    vacio: "Todavía no has comprado ninguna entrada en este navegador.", ver_eventos: "Ver eventos",
    error: "No se pudieron cargar las entradas. Comprueba que el servidor está encendido y recarga la página.",
    sector: "Sector {sector}", asiento: "Fila {fila} · Asiento {numero}", accesible: "Plaza accesible",
    descargar: "Descargar QR", qr_alt: "Código QR de la entrada", abrir: "Ver entrada",
    tipo_futbol: "Fútbol", tipo_concierto: "Concierto",
    vaciar: "Quitar estas entradas de la lista",
    confirmar: "Se quitarán de esta lista, pero las entradas siguen existiendo en el servidor. ¿Seguir?",
  },
  en: {
    doc_titulo: "My tickets · Palco", aviso: "Unofficial mockup. Demo data.",
    titulo: "My tickets",
    sub: "The tickets you bought in this browser. They are demos and have no real validity.",
    volver: "‹ Back to Palco", cargando: "Loading your tickets…",
    vacio: "You haven't bought any tickets in this browser yet.", ver_eventos: "See events",
    error: "The tickets could not be loaded. Check that the server is running and reload the page.",
    sector: "Section {sector}", asiento: "Row {fila} · Seat {numero}", accesible: "Accessible space",
    descargar: "Download QR", qr_alt: "Ticket QR code", abrir: "View ticket",
    tipo_futbol: "Football", tipo_concierto: "Concert",
    vaciar: "Remove these tickets from the list",
    confirmar: "They will be removed from this list, but the tickets still exist on the server. Continue?",
  },
};
const T = TEXTOS[idioma] ?? TEXTOS.es;

// Pista y palcos no están en i18n.js: se nombran aquí
const EN = idioma === "en";
const zonaTxt = (z) => (z === "pista" ? (EN ? "Floor" : "Pista") : nombreZona(z));
const nivelTxt = (n) => (n === "palco" ? (EN ? "Box" : "Palco") : n === "pista" ? (EN ? "Floor" : "Pista") : nombreNivel(n));
function sectorTxt(e) {
  const pista = /^PIS-([A-F])$/.exec(e.sector);
  if (pista) return `${EN ? "Floor" : "Pista"} ${pista[1]}`;
  const palco = /-P(\d+)$/.exec(e.sector);
  if (palco) return `${EN ? "Box" : "Palco"} ${Number(palco[1])}`;
  return fmt(T.sector, e);
}
const fmt = (texto, datos) => texto.replace(/\{(\w+)\}/g, (_, k) => datos[k]);
const lugar = idioma === "en" ? "en-GB" : "es-ES";

document.documentElement.lang = idioma;
document.title = T.doc_titulo;
for (const el of document.querySelectorAll("[data-t]")) el.textContent = T[el.dataset.t] ?? el.textContent;
for (const b of document.querySelectorAll("#idiomas button")) {
  b.setAttribute("aria-pressed", String(b.dataset.idioma === idioma));
  b.addEventListener("click", () => {
    if (b.dataset.idioma === idioma) return;
    try { localStorage.setItem("idioma", b.dataset.idioma); } catch { /* sin almacenamiento */ }
    location.reload();
  });
}

const lista = document.getElementById("lista");
const herramientas = document.getElementById("herramientas");

function crear(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

function leer() {
  try { return JSON.parse(localStorage.getItem("mis_entradas") || "[]"); } catch { return []; }
}

function tarjeta(token, e) {
  const fecha = new Date(e.fecha);
  const art = crear("article", `entrada ${e.tipo}`);
  const talon = crear("div", "talon");
  talon.append(crear("span", "dia", String(fecha.getDate())),
    crear("span", "mes", `${fecha.toLocaleDateString(lugar, { month: "short" }).replace(".", "")} ${fecha.getFullYear()}`));

  const cuerpo = crear("div", "cuerpo");
  const tipo = e.tipo === "futbol" ? T.tipo_futbol : T.tipo_concierto;
  const hora = fecha.toLocaleTimeString(lugar, { hour: "2-digit", minute: "2-digit" });
  const detalle = e.zona === "pista" ? `${zonaTxt(e.zona)} · ${sectorTxt(e)}` : `${zonaTxt(e.zona)} · ${nivelTxt(e.nivel)} · ${sectorTxt(e)}`;
  cuerpo.append(crear("p", "tipo", `${tipo} · ${hora}`), crear("h3", "", nombreEvento(e.evento)),
    crear("p", "lugar", detalle),
    crear("p", "lugar", fmt(T.asiento, e) + (e.pmr ? ` · ${T.accesible}` : "")),
    crear("p", "precio", euros(e.precio_centimos)));

  const qr = crear("div", "con-qr");
  const img = document.createElement("img");
  img.src = `/api/entradas/${token}/qr.svg`; img.alt = T.qr_alt; img.width = 112; img.height = 112;
  const enlaces = crear("div");
  const bajar = crear("a", "", T.descargar);
  bajar.href = img.src; bajar.download = `entrada-${e.sector}-${e.fila}-${e.numero}.svg`;
  const ver = crear("a", "", T.abrir);
  ver.href = `/entrada.html?t=${token}`;
  enlaces.append(bajar, document.createElement("br"), ver);
  qr.append(img, enlaces);
  cuerpo.append(qr);

  art.append(talon, cuerpo);
  const li = crear("li"); li.append(art);
  return li;
}

async function cargar() {
  const tokens = [...new Set(leer())];
  if (tokens.length === 0) { vacia(); return; }
  try {
    const respuestas = await Promise.all(tokens.map(async (t) => {
      const r = await fetch(`/api/entradas/${t}`);
      if (r.status === 404) return { t, borrar: true };   // el servidor ya no la conoce
      if (!r.ok) throw new Error("API " + r.status);
      return { t, datos: await r.json() };
    }));
    const validas = respuestas.filter((x) => !x.borrar);
    try { localStorage.setItem("mis_entradas", JSON.stringify(validas.map((x) => x.t))); } catch { /* sin almacenamiento */ }
    if (validas.length === 0) { vacia(); return; }
    validas.sort((a, b) => new Date(a.datos.fecha) - new Date(b.datos.fecha));
    lista.replaceChildren(...validas.map((x) => tarjeta(x.t, x.datos)));
    herramientas.hidden = false;
  } catch (error) {
    console.error(error);
    lista.replaceChildren(crear("li", "vacio", T.error));
  }
}

function vacia() {
  const li = crear("li", "vacio", T.vacio);
  li.append(document.createElement("br"));
  const a = crear("a", "boton", T.ver_eventos); a.href = "/#eventos";
  li.append(a);
  lista.replaceChildren(li);
  herramientas.hidden = true;
}

document.getElementById("vaciar").addEventListener("click", () => {
  if (!confirm(T.confirmar)) return;
  try { localStorage.removeItem("mis_entradas"); } catch { /* sin almacenamiento */ }
  vacia();
});
cargar();
