"""Guarda en data/estadio.json la estructura real del estadio (zonas, niveles, sectores,
filas y asientos por fila) para que Blender construya el mismo estadio que la web."""
import json
import sys
from pathlib import Path

from sqlalchemy import func, select

sys.path.insert(0, str(Path(__file__).resolve().parent))
from db import Seat, SessionLocal  # noqa: E402

SALIDA = Path(__file__).resolve().parent.parent / "data" / "estadio.json"


def exportar():
    with SessionLocal() as s:
        filas = s.execute(
                        select(Seat.zona, Seat.nivel, Seat.sector, Seat.fila, func.count())
            .group_by(Seat.zona, Seat.nivel, Seat.sector, Seat.fila)
            .order_by(Seat.zona, Seat.nivel, Seat.sector, Seat.fila)
        ).all()
    estructura = {}
    for zona, nivel, sector, fila, columnas in filas:
        sectores = estructura.setdefault(zona, {}).setdefault(nivel, {})
        sectores.setdefault(sector, []).append(columnas)  # una entrada por fila, en orden
    salida = {
        zona: {
            nivel: [{"sector": sec, "columnas_por_fila": cols} for sec, cols in sorted(sectores.items())]
            for nivel, sectores in niveles.items()
        }
        for zona, niveles in estructura.items()
    }
    SALIDA.parent.mkdir(exist_ok=True)
    SALIDA.write_text(json.dumps(salida, ensure_ascii=False), encoding="utf-8")
    sectores = sum(len(v) for n in salida.values() for v in n.values())
    asientos = sum(sum(s["columnas_por_fila"]) for n in salida.values() for v in n.values() for s in v)
    print(f"Guardado {SALIDA}: {len(salida)} zonas, {sectores} sectores, {asientos} asientos")


if __name__ == "__main__":
    exportar()
