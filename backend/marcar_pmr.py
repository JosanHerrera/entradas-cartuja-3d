"""Marca asientos PMR (movilidad reducida) de DEMO. Se puede ejecutar varias veces.

Regla inventada para la maqueta: en las gradas bajas, en cada sector,
fila 1, los dos primeros números. Un dato real vendría del estadio.
Uso:  python backend\\marcar_pmr.py
"""
from sqlalchemy import func, select, update
from db import SessionLocal, Seat

NIVELES = ("baja_nueva", "baja_antigua")
FILA = 1
NUMEROS = (1, 2)

with SessionLocal() as s:
    # Primero se limpia y luego se marca: así el resultado siempre es el mismo
    s.execute(update(Seat).values(pmr=False))
    marcados = s.execute(
        update(Seat).where(Seat.nivel.in_(NIVELES), Seat.fila == FILA, Seat.numero.in_(NUMEROS))
        .values(pmr=True)
    ).rowcount
    s.commit()
    sectores = s.scalar(select(func.count(func.distinct(Seat.sector))).where(Seat.pmr.is_(True)))
    print(f"Asientos PMR marcados: {marcados} en {sectores} sectores")
    if marcados == 0:
        print("AVISO: no coincide ningún asiento. Revisa NIVELES/FILA en este archivo.")