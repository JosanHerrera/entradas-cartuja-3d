# Palco · Entradas con vista 3D (maqueta no oficial)

Maqueta de una web de venta de entradas para el estadio de La Cartuja (Sevilla): estadio en 3D, elección de asiento, vista desde la butaca, reserva temporal, pago simulado, entrada con QR y búsqueda en lenguaje natural.

**Demo:** https://entradas-cartuja-3d.onrender.com
La primera carga puede tardar hasta un minuto: en el plan gratuito de Render el servidor se duerme tras 15 minutos sin visitas.

> **Maqueta no oficial. Datos de demostración.** No se vende ninguna entrada, no se cobra nada y no se usan escudos, logos ni marcas. Palco es un nombre ficticio.

*English summary: an unofficial ticketing mockup with a 3D stadium, seat view, 10-minute holds, simulated payment, QR tickets and a rules-based natural-language seat search (Spanish and English). Built with FastAPI, SQLAlchemy and three.js. Demo data only.*

## Qué hace

- **Estadio en 3D** con sectores por zona y nivel. Se elige un sector y luego un asiento (libre, reservado, ocupado, elegido y plaza accesible).
- **Vista desde el asiento:** arrastrar para girar la cabeza y rueda o pellizco para el zoom.
- **Reserva de 10 minutos** con cuenta atrás. La base de datos impide vender dos veces el mismo asiento (restricción `UNIQUE`).
- **Pago simulado** y entrada con **código QR** descargable.
- **Mis entradas:** las entradas compradas se recuerdan en el propio navegador, sin registro ni cuentas.
- **Búsqueda en lenguaje natural**, por ejemplo «2 juntas, centradas, menos de 60 €». Solo propone asientos libres y, si no hay, ofrece la alternativa más cercana.
- **Panel de administración:** crear eventos, cambiar precios, ver ocupación, bloquear zonas y reiniciar un evento.
- **Plazas accesibles (PMR)**, **móvil** y **español / inglés**.
- Eventos de **fútbol y de concierto**: en los conciertos, la zona de detrás del escenario no se vende.

## Qué es real y qué no

Cada dato del proyecto lleva una etiqueta:

| Etiqueta | Significado | Ejemplos |
|---|---|---|
| **CONFIRMADO** | Dato real y comprobado | Campo de 105 × 68 m |
| **ESTIMADO** | Sale de prensa o de cálculos propios; puede no coincidir con el estadio real | Distancias entre el campo y las gradas |
| **DEMO** | Inventado para la maqueta | Eventos, precios, numeración de filas y asientos, plazas accesibles, escenario del concierto |

## Tecnología

- **Backend:** Python, FastAPI, SQLAlchemy 2 y SQLite (cambiable a PostgreSQL con la variable `DATABASE_URL`). QR con `segno`.
- **Frontend:** JavaScript sin framework, three.js (OrbitControls, Raycaster, InstancedMesh) y tipografías alojadas en el propio proyecto.
- **Tests:** pytest con el cliente de pruebas de FastAPI (126 tests).
- **Despliegue:** Render (plan gratuito).

## Cómo funciona la búsqueda

Es un intérprete **basado en reglas**, sin IA externa: `buscador.py` convierte la frase en criterios (número de personas, juntas, centradas, cerca, precio máximo, zona, accesible) y `busqueda.py` los aplica sobre los asientos libres.

Se prueba con frases en español y en inglés. Las frases de prueba en inglés las escribí yo mismo, así que **no es una evaluación independiente** y no debe leerse como una tasa de acierto general.

Límites conocidos: vocabulario limitado, sin tolerancia a erratas, «detrás de la portería» encaja con las dos zonas de gol, y otras formas de decir «precio máximo» pueden fallar.

## Ejecutarlo en local

Hace falta Python 3.13.

```bash
python -m venv .venv
.venv\Scripts\activate          # en Linux o macOS: source .venv/bin/activate
pip install -r requirements.txt
cd backend
uvicorn main:app --reload
```

Abre http://127.0.0.1:8000. La primera vez, si la base de datos está vacía, se crea la demo completa (70.000 asientos, 5 eventos y precios).

- **Panel de administración:** `/admin.html`. La clave sale de la variable de entorno `ADMIN_TOKEN`. En local, si no la defines, vale `admin-demo`. **En producción hay que definir una propia.**
- **Tests:** `pytest` desde la carpeta principal.

## Limitaciones conocidas

- El plan gratuito de Render tiene disco temporal: la base de datos se recrea al reiniciar el servidor, y las compras de prueba no se conservan.
- No hay opción de cancelar una reserva, y la cuenta atrás se pierde si se recarga la página.
- «Mis entradas» vive en el navegador: no se ve desde otro dispositivo.
- La orientación del escenario y de las zonas es DEMO.
- Los asientos bloqueados por el organizador se ven como «reservado».
- El estadio 3D usa volúmenes sencillos, no un modelo realista.

## Siguiente fase

**Vistas realistas desde cada asiento, hechas con Blender:** modelar el estadio con las medidas de la maqueta, renderizar panorámicas desde asientos de muestra de cada sector y asignar a cada asiento la más cercana.

## Autor

Josan Herrera · [GitHub](https://github.com/JosanHerrera)
