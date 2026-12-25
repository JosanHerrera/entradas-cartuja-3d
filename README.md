# Palco · Entradas con vista 3D (maqueta no oficial)

Maqueta de una web de venta de entradas para el Estadio de La Cartuja (Sevilla). Entras en un estadio en 3D con sus 70.000 butacas, eliges la tuya, **ves el campo desde ella** y compras la entrada. De día o de noche, en un partido, en un concierto o desde un palco.

![Vista del campo desde la grada en un partido de noche](frontend/fotos/hero-partido.webp)

| Concierto | Palco por dentro | El estadio en la ciudad |
|---|---|---|
| ![Concierto con escenario, luces y pista](frontend/fotos/concierto-noche.webp) | ![Palco con sillones de cuero y vista al campo](frontend/fotos/palco.webp) | ![El estadio de noche, visto desde fuera](frontend/fotos/partido-noche.webp) |

Las imágenes están sacadas del propio estadio 3D, que se dibuja en directo en el navegador.

**Demo:** https://entradas-cartuja-3d.onrender.com
La primera carga puede tardar hasta un minuto: en el plan gratuito de Render el servidor se duerme tras 15 minutos sin visitas.

> **Maqueta no oficial. Datos de demostración.** No se vende ninguna entrada, no se cobra nada y no se usan escudos, logos ni marcas. Palco es un nombre ficticio.

*English summary: an unofficial ticketing mockup with a real-time 3D stadium (70,000 seats, day and night), the view from any seat, private boxes, a concert stage with lights and a numbered-seat floor, 10-minute holds, simulated payment, QR tickets and a rules-based natural-language seat search (Spanish and English). Built with FastAPI, SQLAlchemy and three.js. Demo data only.*

## Dónde está el trabajo

- **El estadio 3D.** Se genera entero por código, sin modelos descargados: gradas, butacas, palcos, fachada, cubierta y ciudad. Las texturas (césped, hormigón, madera, cuero, cielo) también las dibuja el programa.
- **Cada butaca es un asiento real de la base de datos,** colocada en su fila y su número, no un decorado.
- **Que vaya fluido.** 70.000 butacas en un móvil obligan a cuidar el rendimiento (lo cuento más abajo).
- **La compra completa:** reserva, pago simulado, entrada con QR y panel de administración, con una base de datos que impide vender dos veces el mismo asiento y 126 tests.

Está desarrollado con prompts a **Claude Code**, revisando y probando cada paso.

## Arquitectura

```mermaid
flowchart LR
  subgraph NAV["Navegador"]
    P["Portada"]
    E["Estadio 3D · three.js<br/>gradas, palcos, pista,<br/>escenario, fachada y ciudad"]
    B["Buscador y carrito"]
    T["Mis entradas y<br/>página de entrada con QR"]
    A["Panel de administración"]
  end

  subgraph API["API · FastAPI"]
    V["Eventos, sectores<br/>y asientos"]
    R["Reservas de 10 min<br/>y anulación"]
    PG["Pago simulado<br/>y QR"]
    BU["Búsqueda por reglas<br/>buscador.py + busqueda.py"]
    AD["Admin<br/>clave X-Admin-Token"]
    AR["Arranque<br/>crea la demo si la BD está vacía"]
  end

  DB[("SQLite<br/>PostgreSQL opcional")]

  E -->|"GET sectores y asientos"| V
  E -->|"POST y DELETE reservas"| R
  E -->|"POST pagos"| PG
  B -->|"GET buscar"| BU
  T -->|"GET entradas y qr.svg"| PG
  A -->|"/api/admin"| AD
  V --> DB
  R --> DB
  PG --> DB
  BU --> DB
  AD --> DB
  AR --> DB
```

Reglas que sostienen el diseño:

- **Un asiento solo se vende una vez:** `UNIQUE` por evento y asiento, tanto en reservas como en entradas.
- **Qué se vende en cada evento lo decide el precio:** un sector está a la venta solo si el evento tiene precio para su zona y nivel. Por eso la pista existe en los conciertos y no en el fútbol.
- **Bloquear una zona** (por ejemplo, detrás del escenario) es una reserva permanente del organizador.
- **La base de datos se crea sola** al arrancar si está vacía.

## Qué hace

- **Estadio en 3D** con sectores por zona y nivel, dentro de una ciudad con calles, parques, río y tráfico. Se elige un sector y luego un asiento. Colores: gris (libre), amarillo (reservado), oscuro (ocupado) y azul (elegido). Plazas accesibles marcadas.
- **De día y de noche:** los partidos empiezan de día y los conciertos de noche, y un botón lo cambia al momento.
- **Estadio con cubierta:** un botón la pone para verlo por fuera, inspirado en la fachada real.
- **Vista desde el asiento:** arrastrar para girar la cabeza y rueda o pellizco para el zoom. En un concierto la vista mira al escenario.
- **Palcos** (DEMO): 44 palcos de 8 butacas, con su interior de madera, barra y cristalera. Se compra una butaca o el palco completo.
- **Conciertos:**
  - escenario con **luces, haces, láser y pantallas** que cambian de canción cada pocos segundos (se pueden apagar con un botón);
  - **pista central con asientos numerados** (6 sectores, 2.400 asientos DEMO) que se compran como los demás;
  - la zona de detrás del escenario no se vende.
  - Un sector solo está a la venta en un evento si ese evento tiene precio para él: por eso la pista existe en los conciertos y no en el fútbol.
- **Reserva de 10 minutos** con cuenta atrás y opción de **anular la reserva**. La base de datos impide vender dos veces el mismo asiento (restricción `UNIQUE`).
- **Pago simulado** y **entrada con QR**: el QR abre una página de entrada con todos los datos.
- **Mis entradas:** las entradas compradas se recuerdan en el propio navegador, sin registro ni cuentas.
- **Búsqueda en lenguaje natural**, por ejemplo «2 juntas, centradas, menos de 60 €». Solo propone asientos libres y, si no hay, ofrece la alternativa más cercana.
- **Panel de administración:** crear eventos, cambiar precios, ver ocupación, bloquear zonas y reiniciar un evento.
- **Móvil** y **español / inglés**.

## Panel de administración

Es privado: solo se entra con la clave. En la demo pública no se puede abrir, así que aquí se ve por dentro. Las ventas de las capturas son compras de prueba.

**Todos los eventos de un vistazo:** entradas vendidas, reservadas y libres, ocupación e ingresos.

![Lista de eventos con ventas, ocupación e ingresos](capturas/admin-eventos.webp)

**Detalle de un evento:** ventas y precio de cada grada, que se pueden cambiar sin afectar a lo ya vendido. También se cierran zonas; aquí, Gol Norte, que queda detrás del escenario.

![Detalle de un concierto con zonas sin venta, ventas y precios por grada](capturas/admin-detalle.webp)

**Crear un evento:** se copian los precios de otro y se suben o bajan con un multiplicador.

![Formulario para crear un evento](capturas/admin-crear-evento.webp)

## Qué es real y qué no

Cada dato del proyecto lleva una etiqueta:

| Etiqueta | Significado | Ejemplos |
|---|---|---|
| **CONFIRMADO** | Dato real y comprobado | Campo de 105 × 68 m; aforo de 70.000 |
| **ESTIMADO** | Sale de prensa o de cálculos propios; puede no coincidir con el estadio real | Distancias entre el campo y las gradas; fachada y cubierta, sacadas a ojo de fotos |
| **DEMO** | Inventado para la maqueta | Eventos, precios, numeración de filas y asientos, palcos, pista, plazas accesibles, escenario, luces y ciudad |

## Tecnología

- **Backend:** Python, FastAPI, SQLAlchemy 2 y SQLite (cambiable a PostgreSQL con la variable `DATABASE_URL`). QR con `segno`.
- **Frontend:** JavaScript sin framework, three.js (OrbitControls, Raycaster, InstancedMesh, sombras, materiales PBR y shaders para las luces) y tipografías alojadas en el propio proyecto.
- **Tests:** pytest con el cliente de pruebas de FastAPI (126 tests).
- **Despliegue:** Render (plan gratuito).

## Cómo va fluido con 70.000 butacas

- **Butacas instanciadas:** cada sector se dibuja de una sola vez, no butaca a butaca.
- **Dos niveles de detalle:** la butaca completa solo cerca de tus ojos; de lejos, una versión de pocos triángulos.
- **Dibuja solo cuando hace falta:** en el móvil, si no tocas nada en un partido, no se redibuja la escena y se ahorra batería.
- **Sombras calculadas una vez,** porque el sol no se mueve.
- **Se adapta al aparato:** si los fotogramas tardan demasiado, baja la nitidez sola.

| Archivo de `frontend/` | Qué hace |
|---|---|
| `main.js` | Cámara, selección, reserva y pago |
| `oval.js`, `butacas.js` | Gradas y butacas, colocadas según la base de datos |
| `palco.js` | Interior de los palcos |
| `pista.js`, `escenario.js` | Pista y escenario de los conciertos, con sus luces |
| `exterior.js`, `ciudad.js` | Fachada, cubierta y alrededores |
| `ambiente.js`, `texturas.js` | Día y noche, césped y texturas generadas por código |

## Cómo funciona la búsqueda

Es un intérprete **basado en reglas**, sin IA externa: `buscador.py` convierte la frase en criterios (número de personas, juntas, centradas, cerca, precio máximo, zona, accesible) y `busqueda.py` los aplica sobre los asientos libres.

Se prueba con frases en español y en inglés. Las frases de prueba en inglés las escribí yo mismo, así que **no es una evaluación independiente** y no debe leerse como una tasa de acierto general.

Límites conocidos: vocabulario limitado, sin tolerancia a erratas, «detrás de la portería» encaja con las dos zonas de gol, y otras formas de decir «precio máximo» pueden fallar. La búsqueda no propone palcos.

## Ejecutarlo en local

Hace falta Python 3.13.

```bash
python -m venv .venv
.venv\Scripts\activate          # en Linux o macOS: source .venv/bin/activate
pip install -r requirements.txt
cd backend
uvicorn main:app --reload
```

Abre http://127.0.0.1:8000. La primera vez, si la base de datos está vacía, se crea la demo completa (70.000 asientos, palcos, pista, 5 eventos y precios).

- **Panel de administración:** `/admin.html`. La clave sale de la variable de entorno `ADMIN_TOKEN`. En local, si no la defines, vale `admin-demo`. **En producción hay que definir una propia.**
- **Tests:** `pytest` desde la carpeta principal.

## Limitaciones conocidas

- El plan gratuito de Render tiene disco temporal: la base de datos se recrea al reiniciar el servidor, y las compras de prueba no se conservan.
- La cuenta atrás de la reserva se pierde si se recarga la página.
- «Mis entradas» vive en el navegador: no se ve desde otro dispositivo.
- La orientación del escenario y de las zonas es DEMO.
- Los asientos bloqueados por el organizador se ven como «reservado».
- La ciudad y la decoración de los palcos son inventadas; la fachada y la cubierta se inspiran en fotos, sin planos.
- En móviles antiguos el estadio puede tardar en cargar o verse con menos nitidez.
- Las luces del concierto son una simulación visual, sin relación con ningún espectáculo real.

## Lo que probé y descarté

Antes de esta versión hice las vistas desde el asiento con renders de **Blender**. Quedaban fijas y solo cubrían unos pocos puntos, así que pasé todo a 3D en directo: ahora se ve desde cualquier butaca. Los scripts siguen en la carpeta `blender/`.

## Autor

Josan Herrera · [GitHub](https://github.com/JosanHerrera)
