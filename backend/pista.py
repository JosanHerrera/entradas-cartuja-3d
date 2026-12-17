"""Pista de concierto: sectores con asientos numerados sobre el césped.

La pista solo se vende en conciertos: un asiento está "a la venta" en un evento si ese
evento tiene precio para su zona y nivel. En fútbol no hay precio de pista, así que no existe.
Todo es DEMO: las medidas y el precio son inventados.
"""
from sqlalchemy import delete, insert, select

from db import Event, PriceCategory, Seat, SessionLocal

ZONA_PISTA = "pista"
NIVEL_PISTA = "pista"
SECTORES_PISTA = ["PIS-A", "PIS-B", "PIS-C", "PIS-D", "PIS-E", "PIS-F"]
FILAS = 20          # fila 1 = la más cercana al escenario
POR_FILA = 20       # asientos 1..20 de un lado a otro de la pista
PRECIO_PISTA_CENTIMOS = 9500  # DEMO: 95 €


def anadir_pista(s):
    """Crea los asientos de pista que falten (se puede repetir sin duplicar)."""
    existentes = set(s.scalars(select(Seat.codigo).where(Seat.zona == ZONA_PISTA)))
    filas = []
    for sector in SECTORES_PISTA:
        for f in range(1, FILAS + 1):
            for n in range(1, POR_FILA + 1):
                codigo = f"{sector}-F{f:02d}-{n:02d}"
                if codigo not in existentes:
                    filas.append(dict(codigo=codigo, zona=ZONA_PISTA, nivel=NIVEL_PISTA, sector=sector,
                                      fila=f, numero=n, pmr=False))
    if filas:
        s.execute(insert(Seat), filas)
    return len(filas)


def ajustar_precios_pista(s, evento):
    """Conciertos: la pista tiene precio. Fútbol: no tiene (no se vende)."""
    tiene = s.scalar(select(PriceCategory.id).where(
        PriceCategory.event_id == evento.id, PriceCategory.zona == ZONA_PISTA,
        PriceCategory.nivel == NIVEL_PISTA))
    if evento.tipo == "concierto":
        if tiene is None:
            s.add(PriceCategory(event_id=evento.id, zona=ZONA_PISTA, nivel=NIVEL_PISTA,
                                precio_centimos=PRECIO_PISTA_CENTIMOS))
    elif tiene is not None:
        s.execute(delete(PriceCategory).where(
            PriceCategory.event_id == evento.id, PriceCategory.zona == ZONA_PISTA))


def completar_pista():
    """Se llama al arrancar: deja la pista y sus precios en orden, también en Render."""
    with SessionLocal() as s:
        nuevos = anadir_pista(s)
        for e in s.scalars(select(Event)):
            ajustar_precios_pista(s, e)
        s.commit()
        return nuevos
