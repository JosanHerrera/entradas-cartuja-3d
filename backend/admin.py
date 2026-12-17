"""API de administración: eventos, precios, ocupación y reinicio de la demo.

Se protege con una clave en la cabecera X-Admin-Token. La clave sale de la
variable de entorno ADMIN_TOKEN. Si no existe, se usa "admin-demo": vale para
probar en tu ordenador, pero al publicar la web hay que poner otra.
"""
import os
import secrets
from datetime import date, datetime
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import and_, delete, func, select

from db import Event, Hold, Order, PriceCategory, Seat, SessionLocal, Ticket, ahora
from escenario import ORGANIZADOR, ZONAS_TRAS_EL_ESCENARIO, bloquear_zonas
from pista import ajustar_precios_pista

CLAVE_ADMIN = os.environ.get("ADMIN_TOKEN", "admin-demo")


def requiere_admin(x_admin_token: str = Header(default="")):
    if not secrets.compare_digest(x_admin_token.encode(), CLAVE_ADMIN.encode()):
        raise HTTPException(401, "Clave de administración incorrecta")


router = APIRouter(prefix="/api/admin", dependencies=[Depends(requiere_admin)])


class EventoIn(BaseModel):
    nombre: str = Field(min_length=3, max_length=80)
    tipo: Literal["futbol", "concierto"]
    fecha: str  # AAAA-MM-DD
    copiar_precios_de: int | None = None  # id de un evento; si no, el primero
    multiplicador: float = Field(default=1.0, ge=0.5, le=3.0)


class PrecioIn(BaseModel):
    zona: str
    nivel: str
    precio_centimos: int = Field(ge=100, le=1_000_000)


class EscenarioIn(BaseModel):
    zonas_bloqueadas: list[str] = Field(max_length=4)


class PreciosIn(BaseModel):
    precios: list[PrecioIn] = Field(min_length=1, max_length=100)


def _fecha_para_la_base_de_datos(texto: str):
    """Convierte AAAA-MM-DD al tipo que use la columna (fecha, fecha y hora o texto)."""
    try:
        d = date.fromisoformat(texto)
    except ValueError:
        raise HTTPException(422, "Fecha no válida: usa el formato AAAA-MM-DD")
    tipo = Event.__table__.c.fecha.type.python_type
    if tipo is datetime:
        return datetime(d.year, d.month, d.day, 20, 0)
    if tipo is date:
        return d
    return texto


def _contar(s, tabla, evento_id, *condiciones):
    return s.scalar(select(func.count()).select_from(tabla)
                    .where(tabla.event_id == evento_id, *condiciones)) or 0


def _resumen(s, e, total_asientos):
    # solo cuentan los asientos que tienen precio (están a la venta) en este evento
    total_asientos = s.scalar(select(func.count()).select_from(Seat).join(
        PriceCategory, and_(PriceCategory.event_id == e.id, PriceCategory.zona == Seat.zona,
                            PriceCategory.nivel == Seat.nivel))) or 0
    vendidos = _contar(s, Ticket, e.id)
    reservados = _contar(s, Hold, e.id, Hold.expires_at > ahora(), Hold.session_id != ORGANIZADOR)
    bloqueados = _contar(s, Hold, e.id, Hold.session_id == ORGANIZADOR)
    ingresos = s.scalar(select(func.sum(Ticket.precio_centimos)).where(Ticket.event_id == e.id)) or 0
    return {"id": e.id, "nombre": e.nombre, "tipo": e.tipo, "fecha": str(e.fecha), "activo": e.activo,
            "total_asientos": total_asientos, "vendidos": vendidos, "reservados": reservados,
            "bloqueados": bloqueados, "libres": total_asientos - vendidos - reservados - bloqueados,
            "ingresos_centimos": ingresos}


def _evento_o_404(s, evento_id):
    e = s.get(Event, evento_id)
    if e is None:
        raise HTTPException(404, "Evento no encontrado")
    return e


@router.get("/eventos")
def listar_eventos():
    with SessionLocal() as s:
        total = s.scalar(select(func.count(Seat.id)))
        return [_resumen(s, e, total) for e in s.scalars(select(Event).order_by(Event.id))]


@router.post("/eventos", status_code=201)
def crear_evento(datos: EventoIn):
    fecha = _fecha_para_la_base_de_datos(datos.fecha)
    with SessionLocal() as s:
        origen = datos.copiar_precios_de
        if origen is None:
            origen = s.scalar(select(Event.id).order_by(Event.id).limit(1))
        categorias = s.scalars(select(PriceCategory).where(PriceCategory.event_id == origen)).all() if origen else []
        if not categorias:
            raise HTTPException(422, "No hay precios que copiar: elige un evento que ya tenga precios")
        e = Event(nombre=datos.nombre.strip(), tipo=datos.tipo, fecha=fecha, activo=True)
        s.add(e)
        s.flush()  # así e.id ya existe
        for c in categorias:
            s.add(PriceCategory(event_id=e.id, zona=c.zona, nivel=c.nivel,
                                precio_centimos=round(c.precio_centimos * datos.multiplicador)))
        s.flush()
        ajustar_precios_pista(s, e)  # la pista solo se vende en conciertos
        if datos.tipo == "concierto":  # detrás del escenario no se vende
            bloquear_zonas(s, e.id, ZONAS_TRAS_EL_ESCENARIO)
        s.commit()
        return _resumen(s, e, s.scalar(select(func.count(Seat.id))))


@router.get("/eventos/{evento_id}/precios")
def ver_precios(evento_id: int):
    with SessionLocal() as s:
        _evento_o_404(s, evento_id)
        filas = s.scalars(select(PriceCategory).where(PriceCategory.event_id == evento_id)
                          .order_by(PriceCategory.zona, PriceCategory.nivel)).all()
        return [{"zona": c.zona, "nivel": c.nivel, "precio_centimos": c.precio_centimos} for c in filas]


@router.put("/eventos/{evento_id}/precios")
def cambiar_precios(evento_id: int, datos: PreciosIn):
    """Cambia precios de entradas que aún no se han vendido; las ya vendidas conservan el suyo."""
    with SessionLocal() as s:
        _evento_o_404(s, evento_id)
        existentes = {(c.zona, c.nivel): c for c in
                      s.scalars(select(PriceCategory).where(PriceCategory.event_id == evento_id))}
        for p in datos.precios:  # primero se comprueba todo; si algo falla, no se cambia nada
            if (p.zona, p.nivel) not in existentes:
                raise HTTPException(404, f"No existe la categoría {p.zona} / {p.nivel}")
        for p in datos.precios:
            existentes[(p.zona, p.nivel)].precio_centimos = p.precio_centimos
        s.commit()
    return ver_precios(evento_id)


@router.get("/eventos/{evento_id}/ocupacion")
def ver_ocupacion(evento_id: int):
    with SessionLocal() as s:
        _evento_o_404(s, evento_id)
        clave = (Seat.zona, Seat.nivel)
        totales = {(z, n): c for z, n, c in s.execute(select(*clave, func.count()).group_by(*clave))}
        vendidos = {(z, n): (c, i or 0) for z, n, c, i in s.execute(
            select(*clave, func.count(), func.sum(Ticket.precio_centimos))
            .join(Ticket, Ticket.seat_id == Seat.id).where(Ticket.event_id == evento_id).group_by(*clave))}
        reservados = {(z, n): c for z, n, c in s.execute(
            select(*clave, func.count()).join(Hold, Hold.seat_id == Seat.id)
            .where(Hold.event_id == evento_id, Hold.expires_at > ahora(), Hold.session_id != ORGANIZADOR)
            .group_by(*clave))}
        bloqueados = {(z, n): c for z, n, c in s.execute(
            select(*clave, func.count()).join(Hold, Hold.seat_id == Seat.id)
            .where(Hold.event_id == evento_id, Hold.session_id == ORGANIZADOR).group_by(*clave))}
        en_venta = {(c.zona, c.nivel) for c in s.scalars(
            select(PriceCategory).where(PriceCategory.event_id == evento_id))}
        salida = []
        for (zona, nivel), total in sorted(totales.items()):
            if (zona, nivel) not in en_venta:
                continue
            v, ingresos = vendidos.get((zona, nivel), (0, 0))
            r = reservados.get((zona, nivel), 0)
            b = bloqueados.get((zona, nivel), 0)
            salida.append({"zona": zona, "nivel": nivel, "total": total, "vendidos": v,
                           "reservados": r, "bloqueados": b, "libres": total - v - r - b,
                           "ingresos_centimos": ingresos})
        return salida


@router.post("/eventos/{evento_id}/reiniciar")
def reiniciar_evento(evento_id: int):
    """Borra compras y reservas de clientes de ESTE evento. Los bloqueos del organizador se mantienen."""
    with SessionLocal() as s:
        _evento_o_404(s, evento_id)
        entradas = s.execute(delete(Ticket).where(Ticket.event_id == evento_id)).rowcount
        pedidos = s.execute(delete(Order).where(Order.event_id == evento_id)).rowcount
        reservas = s.execute(delete(Hold).where(
            Hold.event_id == evento_id, Hold.session_id != ORGANIZADOR)).rowcount
        s.commit()
    return {"entradas": entradas, "pedidos": pedidos, "reservas": reservas}


@router.put("/eventos/{evento_id}/escenario")
def configurar_escenario(evento_id: int, datos: EscenarioIn):
    """Elige qué zonas NO se venden (por ejemplo, la de detrás del escenario)."""
    with SessionLocal() as s:
        _evento_o_404(s, evento_id)
        try:
            resultado = bloquear_zonas(s, evento_id, datos.zonas_bloqueadas)
        except ValueError as error:
            raise HTTPException(422, str(error))
        s.commit()
        return resultado