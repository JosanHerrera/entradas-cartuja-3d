"""Bloquea la zona de detrás del escenario en los conciertos que aún no tengan ningún bloqueo.

Los conciertos nuevos ya la bloquean al crearse; este script sirve para los que
se crearon antes. Se puede ejecutar varias veces sin problema.
Uso:  python backend\\bloquear_conciertos.py
"""
from sqlalchemy import select

from db import Event, SessionLocal
from escenario import ZONAS_TRAS_EL_ESCENARIO, bloquear_zonas, zonas_bloqueadas

with SessionLocal() as s:
    for e in s.scalars(select(Event).where(Event.tipo == "concierto").order_by(Event.id)):
        if zonas_bloqueadas(s, e.id):
            print(f"{e.nombre}: ya tenía zonas bloqueadas, no se toca")
            continue
        r = bloquear_zonas(s, e.id, ZONAS_TRAS_EL_ESCENARIO)
        print(f"{e.nombre}: {r['bloqueados_nuevos']} asientos bloqueados "
              f"({r['omitidos']} omitidos por estar ya vendidos o reservados)")
    s.commit()