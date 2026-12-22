# Palco · Entradas con vista 3D (maqueta no oficial)

Maqueta de una web de venta de entradas para el estadio de La Cartuja (Sevilla). Lo importante del proyecto está **dentro**: un estadio en 3D por el que te mueves, eliges asiento, ves el campo desde la butaca y compras la entrada. En los conciertos, además, el escenario tiene luces y la pista central se vende por asientos.

**Demo:** https://entradas-cartuja-3d.onrender.com
La primera carga puede tardar hasta un minuto: en el plan gratuito de Render el servidor se duerme tras 15 minutos sin visitas.

> **Maqueta no oficial. Datos de demostración.** No se vende ninguna entrada, no se cobra nada y no se usan escudos, logos ni marcas. Palco es un nombre ficticio.

*English summary: an unofficial ticketing mockup with a 3D stadium, seat view, concert stage with lights and a numbered-seat floor, 10-minute holds, simulated payment, QR tickets and a rules-based natural-language seat search (Spanish and English). Built with FastAPI, SQLAlchemy and three.js. Demo data only.*

## Dónde está el trabajo

La **portada** (la página de inicio con la lista de eventos) es un **prototipo inicial generado con IA en unos segundos**. Está ahí solo para entrar a la aplicación y **no es lo que se evalúa**.

Lo que sí es el proyecto empieza al abrir un evento:

- el estadio 3D y la lógica de sectores, niveles y asientos,
- la vista desde el asiento y el concierto con escenario y luces,
- las reservas, el pago simulado, la entrada con QR y la búsqueda,
- el backend con su base de datos, las reglas de venta y los 126 tests.

## Arquitectura

```mermaid
flowchart LR
  subgraph NAV["Navegador"]
    P["Portada<br/>(prototipo)"]
    E["Estadio 3D · three.js<br/>oval, pista, escenario y luces"]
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

- **Estadio en 3D** de forma ovalada, con sectores por zona y nivel. Se elige un sector y luego un asiento. Colores: gris (libre), amarillo (reservado), oscuro (ocupado) y azul (elegido). Plazas accesibles marcadas.
- **Vista desde el asiento:** arrastrar para girar la cabeza y rueda o pellizco para el zoom. En un concierto la vista mira al escenario.
- **Palcos** (DEMO) con sus propios sectores.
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

## Qué es real y qué no

Cada dato del proyecto lleva una etiqueta:

| Etiqueta | Significado | Ejemplos |
|---|---|---|
| **CONFIRMADO** | Dato real y comprobado | Campo de 105 × 68 m; aforo de 70.000 |
| **ESTIMADO** | Sale de prensa o de cálculos propios; puede no coincidir con el estadio real | Distancias entre el campo y las gradas |
| **DEMO** | Inventado para la maqueta | Eventos, precios, numeración de filas y asientos, palcos, pista, plazas accesibles, escenario y luces |

## Tecnología

- **Backend:** Python, FastAPI, SQLAlchemy 2 y SQLite (cambiable a PostgreSQL con la variable `DATABASE_URL`). QR con `segno`.
- **Frontend:** JavaScript sin framework, three.js (OrbitControls, Raycaster, InstancedMesh, shaders para los haces de luz) y tipografías alojadas en el propio proyecto.
- **Tests:** pytest con el cliente de pruebas de FastAPI (126 tests).
- **Despliegue:** Render (plan gratuito).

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
- El estadio 3D usa volúmenes sencillos, no un modelo realista.
- Las luces del concierto son una simulación visual, sin relación con ningún espectáculo real.

## Siguiente fase

Ideas, sin fecha: un modelo del estadio más detallado y vistas realistas desde cada asiento. Se probó con renders de Blender y se descartó por ahora para mantener el proyecto ligero; los scripts de Blender siguen en el repositorio.

## Autor

Josan Herrera · [GitHub](https://github.com/JosanHerrera)
