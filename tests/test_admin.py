from datetime import timedelta

import pytest

CABECERA = {"X-Admin-Token": "admin-demo"}


def ocupar_y_vender():
    """Seat 1 reservado (10 min) y seat 2 vendido por 240 €."""
    from db import Hold, Order, SessionLocal, Ticket, ahora

    with SessionLocal() as s:
        s.add(Hold(event_id=1, seat_id=1, session_id="x", expires_at=ahora() + timedelta(minutes=10)))
        pedido = Order(event_id=1, email="a@b.co", total_centimos=24000, estado="pagado", created_at=ahora())
        s.add(pedido)
        s.flush()
        s.add(Ticket(order_id=pedido.id, event_id=1, seat_id=2, precio_centimos=24000, qr_token="tok-admin-1"))
        s.commit()


def test_sin_clave_o_con_clave_mala_da_401(client):
    assert client.get("/api/admin/eventos").status_code == 401
    assert client.get("/api/admin/eventos", headers={"X-Admin-Token": "mala"}).status_code == 401
    assert client.post("/api/admin/eventos/1/reiniciar").status_code == 401


def test_listar_eventos_con_ocupacion(client):
    ocupar_y_vender()
    r = client.get("/api/admin/eventos", headers=CABECERA)
    assert r.status_code == 200
    e = r.json()[0]
    assert (e["total_asientos"], e["vendidos"], e["reservados"], e["libres"]) == (3, 1, 1, 1)
    assert e["ingresos_centimos"] == 24000


def test_ocupacion_por_zona_y_nivel(client):
    ocupar_y_vender()
    r = client.get("/api/admin/eventos/1/ocupacion", headers=CABECERA)
    fila = r.json()[0]
    assert (fila["zona"], fila["nivel"]) == ("preferencia", "baja_nueva")
    assert (fila["total"], fila["vendidos"], fila["reservados"], fila["libres"]) == (3, 1, 1, 1)
    assert client.get("/api/admin/eventos/99/ocupacion", headers=CABECERA).status_code == 404


def test_cambiar_precios_se_ve_y_valida_todo_antes_de_cambiar(client):
    ok = client.put("/api/admin/eventos/1/precios", headers=CABECERA, json={"precios": [
        {"zona": "preferencia", "nivel": "baja_nueva", "precio_centimos": 25500}]})
    assert ok.status_code == 200 and ok.json()[0]["precio_centimos"] == 25500
    mal = client.put("/api/admin/eventos/1/precios", headers=CABECERA, json={"precios": [
        {"zona": "preferencia", "nivel": "baja_nueva", "precio_centimos": 30000},
        {"zona": "inventada", "nivel": "baja_nueva", "precio_centimos": 30000}]})
    assert mal.status_code == 404
    assert client.get("/api/admin/eventos/1/precios", headers=CABECERA).json()[0]["precio_centimos"] == 25500
    barato = client.put("/api/admin/eventos/1/precios", headers=CABECERA, json={"precios": [
        {"zona": "preferencia", "nivel": "baja_nueva", "precio_centimos": 5}]})
    assert barato.status_code == 422


def test_crear_evento_copia_los_precios_con_multiplicador(client):
    r = client.post("/api/admin/eventos", headers=CABECERA, json={
        "nombre": "Concierto de prueba", "tipo": "concierto", "fecha": "2027-07-01", "multiplicador": 1.5})
    assert r.status_code == 201
    nuevo = r.json()
    assert nuevo["nombre"] == "Concierto de prueba" and nuevo["libres"] == 3
    precios = client.get(f"/api/admin/eventos/{nuevo['id']}/precios", headers=CABECERA).json()
    assert [p for p in precios if p["zona"] != "pista"][0]["precio_centimos"] == 36000  # 24000 x 1,5


@pytest.mark.parametrize("cambio", [{"fecha": "mañana"}, {"fecha": "2027-13-45"}, {"tipo": "teatro"},
                                    {"nombre": "x"}, {"multiplicador": 10}, {"copiar_precios_de": 999}])
def test_crear_evento_rechaza_datos_malos(client, cambio):
    datos = {"nombre": "Evento válido", "tipo": "futbol", "fecha": "2027-07-01", **cambio}
    assert client.post("/api/admin/eventos", headers=CABECERA, json=datos).status_code == 422


def test_reiniciar_libera_asientos_solo_de_ese_evento(client):
    ocupar_y_vender()
    r = client.post("/api/admin/eventos/1/reiniciar", headers=CABECERA)
    assert r.json() == {"entradas": 1, "pedidos": 1, "reservas": 1}
    e = client.get("/api/admin/eventos", headers=CABECERA).json()[0]
    assert (e["vendidos"], e["reservados"], e["libres"]) == (0, 0, 3)
    assert client.post("/api/admin/eventos/99/reiniciar", headers=CABECERA).status_code == 404