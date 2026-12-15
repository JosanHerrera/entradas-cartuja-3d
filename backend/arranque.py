"""Arranque de la demo: si la base de datos está vacía (por ejemplo, la primera vez
en Render), crea la demo completa: asientos, 5 eventos con precios, plazas
accesibles y la zona sin venta de los conciertos. Si ya hay datos, no toca nada."""
from datetime import datetime

from sqlalchemy import func, select, update

from cargar_datos import cargar
from db import Base, Event, PriceCategory, Seat, SessionLocal, engine
from escenario import ZONAS_TRAS_EL_ESCENARIO, bloquear_zonas

# DEMO: (nombre, tipo, fecha, evento del que se copian los precios: 1 = partido, 2 = concierto)
EVENTOS_EXTRA = [
    ("Gran Final de Copa de demostración", "futbol", datetime(2027, 9, 18, 20, 0), 1),
    ("Noche de Rock Ficticia", "concierto", datetime(2027, 8, 7, 20, 0), 2),
    ("Festival de Verano Demo", "concierto", datetime(2027, 7, 24, 20, 0), 2),
]


def preparar():
    Base.metadata.create_all(engine)
    with SessionLocal() as s:
        vacia = s.scalar(select(func.count()).select_from(Seat)) == 0
    if not vacia:
        return

    cargar()  # asientos del CSV y los eventos 1 y 2 con sus precios
    with SessionLocal() as s:
        # Plazas accesibles: fila 1, asientos 1 y 2 de las dos gradas bajas
        s.execute(update(Seat)
                  .where(Seat.nivel.in_(("baja_nueva", "baja_antigua")),
                         Seat.fila == 1, Seat.numero.in_((1, 2)))
                  .values(pmr=True))
        for nombre, tipo, fecha, origen in EVENTOS_EXTRA:
            e = Event(nombre=nombre, tipo=tipo, fecha=fecha, activo=True)
            s.add(e)
            s.flush()
            for c in s.scalars(select(PriceCategory).where(PriceCategory.event_id == origen)).all():
                s.add(PriceCategory(event_id=e.id, zona=c.zona, nivel=c.nivel,
                                    precio_centimos=c.precio_centimos))
        s.flush()
        for e in s.scalars(select(Event).where(Event.tipo == "concierto")).all():
            bloquear_zonas(s, e.id, ZONAS_TRAS_EL_ESCENARIO)
        s.commit()
