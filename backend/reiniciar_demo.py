"""Borra reservas, pedidos y entradas de DEMO. Los asientos y eventos no se tocan."""
from sqlalchemy import delete

from db import Hold, Order, SessionLocal, Ticket

with SessionLocal() as s:
    entradas = s.execute(delete(Ticket)).rowcount
    pedidos = s.execute(delete(Order)).rowcount
    reservas = s.execute(delete(Hold)).rowcount
    s.commit()

print(f"Borradas: {entradas} entradas, {pedidos} pedidos, {reservas} reservas")