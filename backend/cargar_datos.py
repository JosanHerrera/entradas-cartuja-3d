import csv
from datetime import datetime
from pathlib import Path

from sqlalchemy import func, insert, select

from db import Base, Event, PriceCategory, Seat, SessionLocal, engine
from palcos import anadir_palcos

CSV = Path(__file__).resolve().parent.parent / "data" / "asientos.csv"

# DEMO: precios base en euros por nivel -> (goles, laterales)
PRECIOS_DEMO = {
    "baja_nueva":    (115, 240),
    "baja_antigua":  (150, 180),
    "media":         (90, 190),
    "alta_inferior": (70, 120),
    "alta_superior": (50, 85),
}
MULTIPLICADOR = {"futbol": 1.0, "concierto": 1.15}
LATERALES = ("preferencia", "fondo")


def cargar():
    Base.metadata.create_all(engine)
    with SessionLocal() as s:
        if s.scalar(select(func.count()).select_from(Seat)) == 0:
            with open(CSV, encoding="utf-8") as f:
                filas = []
                for r in csv.DictReader(f):
                    r["fila"] = int(r["fila"])
                    r["numero"] = int(r["numero"])
                    r["pmr"] = False
                    filas.append(r)
            s.execute(insert(Seat), filas)
            s.commit()

        if s.scalar(select(func.count()).select_from(Event)) == 0:
            eventos = [
                Event(nombre="Partido de demostración", tipo="futbol",
                      fecha=datetime(2027, 5, 15, 21, 0)),
                Event(nombre="Concierto de demostración", tipo="concierto",
                      fecha=datetime(2027, 6, 20, 21, 30)),
            ]
            s.add_all(eventos)
            s.flush()  # asigna los ids
            # los palcos tienen su propia función de precios (palcos.py)
            pares = s.execute(select(Seat.zona, Seat.nivel).where(Seat.nivel != "palco").distinct()).all()
            for ev in eventos:
                for zona, nivel in pares:
                    gol, lateral = PRECIOS_DEMO[nivel]
                    euros = lateral if zona in LATERALES else gol
                    euros = round(euros * MULTIPLICADOR[ev.tipo])
                    s.add(PriceCategory(event_id=ev.id, zona=zona, nivel=nivel,
                                        precio_centimos=euros * 100))
            s.commit()

        anadir_palcos(s)  # DEMO: palcos de cristal (asientos y precios), repetible

        print("Asientos:", s.scalar(select(func.count()).select_from(Seat)),
              "| Eventos:", s.scalar(select(func.count()).select_from(Event)),
              "| Precios:", s.scalar(select(func.count()).select_from(PriceCategory)))


if __name__ == "__main__":
    cargar()
