import os
from datetime import datetime, timezone

from sqlalchemy import ForeignKey, String, UniqueConstraint, create_engine
from sqlalchemy.orm import (DeclarativeBase, Mapped, mapped_column,
                            sessionmaker)

# SQLite en desarrollo; al desplegar bastará con definir DATABASE_URL (PostgreSQL)
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///entradas.db")
engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(bind=engine)


def ahora():
    """Hora UTC actual sin zona horaria (SQLite no guarda zonas)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Base(DeclarativeBase):
    pass


class Seat(Base):
    """Asiento: único y permanente. No depende del evento."""
    __tablename__ = "seat"
    id: Mapped[int] = mapped_column(primary_key=True)
    codigo: Mapped[str] = mapped_column(String(20), unique=True)
    zona: Mapped[str] = mapped_column(String(20))
    nivel: Mapped[str] = mapped_column(String(20))
    sector: Mapped[str] = mapped_column(String(10))
    fila: Mapped[int]
    numero: Mapped[int]
    pmr: Mapped[bool] = mapped_column(default=False)


class Event(Base):
    __tablename__ = "event"
    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(100))
    tipo: Mapped[str] = mapped_column(String(10))  # "futbol" o "concierto"
    fecha: Mapped[datetime]
    activo: Mapped[bool] = mapped_column(default=True)


class PriceCategory(Base):
    """Precio por evento y zona/nivel, en céntimos (evita errores de decimales)."""
    __tablename__ = "price_category"
    __table_args__ = (UniqueConstraint("event_id", "zona", "nivel"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("event.id"))
    zona: Mapped[str] = mapped_column(String(20))
    nivel: Mapped[str] = mapped_column(String(20))
    precio_centimos: Mapped[int]


class Hold(Base):
    """Reserva temporal de 10 min. Un solo hold por asiento y evento."""
    __tablename__ = "hold"
    __table_args__ = (UniqueConstraint("event_id", "seat_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("event.id"))
    seat_id: Mapped[int] = mapped_column(ForeignKey("seat.id"))
    session_id: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime]


class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("event.id"))
    email: Mapped[str] = mapped_column(String(120))
    total_centimos: Mapped[int]
    estado: Mapped[str] = mapped_column(String(10), default="pagado")
    created_at: Mapped[datetime] = mapped_column(default=ahora)


class Ticket(Base):
    """Entrada vendida. La restricción UNIQUE impide la doble venta."""
    __tablename__ = "ticket"
    __table_args__ = (UniqueConstraint("event_id", "seat_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"))
    event_id: Mapped[int] = mapped_column(ForeignKey("event.id"))
    seat_id: Mapped[int] = mapped_column(ForeignKey("seat.id"))
    precio_centimos: Mapped[int]
    qr_token: Mapped[str] = mapped_column(String(64), unique=True)


if __name__ == "__main__":
    Base.metadata.create_all(engine)
    print("Tablas creadas:", list(Base.metadata.tables))