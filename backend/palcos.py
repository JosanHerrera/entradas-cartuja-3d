"""Palcos de demostración: una fila de cabinas de cristal entre la grada media y la alta.
Cada palco es un sector de 8 asientos (2 filas de 4) que se reserva y se paga como
cualquier otro, así que usa el mismo flujo de reserva, pago y QR. DATOS DE DEMO."""
from sqlalchemy import func, insert, select

from db import Event, PriceCategory, Seat

NIVEL = "palco"
# zona -> (prefijo del código, cuántos palcos hay)
PALCOS_POR_ZONA = {
    "preferencia": ("PRE", 14),
    "fondo": ("FON", 14),
    "gol_norte": ("GNO", 8),
    "gol_sur": ("GSU", 8),
}
FILAS, COLUMNAS = 2, 4          # asientos de cada palco
LATERALES = ("preferencia", "fondo")
PRECIO_ASIENTO_EUROS = {"lateral": 420, "gol": 320}   # DEMO, por asiento
MULTIPLICADOR = {"futbol": 1.0, "concierto": 1.15}


def asientos_de_palcos():
    filas = []
    for zona, (pref, cuantos) in PALCOS_POR_ZONA.items():
        for p in range(1, cuantos + 1):
            sector = f"{pref}-P{p:02d}"
            for f in range(1, FILAS + 1):
                for n in range(1, COLUMNAS + 1):
                    filas.append({"codigo": f"{sector}-F{f}-{n:02d}", "zona": zona, "nivel": NIVEL,
                                  "sector": sector, "fila": f, "numero": n, "pmr": False})
    return filas


def anadir_palcos(s):
    """Crea los asientos de los palcos y sus precios en todos los eventos. Se puede repetir sin problema."""
    ya = s.scalar(select(func.count()).select_from(Seat).where(Seat.nivel == NIVEL))
    if ya == 0:
        s.execute(insert(Seat), asientos_de_palcos())
    for ev in s.scalars(select(Event)).all():
        for zona in PALCOS_POR_ZONA:
            existe = s.scalar(select(PriceCategory.id).where(
                PriceCategory.event_id == ev.id, PriceCategory.zona == zona,
                PriceCategory.nivel == NIVEL))
            if existe is None:
                base = PRECIO_ASIENTO_EUROS["lateral" if zona in LATERALES else "gol"]
                euros = round(base * MULTIPLICADOR.get(ev.tipo, 1.0))
                s.add(PriceCategory(event_id=ev.id, zona=zona, nivel=NIVEL,
                                    precio_centimos=euros * 100))
    s.commit()
