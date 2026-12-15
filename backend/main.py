from fastapi import Depends, FastAPI
from sqlalchemy import select
from sqlalchemy.orm import Session
from datetime import timedelta
from pydantic import BaseModel, Field
from sqlalchemy import delete, func
from sqlalchemy.exc import IntegrityError

from fastapi import HTTPException
from db import Event, Hold, PriceCategory, Seat, SessionLocal, Ticket, ahora

app = FastAPI(title="Entradas La Cartuja 3D (maqueta no oficial, datos demo)")


def get_db():
    with SessionLocal() as s:
        yield s


@app.get("/api/eventos")
def listar_eventos(db: Session = Depends(get_db)):
    eventos = db.scalars(
        select(Event).where(Event.activo.is_(True)).order_by(Event.fecha)
    ).all()
    return [
        {"id": e.id, "nombre": e.nombre, "tipo": e.tipo,
         "fecha": e.fecha.isoformat()}
        for e in eventos
    ]



@app.get("/api/eventos/{evento_id}/sectores/{sector}/asientos")
def asientos_de_sector(evento_id: int, sector: str,
                       db: Session = Depends(get_db)):
    if db.get(Event, evento_id) is None:
        raise HTTPException(404, "Evento no encontrado")
    asientos = db.scalars(
        select(Seat).where(Seat.sector == sector)
        .order_by(Seat.fila, Seat.numero)
    ).all()
    if not asientos:
        raise HTTPException(404, "Sector no encontrado")

    vendidos = set(db.scalars(
        select(Ticket.seat_id).where(Ticket.event_id == evento_id)))
    reservados = set(db.scalars(
        select(Hold.seat_id).where(Hold.event_id == evento_id,
                                   Hold.expires_at > ahora())))
    precios = {(p.zona, p.nivel): p.precio_centimos
               for p in db.scalars(select(PriceCategory)
                                   .where(PriceCategory.event_id == evento_id))}

    resultado = []
    for a in asientos:
        if a.id in vendidos:
            estado = "vendido"
        elif a.id in reservados:
            estado = "reservado"
        else:
            estado = "libre"
        resultado.append({
            "id": a.id, "codigo": a.codigo, "fila": a.fila,
            "numero": a.numero, "pmr": a.pmr, "estado": estado,
            "precio_centimos": precios[(a.zona, a.nivel)],
        })
    return resultado



MINUTOS_RESERVA = 10


class ReservaIn(BaseModel):
    session_id: str = Field(min_length=8, max_length=64)
    asiento_ids: list[int] = Field(min_length=1, max_length=8)


@app.post("/api/eventos/{evento_id}/reservas")
def reservar(evento_id: int, datos: ReservaIn, db: Session = Depends(get_db)):
    if db.get(Event, evento_id) is None:
        raise HTTPException(404, "Evento no encontrado")
    ids = set(datos.asiento_ids)
    existentes = db.scalars(select(Seat.id).where(Seat.id.in_(ids))).all()
    if len(existentes) != len(ids):
        raise HTTPException(404, "Algún asiento no existe")

    ahora_ = ahora()
    # 1. Quitar reservas caducadas de esos asientos
    db.execute(delete(Hold).where(Hold.event_id == evento_id,
                                  Hold.seat_id.in_(ids),
                                  Hold.expires_at <= ahora_))
    # 2. Si alguno ya está vendido, paramos
    vendido = db.scalars(select(Ticket.id).where(
        Ticket.event_id == evento_id, Ticket.seat_id.in_(ids))).first()
    if vendido:
        db.rollback()
        raise HTTPException(409, "Algún asiento ya está vendido")
    # 3. Crear las reservas; si otra persona llegó antes, la base de datos
    #    lo rechaza gracias al UNIQUE de la tabla hold
    caduca = ahora_ + timedelta(minutes=MINUTOS_RESERVA)
    db.add_all([Hold(event_id=evento_id, seat_id=i,
                     session_id=datos.session_id, expires_at=caduca)
                for i in ids])
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Algún asiento ya está reservado")
    return {"asiento_ids": sorted(ids), "caduca": caduca.isoformat()}


@app.get("/api/eventos/{evento_id}/sectores")
def listar_sectores(evento_id: int, db: Session = Depends(get_db)):
    if db.get(Event, evento_id) is None:
        raise HTTPException(404, "Evento no encontrado")

    totales = db.execute(
        select(Seat.sector, Seat.zona, Seat.nivel, func.count())
        .group_by(Seat.sector, Seat.zona, Seat.nivel)
        .order_by(Seat.sector)
    ).all()
    vendidos = dict(db.execute(
        select(Seat.sector, func.count())
        .join(Ticket, Ticket.seat_id == Seat.id)
        .where(Ticket.event_id == evento_id)
        .group_by(Seat.sector)
    ).all())
    reservados = dict(db.execute(
        select(Seat.sector, func.count())
        .join(Hold, Hold.seat_id == Seat.id)
        .where(Hold.event_id == evento_id, Hold.expires_at > ahora())
        .group_by(Seat.sector)
    ).all())
    precios = {(p.zona, p.nivel): p.precio_centimos
               for p in db.scalars(select(PriceCategory)
                                   .where(PriceCategory.event_id == evento_id))}

    return [
        {"sector": s, "zona": z, "nivel": n, "total": t,
         "libres": t - vendidos.get(s, 0) - reservados.get(s, 0),
         "precio_centimos": precios[(z, n)]}
        for s, z, n, t in totales
    ]


from pathlib import Path  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402

app.mount("/", StaticFiles(
    directory=Path(__file__).resolve().parent.parent / "frontend",
    html=True), name="frontend")