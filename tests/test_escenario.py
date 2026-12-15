from datetime import timedelta

import pytest

CABECERA = {"X-Admin-Token": "admin-demo"}


def bloquear(client, zonas):
    return client.put("/api/admin/eventos/1/escenario", headers=CABECERA, json={"zonas_bloqueadas": zonas})


def test_ver_escenario_es_publico(client):
    r = client.get("/api/eventos/1/escenario")
    assert r.status_code == 200
    assert r.json() == {"tipo": "futbol", "zonas_bloqueadas": []}
    assert client.get("/api/eventos/99/escenario").status_code == 404


def test_bloquear_y_desbloquear_una_zona(client):
    r = bloquear(client, ["preferencia"])
    assert r.status_code == 200
    assert (r.json()["zonas_bloqueadas"], r.json()["bloqueados_nuevos"], r.json()["omitidos"]) == (["preferencia"], 3, 0)
    assert client.get("/api/eventos/1/escenario").json()["zonas_bloqueadas"] == ["preferencia"]
    e = client.get("/api/admin/eventos", headers=CABECERA).json()[0]
    assert (e["bloqueados"], e["reservados"], e["libres"]) == (3, 0, 0)
    r = bloquear(client, [])
    assert (r.json()["zonas_bloqueadas"], r.json()["liberados"]) == ([], 3)
    assert client.get("/api/admin/eventos", headers=CABECERA).json()[0]["libres"] == 3


def test_un_asiento_bloqueado_no_se_puede_reservar(client):
    bloquear(client, ["preferencia"])
    r = client.post("/api/eventos/1/reservas", json={"session_id": "sesion-prueba-1", "asiento_ids": [1]})
    assert r.status_code == 409
    bloquear(client, [])
    r = client.post("/api/eventos/1/reservas", json={"session_id": "sesion-prueba-1", "asiento_ids": [1]})
    assert r.status_code == 200


def test_la_busqueda_no_propone_asientos_bloqueados(client):
    from buscador import interpretar
    from busqueda import buscar
    from db import SessionLocal

    bloquear(client, ["preferencia"])
    with SessionLocal() as s:
        r = buscar(s, 1, interpretar("2 juntas"))
    assert r["propuestas"] == []


def test_no_se_bloquea_lo_que_ya_es_de_un_cliente(client):
    from db import Hold, SessionLocal, ahora

    with SessionLocal() as s:
        s.add(Hold(event_id=1, seat_id=1, session_id="cliente-1", expires_at=ahora() + timedelta(minutes=5)))
        s.commit()
    r = bloquear(client, ["preferencia"]).json()
    assert (r["bloqueados_nuevos"], r["omitidos"]) == (2, 1)
    e = client.get("/api/admin/eventos", headers=CABECERA).json()[0]
    assert (e["bloqueados"], e["reservados"]) == (2, 1)


def test_reiniciar_borra_lo_de_clientes_pero_mantiene_los_bloqueos(client):
    from db import Hold, SessionLocal, ahora

    with SessionLocal() as s:
        s.add(Hold(event_id=1, seat_id=1, session_id="cliente-1", expires_at=ahora() + timedelta(minutes=5)))
        s.commit()
    bloquear(client, ["preferencia"])  # bloquea los asientos 2 y 3; el 1 es de un cliente
    r = client.post("/api/admin/eventos/1/reiniciar", headers=CABECERA).json()
    assert r["reservas"] == 1
    assert client.get("/api/eventos/1/escenario").json()["zonas_bloqueadas"] == ["preferencia"]
    e = client.get("/api/admin/eventos", headers=CABECERA).json()[0]
    assert (e["bloqueados"], e["reservados"], e["libres"]) == (2, 0, 1)


def test_zona_desconocida_o_sin_clave(client):
    assert bloquear(client, ["la_luna"]).status_code == 422
    assert client.put("/api/admin/eventos/1/escenario", json={"zonas_bloqueadas": []}).status_code == 401
    assert client.put("/api/admin/eventos/99/escenario", headers=CABECERA, json={"zonas_bloqueadas": []}).status_code == 404


def test_crear_un_concierto_bloquea_la_zona_tras_el_escenario(client):
    from db import Seat, SessionLocal

    with SessionLocal() as s:
        s.add(Seat(id=10, codigo="G-10", zona="gol_norte", nivel="alta_superior", sector="GNO-501", fila=1, numero=1))
        s.add(Seat(id=11, codigo="G-11", zona="gol_sur", nivel="alta_superior", sector="GSU-501", fila=1, numero=1))
        s.commit()
    r = client.post("/api/admin/eventos", headers=CABECERA, json={
        "nombre": "Concierto con escenario", "tipo": "concierto", "fecha": "2027-07-01"})
    nuevo = r.json()
    assert nuevo["bloqueados"] == 1
    esc = client.get(f"/api/eventos/{nuevo['id']}/escenario").json()
    assert esc == {"tipo": "concierto", "zonas_bloqueadas": ["gol_norte"]}
    futbol = client.post("/api/admin/eventos", headers=CABECERA, json={
        "nombre": "Otro partido", "tipo": "futbol", "fecha": "2027-07-02"}).json()
    assert futbol["bloqueados"] == 0