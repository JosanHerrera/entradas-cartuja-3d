"""Escenario y zonas que no están a la venta.

Un asiento bloqueado es una reserva permanente a nombre del ORGANIZADOR (en los
sistemas de entradas reales se llaman "holds" del organizador). Así queda fuera de
la venta, de las reservas y de la búsqueda sin tocar el resto del código.
"""
from datetime import datetime

from fastapi import APIRouter, HTTPException
from sqlalchemy import delete, func, insert, select

from db import Event, Hold, Seat, SessionLocal, Ticket

ORGANIZADOR = "ORGANIZADOR"
ZONAS = ["preferencia", "fondo", "gol_norte", "gol_sur"]
SIN_CADUCIDAD = datetime(2100, 1, 1)
ZONAS_TRAS_EL_ESCENARIO = ["gol_norte"]  # DEMO: el escenario se coloca en el lado de Gol Norte

router = APIRouter()


def zonas_bloqueadas(s, evento_id):
    con_bloqueo = set(s.scalars(
        select(Seat.zona).join(Hold, Hold.seat_id == Seat.id)
        .where(Hold.event_id == evento_id, Hold.session_id == ORGANIZADOR).distinct()))
    return [z for z in ZONAS if z in con_bloqueo]


def bloquear_zonas(s, evento_id, zonas):
    """Deja bloqueadas EXACTAMENTE estas zonas. No toca asientos vendidos ni reservados por clientes."""
    desconocidas = set(zonas) - set(ZONAS)
    if desconocidas:
        raise ValueError("Zona desconocida: " + ", ".join(sorted(desconocidas)))
    deseadas = set(zonas)

    quitar = set(zonas_bloqueadas(s, evento_id)) - deseadas
    liberados = 0
    if quitar:
        liberados = s.execute(delete(Hold).where(
            Hold.event_id == evento_id, Hold.session_id == ORGANIZADOR,
            Hold.seat_id.in_(select(Seat.id).where(Seat.zona.in_(list(quitar)))))).rowcount

    nuevos = 0
    if deseadas:
        ocupados_por_alguien = select(Hold.seat_id).where(Hold.event_id == evento_id)
        vendidos = select(Ticket.seat_id).where(Ticket.event_id == evento_id)
        ids = s.scalars(select(Seat.id).where(
            Seat.zona.in_(list(deseadas)), Seat.id.not_in(ocupados_por_alguien),
            Seat.id.not_in(vendidos))).all()
        if ids:
            s.execute(insert(Hold), [dict(event_id=evento_id, seat_id=i, session_id=ORGANIZADOR,
                                          expires_at=SIN_CADUCIDAD) for i in ids])
        nuevos = len(ids)

    en_esas_zonas = s.scalar(select(func.count()).select_from(Seat)
                             .where(Seat.zona.in_(list(deseadas)))) if deseadas else 0
    bloqueados = s.scalar(select(func.count()).select_from(Hold).where(
        Hold.event_id == evento_id, Hold.session_id == ORGANIZADOR)) or 0
    return {"zonas_bloqueadas": zonas_bloqueadas(s, evento_id), "bloqueados_nuevos": nuevos,
            "liberados": liberados, "omitidos": en_esas_zonas - bloqueados}


@router.get("/api/eventos/{evento_id}/escenario")
def ver_escenario(evento_id: int):
    """Público: la web lo usa para dibujar el escenario y oscurecer las zonas no disponibles."""
    with SessionLocal() as s:
        e = s.get(Event, evento_id)
        if e is None:
            raise HTTPException(404, "Evento no encontrado")
        return {"tipo": e.tipo, "zonas_bloqueadas": zonas_bloqueadas(s, evento_id)}