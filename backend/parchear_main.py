"""Añade a main.py el endpoint para anular una reserva (DELETE /api/eventos/{id}/reservas).
Se puede ejecutar varias veces: si ya está puesto, no hace nada."""
from pathlib import Path

RUTA = Path(__file__).resolve().parent / "main.py"
MARCA = "def anular_reserva("
NUEVO = '''class AnularIn(BaseModel):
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


'''
ANCLA = '@app.get("/api/eventos/{evento_id}/sectores")'

texto = RUTA.read_text(encoding="utf-8")
if MARCA in texto:
    print("main.py ya tenía el endpoint de anular reserva. No se cambia nada.")
elif texto.count(ANCLA) != 1:
    print("No encuentro el sitio donde insertarlo en main.py. Pásame main.py y lo hago yo.")
else:
    RUTA.write_text(texto.replace(ANCLA, NUEVO + ANCLA), encoding="utf-8")
    print("Listo: main.py ya puede anular reservas.")
