// El estadio por fuera, inspirado en La Cartuja: cuerpo de granito con esquinas cortadas, ventanales de lamas,
// edificios bajos en las esquinas y cubierta plateada en pliegues. Medidas y detalles ESTIMADOS / DEMO, sin logotipos.
import * as THREE from "three";
import { crearContorno } from "/oval.js?v=14";
import { unir } from "/butacas.js?v=1";
import { lienzo, textura, fbm, tabla, N } from "/texturas.js?v=1";

const X = 152, Z = 128, CORTE = 56, H = 42;  // medio largo, medio fondo, esquina cortada y altura
const PLIEGUES = 46;

export function crearExterior(escena, CAMPO, DIST_LATERAL, DIST_GOL) {
  const contorno = crearContorno(CAMPO.largo / 2 + DIST_GOL, CAMPO.ancho / 2 + DIST_LATERAL);
  const G = new THREE.Group();
  escena.add(G);
  const conLuz = [];

  // ---------- Materiales ----------
  const granito = lienzo(512, 512, (c, w, h) => {  // placas de 2 x 1 m
    const d = c.createImageData(w, h);
    for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
      const v = 0.84 + 0.2 * fbm(x / 64, y / 64, 8, 4) + 0.1 * (tabla[(y % N) * N + (x % N)] - 0.5);
      d.data[k] = 190 * v; d.data[k + 1] = 146 * v; d.data[k + 2] = 124 * v; d.data[k + 3] = 255;
    }
    c.putImageData(d, 0, 0);
    for (let f = 0; f < 16; f++) for (let q = 0; q < 8; q++) { c.fillStyle = `rgba(${q * 7 % 3 ? "255,240,230" : "60,40,35"},${0.05 * tabla[f * 8 + q]})`; c.fillRect(q * 64, f * 32, 64, 32); }
    c.fillStyle = "rgba(70,52,46,.35)"; for (let y = 0; y < h; y += 32) c.fillRect(0, y, w, 1); for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 1, h);
  });
  const mGranito = new THREE.MeshStandardMaterial({ map: textura(granito), roughness: 0.85, envMapIntensity: 1.5, side: THREE.DoubleSide });
  const mAzotea = new THREE.MeshStandardMaterial({ color: 0xa08b76, roughness: 0.95, envMapIntensity: 1.2 });
  const mChapa = new THREE.MeshStandardMaterial({ color: 0xc9cacb, roughness: 0.5, metalness: 0.15, envMapIntensity: 0.75, side: THREE.DoubleSide });
  const mLona = new THREE.MeshStandardMaterial({ color: 0xe9e7e2, roughness: 0.6, metalness: 0.05, envMapIntensity: 0.7, side: THREE.DoubleSide, flatShading: true });
  const mHorm = new THREE.MeshStandardMaterial({ color: 0xb3aa9b, roughness: 0.9, envMapIntensity: 1.4 });
  const mMaquina = new THREE.MeshStandardMaterial({ color: 0xc9ccce, roughness: 0.6 });

  // Textura de día y su gemela con las luces de noche
  const pareja = (w, h, dibujar, fuerza) => {
    const mat = new THREE.MeshStandardMaterial({ map: textura(lienzo(w, h, (c) => dibujar(c, false))), emissive: 0xffffff, emissiveMap: textura(lienzo(w, h, (c) => { c.fillStyle = "#000"; c.fillRect(0, 0, w, h); dibujar(c, true); })), emissiveIntensity: 0, roughness: 0.8, envMapIntensity: 1.3 });
    conLuz.push([mat, fuerza]);
    return mat;
  };
  // Un vano del ventanal: cristal arriba y lamas horizontales debajo
  const mLamas = pareja(256, 512, (c, noche) => {
    if (noche) { const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, "#ffd9a0"); g.addColorStop(.22, "#c98f4e"); g.addColorStop(1, "#4a3018"); c.fillStyle = g; c.fillRect(0, 0, 256, 512); }
    else { c.fillStyle = "#3b4240"; c.fillRect(0, 0, 256, 512); c.fillStyle = "#6f8a86"; c.fillRect(0, 0, 256, 96); }
    c.fillStyle = noche ? "#1a120a" : "#2c302e"; for (const x of [0, 126, 252]) c.fillRect(x, 0, 4, 512); c.fillRect(0, 92, 256, 10);
    for (let y = 108; y < 512; y += 17) { c.fillStyle = noche ? "#0a0705" : "#b9b5a8"; c.fillRect(0, y, 256, 10); c.fillStyle = noche ? "#000" : "#7d7b70"; c.fillRect(0, y + 10, 256, 2); }
  }, 0.9);
  // Fila de ventanas pequeñas del zócalo
  const mZocalo = pareja(256, 128, (c, noche) => {
    if (!noche) c.drawImage(granito, 0, 0, 256, 128, 0, 0, 256, 128);
    for (let i = 0; i < 4; i++) { c.fillStyle = noche ? (i === 1 ? "#ffcf8f" : i === 3 ? "#8a6233" : "#000") : "#2d3236"; c.fillRect(14 + i * 64, 38, 36, 46); }
  }, 0.9);
  // Fachada de los edificios de las esquinas: cinco bandas de ventanas
  const mEsquina = pareja(512, 512, (c, noche) => {
    if (!noche) c.drawImage(granito, 0, 0);
    for (let f = 0; f < 5; f++) for (let i = 0; i < 8; i++) {
      const y = 62 + f * 84;
      if (noche) { c.fillStyle = tabla[f * 8 + i + 40] < .4 ? "#ffd59a" : "#000"; c.fillRect(30 + i * 57, y, 50, 40); }
      else { c.fillStyle = "#c7bdb0"; c.fillRect(24, y - 5, 464, 5); c.fillStyle = `rgb(${52 + i % 3 * 8},${62 + i % 3 * 8},${68 + i % 2 * 12})`; c.fillRect(30 + i * 57, y, 50, 40); }
    }
  }, 1);

  // Caja con la textura a escala real (metros por repetición)
  const caja = (w, h, d, x, y, z, escala = 16) => {
    const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * (Math.abs(n.getX(i)) > .5 ? d : w) / escala, u.getY(i) * (Math.abs(n.getY(i)) > .5 ? d : h) / escala);
    return g.translate(x, y, z);
  };
  const poner = (geo, mat, padre = G, sombra = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = sombra; m.receiveShadow = true; padre.add(m); return m; };

  // ---------- Lados: en local, x = a lo largo, z = hacia fuera ----------
  const lado = (largo, x, z, giro, terraza) => {
    const L = new THREE.Group();
    L.position.set(x, 0, z); L.rotation.y = giro; G.add(L);
    const w = largo * 0.86, y0 = 13, y1 = 34, e = (largo - w) / 2, T = 4;
    poner(unir([caja(largo, H - y1, T, 0, (H + y1) / 2, -T / 2), caja(largo, y0 - 4.5, T, 0, (y0 - 4.5) / 2 + 4.5 * 0, -T / 2),
      caja(e, y1 - y0, T, -(w + e) / 2, (y0 + y1) / 2, -T / 2), caja(e, y1 - y0, T, (w + e) / 2, (y0 + y1) / 2, -T / 2)]), mGranito, L);
    const n = Math.round(w / 11.5), paso = w / n;
    const lamas = new THREE.PlaneGeometry(w, y1 - y0);
    lamas.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * n; });
    const m = poner(lamas, mLamas, L); m.position.set(0, (y0 + y1) / 2, -2.6);
    const pilares = []; for (let i = 0; i <= n; i++) pilares.push(new THREE.BoxGeometry(.9, y1 - y0, 1.6).translate(-w / 2 + i * paso, (y0 + y1) / 2, -1.6));
    pilares.push(new THREE.BoxGeometry(w, .8, 1.8).translate(0, y1 - 4.2, -1.5), new THREE.BoxGeometry(w, .5, 2.8).translate(0, y0 + .2, -1.3));
    poner(unir(pilares), mHorm, L);
    const franja = (ancho, y, zz) => { const g = new THREE.PlaneGeometry(ancho, 4.5); g.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * Math.round(ancho / 16); }); poner(g, mZocalo, L).position.set(0, y, zz); };
    franja(largo, 10.75, 0.02);
    if (terraza) {  // cuerpo bajo adelantado
      poner(caja(w * .96, 6.6, 17, 0, 3.3, 8.5), [mGranito, mGranito, mAzotea, mGranito, mGranito, mGranito], L);
      franja(w * .92, 3.6, 17.05);
    }
  };
  lado(2 * (X - CORTE), 0, Z, 0, true); lado(2 * (X - CORTE), 0, -Z, Math.PI, false);
  lado(2 * (Z - CORTE), X, 0, Math.PI / 2, false); lado(2 * (Z - CORTE), -X, 0, -Math.PI / 2, true);

  // ---------- Esquinas: muro liso en diagonal y edificio bajo pegado ----------
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = sx * (X - CORTE / 2), cz = sz * (Z - CORTE / 2);
    const muro = poner(caja(CORTE * Math.SQRT2 + 1, H, 4, 0, H / 2, -2), mGranito);
    muro.position.set(cx, 0, cz); muro.rotation.y = Math.atan2(sx, sz);
    const E = new THREE.Group(); E.position.set(sx * (X - 21), 0, sz * (Z - 21)); G.add(E);
    const bloque = (w, h, d, x, z, mat) => {
      const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, n = g.attributes.normal;
      for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * Math.max(1, Math.round((Math.abs(n.getX(i)) > .5 ? d : w) / 30)));
      poner(g.translate(x, h / 2, z), [mat, mat, mAzotea, mAzotea, mat, mat], E);
      const p = []; for (const [a, b, c, e] of [[w, .6, 0, d / 2], [w, .6, 0, -d / 2], [.6, d, w / 2, 0], [.6, d, -w / 2, 0]]) p.push(caja(a, 1.4, b, x + c, h + .7, z + e));
      poner(unir(p), mGranito, E);
    };
    bloque(50, 27, 50, sx * 3, sz * 3, mEsquina);
    bloque(20, 8.5, 34, sx * 34, -sz * 2, mGranito);
    bloque(30, 5.5, 12, -sx * 6, sz * 32, mGranito);
    const maq = []; for (let i = 0; i < 4; i++) maq.push(new THREE.BoxGeometry(4, 2.6, 4).translate(sx * (8 + 0) , 28.4, sz * (-4 + i * 5.4)));
    maq.push(new THREE.BoxGeometry(9, 3.4, 6).translate(sx * 17, 28.7, sz * 17));
    poner(unir(maq), mMaquina, E);
  }

  // ---------- Tapa plateada entre el óvalo y los bordes rectos ----------
  const oct = [[-(X - CORTE), -Z], [X - CORTE, -Z], [X, -(Z - CORTE)], [X, Z - CORTE], [X - CORTE, Z], [-(X - CORTE), Z], [-X, Z - CORTE], [-X, -(Z - CORTE)]];
  const forma = new THREE.Shape(oct.map(([a, b]) => new THREE.Vector2(a, -b)));
  const hueco = new THREE.Path();
  for (let i = 0; i <= 160; i++) { const p = contorno.en((contorno.total * i) / 160.0001), a = p.x + p.nx * 72.6, b = -(p.z + p.nz * 72.6); i ? hueco.lineTo(a, b) : hueco.moveTo(a, b); }
  forma.holes.push(hueco);
  poner(new THREE.ShapeGeometry(forma).rotateX(-Math.PI / 2).translate(0, H + .05, 0), mChapa, G, false);

  // ---------- Cubierta: anillo exterior, pliegues y anillo interior ----------
  const cubierta = new THREE.Group();
  escena.add(cubierta);
  const quieto = (geo, mat) => { const m = poner(geo, mat, cubierta, false); m.receiveShadow = false; return m; };
  // Elipse recorrida a pasos iguales: así los pliegues salen todos del mismo ancho
  const angulos = (() => {
    const n = 720, l = [0], a = 115, b = 90;
    for (let i = 1; i <= n; i++) { const g = ((i - .5) / n) * Math.PI * 2; l.push(l[i - 1] + Math.hypot(a * Math.sin(g), b * Math.cos(g))); }
    return (f) => { const m = (((f % 1) + 1) % 1) * l[n]; let i = 1; while (i < n && l[i] < m) i++; return ((i - 1 + (m - l[i - 1]) / (l[i] - l[i - 1])) / n) * Math.PI * 2; };
  })();
  const aro = (perfil, n = 160) => {  // perfil: [semieje largo, semieje corto, altura]
    const p = [], ix = [];
    for (let i = 0; i <= n; i++) for (const [a, b, y] of perfil) { const g = angulos(i / n); p.push(a * Math.cos(g), y, b * Math.sin(g)); }
    const m = perfil.length;
    for (let i = 0; i < n; i++) for (let k = 0; k < m - 1; k++) { const q = i * m + k; ix.push(q, q + 1, q + m, q + 1, q + m + 1, q + m); }
    let g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    g = g.toNonIndexed(); g.computeVertexNormals();
    return g;
  };
  quieto(aro([[150, 126, H], [150, 126, H + 3.6], [139, 115, H + 8.6], [138, 114, H + 8.6], [138, 114, H - 1]]), mChapa);
  quieto(aro([[92, 66, H + 2.7], [86, 60, H + 2.2], [86, 60, H - .4], [92, 66, H + .4]]), mChapa);
  const vuelo = new THREE.Shape(oct.map(([a, b]) => new THREE.Vector2(a, -b))), ov = new THREE.Path();
  ov.absellipse(0, 0, 146, 122, 0, Math.PI * 2, true); vuelo.holes.push(ov);
  quieto(new THREE.ShapeGeometry(vuelo, 80).rotateX(-Math.PI / 2).translate(0, H + .35, 0), mChapa);
  const pos = [], M = 6;
  const punto = (j, k) => {  // j = medio pliegue (par: cresta, impar: valle), k = de fuera a dentro
    const g = angulos(j / (2 * PLIEGUES)), t = k / M, a = 138 - 46 * t, b = 114 - 48 * t;
    return [a * Math.cos(g), j % 2 ? H - .2 + 2.4 * t : H + 8.3 - 5.8 * Math.pow(t, .8), b * Math.sin(g)];
  };
  for (let j = 0; j < 2 * PLIEGUES; j++) for (let k = 0; k < M; k++) {
    const a = punto(j, k), b = punto(j + 1, k), c = punto(j, k + 1), d = punto(j + 1, k + 1);
    pos.push(...a, ...c, ...b, ...b, ...c, ...d);
  }
  const lona = new THREE.BufferGeometry();
  lona.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  lona.computeVertexNormals();
  quieto(lona, mLona);
  // La chapa de la cubierta se apaga sola; la de la tapa fija no
  const mCubierta = mChapa.clone();
  cubierta.children.forEach((m) => { if (m.material === mChapa) m.material = mCubierta; });

  let puesto = false, abre = 1, animando = false;
  const colocar = () => {
    const e = abre * abre * (3 - 2 * abre);
    cubierta.position.y = 45 * e;
    cubierta.visible = abre < 1;
    for (const m of [mLona, mCubierta]) { m.transparent = abre > 0; m.opacity = 1 - e; m.depthWrite = abre < .5; m.needsUpdate = m.userData.t !== m.transparent; m.userData.t = m.transparent; }
  };
  colocar();
  // focos encendidos en el borde del estadio (partidos de noche)
  const sitios = [];
  for (const c of [.09, .16, .34, .41, .59, .66, .84, .91]) for (let k = -4; k <= 4; k++) { const p = contorno.en(contorno.total * c + k * 1.1); sitios.push(p.x + p.nx * 72, H + 2.6, p.z + p.nz * 72); }
  const gF = new THREE.BufferGeometry(); gF.setAttribute("position", new THREE.Float32BufferAttribute(sitios, 3));
  const halo = textura(lienzo(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fff"); g.addColorStop(.3, "rgba(255,255,255,.6)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }));
  const focos = new THREE.Points(gF, new THREE.PointsMaterial({ map: halo, color: 0xf4f8ff, size: 6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  focos.visible = false; G.add(focos);
  // Lo que tapa las gradas cuando se mira desde la calle (la cubierta no cuenta)
  const paredes = [];
  G.traverse((o) => { if (o.isMesh) paredes.push(o); });
  return {
    paredes,
    get puesto() { return puesto; },
    // Pone o quita la cubierta. "alMover" se llama en cada paso para volver a dibujar
    ponerTecho(si, alMover = () => {}, deGolpe = false) {
      puesto = si;
      if (deGolpe) { abre = si ? 0 : 1; colocar(); alMover(); return; }
      if (animando) return;
      animando = true;
      let antes = performance.now();
      const paso = (t) => {
        const meta = puesto ? 0 : 1, dt = Math.min(.05, (t - antes) / 1000) / 1.1;
        antes = t;
        abre = meta > abre ? Math.min(1, abre + dt) : Math.max(0, abre - dt);
        colocar(); alMover();
        if (abre !== meta) requestAnimationFrame(paso); else animando = false;
      };
      requestAnimationFrame(paso);
    },
    ponerNoche(n, concierto) {
      focos.visible = n && !concierto;
      for (const [m, f] of conLuz) m.emissiveIntensity = n ? f : 0;
      mLona.emissive.setHex(n ? 0x2a2f55 : 0x000000);  // la lona deja pasar algo de luz del concierto
    },
  };
}
