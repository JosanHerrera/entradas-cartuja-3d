// Escenario de concierto y zonas sin venta.
// main.js le pasa (en "app") lo que necesita del estadio.
// Todo el dibujo es DEMO: medidas inventadas, sin ningún escenario real.
import { t, idioma } from "/i18n.js";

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
  const bolas = [];
  for (let i = -3; i <= 3; i++) {
    const luz = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8),
      material(i % 2 ? 0xffd166 : 0xff5d8f, 1));
    luz.position.set(x0 - 1, 14.2, i * 4.5);
    app.escena.add(luz);
    bolas.push(luz);
  }
  const luces = montarLuces(app, THREE, x0, bolas, pantalla);

  const nota = document.createElement("div");
  nota.style.cssText = "position:fixed;left:12px;top:96px;max-width:260px;background:#000c;" +
    "padding:8px 12px;border-radius:8px;font-size:12px;line-height:1.5;z-index:2;";
  nota.textContent = t("nota_concierto");
  nota.id = "nota-concierto";
  nota.addEventListener("click", () => { nota.style.display = "none"; });  // un toque la quita
  document.body.appendChild(nota);
  if (matchMedia("(max-width: 700px), (max-height: 520px)").matches) setTimeout(() => { nota.style.display = "none"; }, 12000);
}
// ---------- Luces del concierto ----------
// Haces con volumen, charcos de luz en la pista, paletas por "canción", pantallas con ecualizador,
// láseres y ráfagas de estrobos. Todo es DEMO y se dibuja aparte: no toca los asientos ni las compras.
const PALETAS = [
  [0xff2d8a, 0x35d9ff],  // magenta + cian
  [0xffa31a, 0xff3b30],  // ámbar + rojo
  [0x3d6bff, 0xeaf2ff],  // azul + blanco frío
  [0x2bff9a, 0x9b5cff],  // verde + violeta
];
const SEGUNDOS_POR_CANCION = 12;
const BPM = 128;

function montarLuces(app, THREE, x0, bolas, pantalla) {
  const en = idioma === "en";
  const suave = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const grupo = new THREE.Group();
  app.escena.add(grupo);

  // Haz de luz: se ve más fuerte en el foco, se apaga con la distancia y es transparente en los bordes
  const LARGO = 60, RADIO = 6;
  const haz = new THREE.ConeGeometry(RADIO, LARGO, 32, 1, true);
  haz.translate(0, -LARGO / 2, 0);  // la punta queda en el foco y apunta hacia abajo
  const crearMaterialHaz = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { color: { value: new THREE.Color(1, 1, 1) }, fuerza: { value: 0.5 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vT;
      void main(){ vec4 p = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); vT = clamp(-position.y/${LARGO.toFixed(1)},0.0,1.0);
        gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform vec3 color; uniform float fuerza; varying vec3 vN; varying vec3 vV; varying float vT;
      void main(){ float d = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
        float borde = d * d;
        float l = clamp(1.0 - vT, 0.0, 1.0);
        float largo = l * (0.4 + 0.6 * l);
        gl_FragColor = vec4(min(color * (fuerza * borde * largo), vec3(1.5)), 1.0); }`,
  });

  // Charco de luz que cada haz dibuja en el suelo de la pista
  const lienzoCharco = document.createElement("canvas");
  lienzoCharco.width = lienzoCharco.height = 128;
  const cc = lienzoCharco.getContext("2d");
  const grad = cc.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(0.45, "rgba(255,255,255,0.35)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  cc.fillStyle = grad; cc.fillRect(0, 0, 128, 128);
  const texCharco = new THREE.CanvasTexture(lienzoCharco);

  // Focos: los de la viga (las bolas) y cuatro más en lo alto de los postes
  const sitios = bolas.map((b) => ({ pos: b.position.clone(), bola: b }));
  for (const lado of [-1, 1]) for (const dy of [0]) {
    sitios.push({ pos: new THREE.Vector3(x0 - 1, 15.6 + dy, lado * 17.5), bola: null });
  }
  const focos = sitios.map((sitio, i) => {
    const material = crearMaterialHaz();
    const cono = new THREE.Mesh(haz, material);
    const pivote = new THREE.Object3D();
    pivote.position.copy(sitio.pos);
    pivote.add(cono);
    grupo.add(pivote);
    const charco = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: texCharco, color: 0xffffff, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending }));
    charco.rotation.x = -Math.PI / 2;
    grupo.add(charco);
    const lado = Math.sign(sitio.pos.z);
    return { pivote, material, charco, bola: sitio.bola, lado, fase: Math.abs(sitio.pos.z) * 0.18 + (i % 2) * 0.6,
      giro: 0, abre: 1 };
  });
  bolas.forEach((b) => b.scale.setScalar(0.6));

  // Flashes: dos barras blancas a los lados
  const flashes = [-1, 1].map((lado) => {
    const m = new THREE.MeshBasicMaterial({ color: 0x1c1c26 });
    const barra = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 9), m);
    barra.position.set(x0 + 1.5, 16.6, lado * 11);
    grupo.add(barra);
    return m;
  });

  // Láseres en abanico
  const matLaser = new THREE.LineBasicMaterial({ color: 0x35ff9a, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false });
  const laseres = [];
  for (let i = 0; i < 10; i++) {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(70, 0, 0)]);
    const linea = new THREE.Line(g, matLaser);
    linea.position.set(x0 + 2, 11, 0);
    grupo.add(linea);
    laseres.push(linea);
  }

  // Luz ambiente sobre la pista, del color de la canción
  const ambiente = new THREE.PointLight(0xff2d8a, 0, 120, 1.6);
  ambiente.position.set(x0 + 25, 22, 0);
  grupo.add(ambiente);

  // Pantallas: ecualizador animado dibujado en un lienzo
  const lienzo = document.createElement("canvas");
  lienzo.width = 256; lienzo.height = 128;
  const px = lienzo.getContext("2d");
  const texPantalla = new THREE.CanvasTexture(lienzo);
  pantalla.map = texPantalla; pantalla.emissiveMap = texPantalla;
  pantalla.color.setHex(0xffffff); pantalla.emissive.setHex(0xffffff); pantalla.emissiveIntensity = 0.9;
  pantalla.needsUpdate = true;
  let ultimaPantalla = -1;
  function dibujarPantalla(t0, a, b, golpe) {
    px.fillStyle = "#07060f"; px.fillRect(0, 0, 256, 128);
    const barras = 32, ancho = 256 / barras;
    for (let k = 0; k < barras; k++) {
      const v = 0.25 + 0.75 * Math.abs(Math.sin(t0 * 2.2 + k * 0.55) * Math.cos(t0 * 1.3 + k * 0.21));
      const alto = (v * (0.7 + 0.3 * golpe)) * 118;
      const g = px.createLinearGradient(0, 128, 0, 128 - alto);
      g.addColorStop(0, "#" + a.getHexString()); g.addColorStop(1, "#" + b.getHexString());
      px.fillStyle = g; px.fillRect(k * ancho + 1, 128 - alto, ancho - 2, alto);
    }
    texPantalla.needsUpdate = true;
  }

  // Estado que cambia con el tiempo
  let activas = !suave;
  const reloj = new THREE.Clock();
  const colA = new THREE.Color(PALETAS[0][0]), colB = new THREE.Color(PALETAS[0][1]);
  const objA = new THREE.Color(), objB = new THREE.Color(), tmp = new THREE.Color();
  const dir = new THREE.Vector3();
  function animar() {
    const t0 = reloj.getElapsedTime();
    grupo.visible = activas;
    if (activas) {
      const cancion = Math.floor(t0 / SEGUNDOS_POR_CANCION);
      const paleta = PALETAS[cancion % PALETAS.length];
      const modo = cancion % 3;  // 0 barrido, 1 abanico hacia fuera, 2 haces que se cruzan
      colA.lerp(objA.setHex(paleta[0]), 0.05); colB.lerp(objB.setHex(paleta[1]), 0.05);
      const compas = (t0 * BPM / 60) % 1;
      const golpe = Math.pow(1 - compas, 3);
      // cada 4 canciones hay 2 segundos de estrobo al final del tema
      const enTema = t0 % SEGUNDOS_POR_CANCION;
      const estrobo = !suave && enTema > SEGUNDOS_POR_CANCION - 1.6;

      focos.forEach((f, i) => {
        const objetivo = modo === 0 ? Math.sin(t0 * 0.8 + f.fase) * 0.55 * (f.lado || 1)
          : modo === 1 ? f.lado * (0.35 + 0.1 * Math.sin(t0 * 0.9)) + Math.sin(t0 * 1.1 + i) * 0.05
          : -f.lado * (0.38 + 0.1 * Math.sin(t0 * 0.9));
        f.giro += (objetivo - f.giro) * 0.05;
        f.abre += ((modo === 2 ? 0.8 : 1.0) + 0.22 * Math.sin(t0 * 0.6 + f.fase) - f.abre) * 0.05;
        f.pivote.rotation.set(f.giro, 0, f.abre);
        tmp.copy(i % 2 ? colA : colB);
        if (estrobo) tmp.setHex(0xffffff);
        f.material.uniforms.color.value.copy(tmp);
        f.material.uniforms.fuerza.value = estrobo ? (Math.floor(t0 * 14) % 2 ? 1.1 : 0.05) : 0.35 + 0.4 * golpe;
        if (f.bola) {
          f.bola.material.color.copy(tmp); f.bola.material.emissive.copy(tmp);
          f.bola.material.emissiveIntensity = 1.2 + 2.2 * golpe;
        }
        // dónde toca el haz el suelo de la pista
        dir.set(0, -1, 0).applyEuler(f.pivote.rotation);
        const alSuelo = dir.y < -0.05 ? (f.pivote.position.y - 0.3) / -dir.y : -1;
        if (alSuelo > 0 && alSuelo < LARGO) {
          const x = f.pivote.position.x + dir.x * alSuelo, z = f.pivote.position.z + dir.z * alSuelo;
          const dentro = Math.abs(x) < 52 && Math.abs(z) < 34;
          f.charco.visible = dentro;
          f.charco.position.set(x, 0.3, z);
          const tam = 4 + alSuelo * 0.22;
          f.charco.scale.set(tam, tam, 1);
          f.charco.material.color.copy(tmp).multiplyScalar(0.5 + 0.6 * golpe);
        } else f.charco.visible = false;
      });

      const tira = Math.floor(t0 * 8);
      flashes.forEach((m, i) => { m.color.setHex(estrobo ? ((tira + i) % 2 ? 0xffffff : 0x1c1c26)
        : ((tira + i) % 8 === 0 ? 0xffffff : 0x1c1c26)); });

      matLaser.color.copy(colB);
      laseres.forEach((l, i) => {
        const a = (i / (laseres.length - 1) - 0.5) * (1.0 + 0.6 * Math.sin(t0 * 0.8));
        l.rotation.set(0, a + Math.sin(t0 * 0.5) * 0.2, -0.32 - 0.18 * Math.sin(t0 * 1.1 + i * 0.4));
        l.visible = modo !== 1;
      });
      ambiente.color.copy(colA);
      ambiente.intensity = 300 + 700 * golpe;
      const cuadro = Math.floor(t0 * 20);
      if (cuadro !== ultimaPantalla) { ultimaPantalla = cuadro; dibujarPantalla(t0, colA, colB, golpe); }
    }
    requestAnimationFrame(animar);
  }
  animar();

  // Botón para apagar las luces (comodidad y para quien no quiera destellos)
  const boton = document.createElement("button");
  boton.style.cssText = "position:fixed;left:12px;top:190px;z-index:2;padding:7px 14px;border:0;border-radius:999px;" +
    "font:600 12px 'Public Sans',system-ui,sans-serif;cursor:pointer;color:#0f1433;" +
    "background:linear-gradient(180deg,#ffb21e,#ff9a1f);";
  boton.id = "luces-btn";
  const corto = () => matchMedia("(max-width: 700px), (max-height: 520px)").matches;  // en el móvil, texto breve
  const texto = () => { boton.textContent = activas
    ? (corto() ? (en ? "Lights: on" : "Luces: sí") : (en ? "Stage lights: on" : "Luces del escenario: sí"))
    : (corto() ? (en ? "Lights: off" : "Luces: no") : (en ? "Stage lights: off" : "Luces del escenario: no")); };
  texto();
  boton.addEventListener("click", () => { activas = !activas; texto(); });
  (document.getElementById("barra-inferior") || document.body).appendChild(boton);
}
