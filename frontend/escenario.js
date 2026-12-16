// Escenario de concierto y zonas sin venta.
// main.js le pasa (en "app") lo que necesita del estadio.
// Todo el dibujo es DEMO: medidas inventadas, sin ningún escenario real.
import { t } from "/i18n.js";

const COLOR_PISTA = 0x3b3552;      // el campo de fútbol se convierte en "pista"
const COLOR_SIN_VENTA = 0x2b2f3a;  // sectores que no se venden (gris oscuro)

export async function iniciarEscenario(app) {
  try {
    await montarEscenario(app);
  } finally {
    await quitarCarga();
  }
}

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));
const esperarFotograma = () => new Promise((resolver) =>
  typeof requestAnimationFrame === "function" ? requestAnimationFrame(() => resolver()) : setTimeout(resolver, 16));
const TIEMPO_MINIMO_CARGA = 2200;  // ms desde que se abre la página: da tiempo a ver la barra completa

// Pantalla de "Cargando" (el div está en index.html): barra al 100 % y desvanecimiento
async function quitarCarga() {
  const velo = document.getElementById("cargando");
  if (!velo) return;
  const falta = TIEMPO_MINIMO_CARGA - performance.now();
  if (falta > 0) await esperar(falta);
  await esperarFotograma();
  await esperarFotograma();  // deja que se pinte el estadio completo detrás del velo
  const barra = document.getElementById("cargando-barra");
  if (barra) barra.style.width = "100%";
  await esperar(400);
  velo.style.opacity = "0";
  setTimeout(() => velo.remove(), 400);
}

async function montarEscenario(app) {
  let datos;
  try {
    const respuesta = await fetch(`/api/eventos/${app.eventoId}/escenario`);
    if (!respuesta.ok) return;
    datos = await respuesta.json();
  } catch (error) {
    console.error(error);
    return;
  }

  const { THREE } = app;

  // Espera a que main.js termine de dibujar los sectores: hasta que su número
  // no cambie durante 0,6 segundos (máximo 10 segundos)
  let anterior = -1;
  let quietos = 0;
  for (let i = 0; i < 100 && quietos < 6; i++) {
    const ahora = app.mallasSector.length;
    quietos = ahora > 0 && ahora === anterior ? quietos + 1 : 0;
    anterior = ahora;
    await esperar(100);
  }

  // 1) Sectores sin venta: gris oscuro y sin poder entrar con doble clic
  const bloqueadas = new Set(datos.zonas_bloqueadas);
  for (const malla of app.mallasSector) {
    if (bloqueadas.has(malla.userData.datos.zona)) {
      malla.material.color.setHex(COLOR_SIN_VENTA);
      malla.material.emissive.setHex(0x000000);
      malla.userData.emisivoBase?.setHex(0x000000);
      malla.userData.bloqueado = true;
    }
  }
  if (bloqueadas.size > 0) {
    const rayo = new THREE.Raycaster();
    const punto = new THREE.Vector2();
    // En fase de captura: se ejecuta antes que el doble clic de main.js y puede pararlo
    app.lienzo.addEventListener("dblclick", (e) => {
      const caja = app.lienzo.getBoundingClientRect();
      punto.set(((e.clientX - caja.left) / caja.width) * 2 - 1,
                -((e.clientY - caja.top) / caja.height) * 2 + 1);
      rayo.setFromCamera(punto, app.camara);
      const toque = rayo.intersectObjects(app.mallasSector)[0];
      if (toque && toque.object.userData.bloqueado) {
        e.stopImmediatePropagation();
        app.avisar(t("av_sin_venta"));
      }
    }, true);
  }

  // Al pasar el ratón por una zona sin venta: cartel propio en vez del de asientos
  if (bloqueadas.size > 0) {
    const cartel = document.createElement("div");
    cartel.style.cssText = "position:fixed;display:none;pointer-events:none;z-index:5;" +
      "background:#000d;border:1px solid #555;padding:6px 10px;border-radius:6px;" +
      "font-size:13px;line-height:1.4;";
    cartel.textContent = t("cartel_restringida");
    document.body.appendChild(cartel);

    const rayo2 = new THREE.Raycaster();
    const punto2 = new THREE.Vector2();
    let encima = false;
    let propio = false;  // true mientras enviamos nuestro evento falso
    const sobreBloqueado = (e) => {
      const caja = app.lienzo.getBoundingClientRect();
      punto2.set(((e.clientX - caja.left) / caja.width) * 2 - 1,
                 -((e.clientY - caja.top) / caja.height) * 2 + 1);
      rayo2.setFromCamera(punto2, app.camara);
      const toque = rayo2.intersectObjects(app.mallasSector)[0];
      return !!(toque && toque.object.userData.bloqueado);
    };
    const alMover = (e) => {
      if (propio) return;
      if (sobreBloqueado(e)) {
        e.stopImmediatePropagation();  // el cartel normal de asientos no se entera
        cartel.style.left = e.clientX + 14 + "px";
        cartel.style.top = e.clientY + 14 + "px";
        cartel.style.display = "block";
        if (!encima) {
          encima = true;
          // Un movimiento falso fuera del lienzo hace que el cartel normal se esconda
          propio = true;
          app.lienzo.dispatchEvent(new MouseEvent(e.type, { clientX: -50, clientY: -50, bubbles: true }));
          propio = false;
        }
      } else if (encima) {
        encima = false;
        cartel.style.display = "none";
      }
    };
    app.lienzo.addEventListener("pointermove", alMover, true);
    app.lienzo.addEventListener("mousemove", alMover, true);
    app.lienzo.addEventListener("pointerleave", () => { encima = false; cartel.style.display = "none"; });
  }

  // 2) Escenario (solo en conciertos)
  if (datos.tipo !== "concierto") return;
  app.campo.material.map = null;        // la pista no lleva el dibujo del césped
  app.campo.material.emissive.setHex(0x000000);
  app.campo.material.needsUpdate = true;
  app.escena.getObjectByName("adornosCampo")?.traverse((o) => { o.visible = false; });
  app.campo.material.color.setHex(COLOR_PISTA);
  const mitadLargo = app.campo.geometry.parameters.width / 2;  // el campo mide 105 m
  const x0 = -mitadLargo - 2.5;  // centro del escenario: cruza la línea de fondo, lado Gol Norte

  const material = (color, brillo = 0) =>
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: brillo });
  const caja = (ancho, alto, fondo, x, y, z, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, fondo), mat);
    m.position.set(x, y, z);
    app.escena.add(m);
    return m;
  };

  const negro = material(0x1a1a22);
  const pantalla = material(0x7a4dff, 0.9);
  caja(14, 2.2, 36, x0, 1.1, 0, material(0x2a2a35));                    // plataforma
  caja(0.6, 14, 30, x0 - 6.5, 2.2 + 7, 0, pantalla);                     // pantalla del fondo
  for (const lado of [-1, 1]) {
    caja(0.5, 9, 7, x0 - 5.5, 2.2 + 4.5, lado * 21, pantalla);           // pantallas laterales
    caja(2, 6, 2, x0 + 1, 2.2 + 3, lado * 19, negro);                    // altavoces
    caja(0.7, 15, 0.7, x0 - 1, 7.5, lado * 17, negro);                  // postes
  }
  caja(0.7, 0.7, 35, x0 - 1, 15, 0, negro);                              // viga de luces
  for (let i = -3; i <= 3; i++) {
    const luz = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8),
      material(i % 2 ? 0xffd166 : 0xff5d8f, 1));
    luz.position.set(x0 - 1, 14.2, i * 4.5);
    app.escena.add(luz);
  }

  const nota = document.createElement("div");
  nota.style.cssText = "position:fixed;left:12px;top:96px;max-width:260px;background:#000c;" +
    "padding:8px 12px;border-radius:8px;font-size:12px;line-height:1.5;z-index:2;";
  nota.textContent = t("nota_concierto");
  document.body.appendChild(nota);
}