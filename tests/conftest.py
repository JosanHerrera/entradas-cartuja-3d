import os
from datetime import datetime

import pytest

os.environ["DATABASE_URL"] = "sqlite:///test_entradas.db"

from fastapi.testclient import TestClient  # noqa: E402
from db import (Base, Event, PriceCategory, Seat, SessionLocal,  # noqa: E402
                engine)


@pytest.fixture()
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as s:
        s.add(Event(id=1, nombre="Test", tipo="futbol",
                    fecha=datetime(2027, 1, 1)))
        s.add_all([Seat(codigo=f"T-{i}", zona="preferencia",
                        nivel="baja_nueva", sector="PRE-101",
                        fila=1, numero=i) for i in range(1, 4)])
        s.add(PriceCategory(event_id=1, zona="preferencia",
                            nivel="baja_nueva", precio_centimos=24000))
        s.commit()
    from main import app
    return TestClient(app)