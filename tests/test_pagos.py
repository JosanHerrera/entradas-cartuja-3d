from datetime import timedelta

from db import Hold, SessionLocal, ahora

EMAIL = "prueba@example.com"


def reservar(client, sesion, ids):
    return client.post("/api/eventos/1/reservas",
                       json={"session_id": sesion, "asiento_ids": ids})


def pagar(client, sesion, ids, email=EMAIL):
    return client.post("/api/eventos/1/pagos",
                       json={"session_id": sesion, "asiento_ids": ids,
                             "email": email})


def test_pago_ok(client):
    reservar(client, "sesion-0001", [1, 2])
    r = pagar(client, "sesion-0001", [1, 2])
    assert r.status_code == 200
    datos = r.json()
    assert len(datos["entradas"]) == 2
    assert datos["total_centimos"] == 48000
    assert len({e["qr_token"] for e in datos["entradas"]}) == 2


def test_pago_sin_reserva(client):
    assert pagar(client, "sesion-0001", [1]).status_code == 409


def test_pago_de_otra_sesion(client):
    reservar(client, "sesion-0001", [1])
    assert pagar(client, "sesion-0002", [1]).status_code == 409


def test_pago_con_reserva_caducada(client):
    reservar(client, "sesion-0001", [1])
    with SessionLocal() as s:
        hold = s.query(Hold).first()
        hold.expires_at = ahora() - timedelta(minutes=1)
        s.commit()
    assert pagar(client, "sesion-0001", [1]).status_code == 410


def test_asiento_pagado_no_se_puede_reservar(client):
    reservar(client, "sesion-0001", [1])
    pagar(client, "sesion-0001", [1])
    assert reservar(client, "sesion-0002", [1]).status_code == 409


def test_asiento_pagado_sale_vendido(client):
    reservar(client, "sesion-0001", [1])
    pagar(client, "sesion-0001", [1])
    datos = client.get("/api/eventos/1/sectores/PRE-101/asientos").json()
    estados = {a["numero"]: a["estado"] for a in datos}
    assert estados[1] == "vendido"
    assert estados[2] == "libre"


def test_email_invalido(client):
    reservar(client, "sesion-0001", [1])
    assert pagar(client, "sesion-0001", [1], email="no-es-un-email").status_code == 422

    

def comprar_una(client):
    reservar(client, "sesion-0001", [1])
    return pagar(client, "sesion-0001", [1]).json()["entradas"][0]["qr_token"]


def test_ver_entrada(client):
    token = comprar_una(client)
    r = client.get(f"/api/entradas/{token}")
    assert r.status_code == 200
    datos = r.json()
    assert datos["sector"] == "PRE-101"
    assert datos["fila"] == 1 and datos["numero"] == 1
    assert datos["valida"] is True


def test_qr_es_svg(client):
    token = comprar_una(client)
    r = client.get(f"/api/entradas/{token}/qr.svg")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("image/svg+xml")
    assert "<svg" in r.text


def test_entrada_inexistente(client):
    assert client.get("/api/entradas/token-que-no-existe").status_code == 404
    assert client.get("/api/entradas/token-que-no-existe/qr.svg").status_code == 404