from datetime import timedelta

from db import Hold, SessionLocal, ahora


def reservar(client, sesion, ids):
    return client.post("/api/eventos/1/reservas",
                       json={"session_id": sesion, "asiento_ids": ids})


def test_reserva_ok(client):
    assert reservar(client, "sesion-0001", [1]).status_code == 200


def test_no_doble_reserva(client):
    assert reservar(client, "sesion-0001", [1]).status_code == 200
    assert reservar(client, "sesion-0002", [1]).status_code == 409


def test_reserva_caducada_se_libera(client):
    reservar(client, "sesion-0001", [1])
    with SessionLocal() as s:
        hold = s.query(Hold).first()
        hold.expires_at = ahora() - timedelta(minutes=1)
        s.commit()
    assert reservar(client, "sesion-0002", [1]).status_code == 200


def test_estado_reservado(client):
    reservar(client, "sesion-0001", [1])
    datos = client.get("/api/eventos/1/sectores/PRE-101/asientos").json()
    estados = {a["numero"]: a["estado"] for a in datos}
    assert estados[1] == "reservado"
    assert estados[2] == "libre"

    

def test_sectores_cuentan_libres(client):
    reservar(client, "sesion-0001", [1])
    sectores = client.get("/api/eventos/1/sectores").json()
    assert len(sectores) == 1
    assert sectores[0]["total"] == 3
    assert sectores[0]["libres"] == 2
    assert sectores[0]["precio_centimos"] == 24000