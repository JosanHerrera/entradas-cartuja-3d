import io

import segno
from buscador import interpretar
from busqueda import buscar
from fastapi import Request, Response
from fastapi import Depends, FastAPI
from sqlalchemy import select
from sqlalchemy.orm import Session
from datetime import timedelta
from pydantic import BaseModel, Field
from sqlalchemy import delete, func
from sqlalchemy.exc import IntegrityError
from escenario import router as escenario_router
from admin import router as admin_router
import secrets

from fastapi import HTTPException
from db import (Event, Hold, Order, PriceCategory, Seat, SessionLocal,
                Ticket, ahora)

app = FastAPI(title="Entradas La Cartuja 3D (maqueta no oficial, datos demo)")

from arranque import preparar  # noqa: E402
preparar()  # si la base de datos está vacía (por ejemplo en Render), crea la demo completa
from pista import completar_pista  # noqa: E402
completar_pista()  # asientos y precios de la pista (solo se venden en conciertos)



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

    if (asientos[0].zona, asientos[0].nivel) not in precios:
        raise HTTPException(404, "Sector no disponible en este evento")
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

    en_venta = {(p.zona, p.nivel) for p in db.scalars(
        select(PriceCategory).where(PriceCategory.event_id == evento_id))}
    if any((a.zona, a.nivel) not in en_venta
           for a in db.scalars(select(Seat).where(Seat.id.in_(ids)))):
        raise HTTPException(409, "Algún asiento no está a la venta en este evento")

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


class AnularIn(BaseModel):
    session_id: str = Field(min_length=8, max_length=64)
    asiento_ids: list[int] = Field(min_length=1, max_length=8)


@app.delete("/api/eventos/{evento_id}/reservas")
def anular_reserva(evento_id: int, datos: AnularIn, db: Session = Depends(get_db)):
    """Anula TUS reservas temporales: los asientos quedan libres al momento."""
    r = db.execute(delete(Hold).where(
        Hold.event_id == evento_id, Hold.seat_id.in_(set(datos.asiento_ids)),
        Hold.session_id == datos.session_id))
    db.commit()
    return {"anuladas": r.rowcount}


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
        for s, z, n, t in totales if (z, n) in precios
    ]

class PagoIn(BaseModel):
    session_id: str = Field(min_length=8, max_length=64)
    asiento_ids: list[int] = Field(min_length=1, max_length=8)
    email: str = Field(max_length=120, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@app.post("/api/eventos/{evento_id}/pagos")
def pagar(evento_id: int, datos: PagoIn, db: Session = Depends(get_db)):
    """Pago SIMULADO: no se cobra nada ni se piden datos de tarjeta."""
    if db.get(Event, evento_id) is None:
        raise HTTPException(404, "Evento no encontrado")
    ids = set(datos.asiento_ids)

    # 1. Todos los asientos deben ser una reserva tuya
    holds = db.scalars(select(Hold).where(
        Hold.event_id == evento_id, Hold.seat_id.in_(ids),
        Hold.session_id == datos.session_id)).all()
    if len(holds) != len(ids):
        raise HTTPException(409, "No tienes reserva de todos esos asientos")
    # 2. Y no puede haber caducado
    if any(h.expires_at <= ahora() for h in holds):
        raise HTTPException(410, "La reserva ha caducado")

    # 3. Calcular el total con los precios del evento
    asientos = {s.id: s for s in db.scalars(select(Seat).where(Seat.id.in_(ids)))}
    precios = {(p.zona, p.nivel): p.precio_centimos
               for p in db.scalars(select(PriceCategory)
                                   .where(PriceCategory.event_id == evento_id))}
    total = sum(precios[(s.zona, s.nivel)] for s in asientos.values())

    # 4. Crear el pedido y una entrada por asiento
    pedido = Order(event_id=evento_id, email=datos.email, total_centimos=total)
    db.add(pedido)
    db.flush()  # así el pedido ya tiene su id
    pedido_id = pedido.id
    entradas = []
    for seat_id in sorted(ids):
        s = asientos[seat_id]
        precio = precios[(s.zona, s.nivel)]
        ticket = Ticket(order_id=pedido_id, event_id=evento_id, seat_id=seat_id,
                        precio_centimos=precio, qr_token=secrets.token_urlsafe(24))
        db.add(ticket)
        entradas.append({
            "codigo_asiento": s.codigo, "zona": s.zona, "nivel": s.nivel,
            "sector": s.sector, "fila": s.fila, "numero": s.numero,
            "precio_centimos": precio, "qr_token": ticket.qr_token,
        })

    # 5. Las reservas ya no hacen falta
    db.execute(delete(Hold).where(Hold.event_id == evento_id,
                                  Hold.seat_id.in_(ids)))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Algún asiento ya está vendido")
    return {"pedido_id": pedido_id, "total_centimos": total, "entradas": entradas}


def _buscar_entrada(db: Session, token: str):
    fila = db.execute(
        select(Ticket, Seat, Event)
        .join(Seat, Ticket.seat_id == Seat.id)
        .join(Event, Ticket.event_id == Event.id)
        .where(Ticket.qr_token == token)
    ).first()
    if fila is None:
        raise HTTPException(404, "Entrada no encontrada")
    return fila


@app.get("/api/entradas/{token}")
def ver_entrada(token: str, db: Session = Depends(get_db)):
    t, s, e = _buscar_entrada(db, token)
    return {
        "evento": e.nombre, "tipo": e.tipo, "fecha": e.fecha.isoformat(),
        "zona": s.zona, "nivel": s.nivel, "sector": s.sector,
        "fila": s.fila, "numero": s.numero, "pmr": s.pmr,
        "precio_centimos": t.precio_centimos, "valida": True,
        "aviso": "Maqueta no oficial. Entrada de demostración sin validez real.",
    }


@app.get("/api/entradas/{token}/qr.svg")
def qr_entrada(token: str, request: Request, db: Session = Depends(get_db)):
    _buscar_entrada(db, token)  # da 404 si el token no existe
    url = f"{request.base_url}entrada.html?t={token}"
    buf = io.BytesIO()
    segno.make(url, error="m").save(buf, kind="svg", scale=6, border=2)
    return Response(content=buf.getvalue(), media_type="image/svg+xml")

from pathlib import Path  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402

@app.get("/api/eventos/{evento_id}/buscar")
def buscar_asientos(evento_id: int, q: str = "", lang: str = "es"):
    if not q.strip() or len(q) > 200:
        raise HTTPException(422, "Escribe una frase de hasta 200 caracteres")
    with SessionLocal() as s:
        if s.get(Event, evento_id) is None:
            raise HTTPException(404, "Evento no encontrado")
        return buscar(s, evento_id, interpretar(q), lang)
    

app.include_router(admin_router)
app.include_router(escenario_router)



app.mount("/", StaticFiles(
    directory=Path(__file__).resolve().parent.parent / "frontend",
    html=True), name="frontend")
