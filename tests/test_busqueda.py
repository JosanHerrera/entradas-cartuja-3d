from datetime import timedelta

import pytest
from sqlalchemy import delete

from buscador import interpretar
from busqueda import buscar


@pytest.fixture
def sala(client):
    """Sala pequeña de prueba: 3 sectores de Gol Norte y 1 de Preferencia."""
    from db import PriceCategory, Seat, SessionLocal

    with SessionLocal() as s:
        s.execute(delete(PriceCategory))
        s.execute(delete(Seat))
        n = 0
        for sector in ("GNO-101", "GNO-102", "GNO-103"):
            for numero in range(1, 11):
                n += 1
                s.add(Seat(id=n, codigo=f"G-{n}", zona="gol_norte", nivel="baja_nueva",
                           sector=sector, fila=1, numero=numero))
        for numero in range(1, 7):
            n += 1
            s.add(Seat(id=n, codigo=f"P-{n}", zona="preferencia", nivel="media",
                       sector="PRE-201", fila=1, numero=numero))
        s.add(PriceCategory(event_id=1, zona="gol_norte", nivel="baja_nueva", precio_centimos=11500))
        s.add(PriceCategory(event_id=1, zona="preferencia", nivel="media", precio_centimos=19000))
        s.commit()
    return n


def ocupar(ids, minutos=10):
    from db import Hold, SessionLocal, ahora

    with SessionLocal() as s:
        for i in ids:
            s.add(Hold(event_id=1, seat_id=i, session_id="otro", expires_at=ahora() + timedelta(minutes=minutos)))
        s.commit()


def hacer(frase):
    from db import SessionLocal

    with SessionLocal() as s:
        return buscar(s, 1, interpretar(frase))


def test_exacto_devuelve_un_grupo_por_sector_con_numeros_seguidos(sala):
    r = hacer("2 juntas en gol norte hasta 120 euros")
    assert r["exacto"] and r["relajado"] == []
    assert len(r["propuestas"]) == 3
    for p in r["propuestas"]:
        nums = [a["numero"] for a in p["asientos"]]
        assert nums[1] - nums[0] == 1
        assert len({a["sector"] for a in p["asientos"]}) == 1


def test_centradas_elige_el_sector_y_los_asientos_del_medio(sala):
    r = hacer("2 juntas centradas en gol norte")
    mejor = r["propuestas"][0]
    assert mejor["sector"] == "GNO-102"
    assert [a["numero"] for a in mejor["asientos"]] == [5, 6]


def test_nunca_propone_asientos_reservados(sala):
    ocupar([15, 16])  # los asientos 5 y 6 de GNO-102 (ids 15 y 16)
    r = hacer("2 juntas centradas en gol norte")
    usados = {a["id"] for p in r["propuestas"] for a in p["asientos"]}
    assert not usados & {15, 16}


def test_una_reserva_caducada_no_bloquea(sala):
    ocupar([15, 16], minutos=-1)  # ya caducada
    r = hacer("2 juntas centradas en gol norte")
    assert {a["id"] for a in r["propuestas"][0]["asientos"]} == {15, 16}


def test_relaja_el_precio_y_lo_explica(sala):
    r = hacer("2 juntas en gol norte hasta 50 euros")
    assert not r["exacto"] and r["relajado"] == ["precio"]
    assert "por encima de tu límite" in r["explicacion"]
    assert all(a["precio_centimos"] > 5000 for a in r["propuestas"][0]["asientos"])


def test_relaja_juntas_si_no_quedan_pares(sala):
    ocupar([i for i in range(1, sala + 1) if i % 2 == 0])  # quedan asientos sueltos
    r = hacer("2 juntas")
    assert r["relajado"] == ["juntas"]
    assert len(r["propuestas"][0]["asientos"]) == 2


def test_sin_plazas_accesibles_lo_dice(sala):
    r = hacer("silla de ruedas 2 plazas")
    assert r["propuestas"] == []
    assert "accesibles" in r["explicacion"]


def test_todo_ocupado_devuelve_vacio(sala):
    ocupar(list(range(1, sala + 1)))
    r = hacer("2 juntas")
    assert r["propuestas"] == [] and not r["exacto"]


def test_endpoint(client, sala):
    r = client.get("/api/eventos/1/buscar", params={"q": "2 juntas, centradas, menos de 200 €"})
    assert r.status_code == 200
    assert {"entendido", "exacto", "relajado", "explicacion", "propuestas"} <= set(r.json())
    assert client.get("/api/eventos/1/buscar", params={"q": "  "}).status_code == 422
    assert client.get("/api/eventos/999/buscar", params={"q": "2 juntas"}).status_code == 404

    

def test_texto_en_plural_correcto(sala):
    r = hacer("2 juntas en gol norte hasta 120 euros")
    assert "3 opciones libres que cumplen" in r["explicacion"]


def test_explica_a_que_zona_cambia(sala):
    r = hacer("4 juntas, preferencia, grada baja, hasta 100 euros")
    assert r["relajado"] == ["zona", "precio"]  # cambiar la zona cuesta menos que cambiar la grada
    assert "cambia la zona (te la propongo en Gol Norte)" in r["explicacion"]


def test_explicacion_de_cambio_de_grada():
    from busqueda import _explicar

    asiento = dict(zona="preferencia", nivel="alta_superior", precio_centimos=8500)
    texto = _explicar(interpretar("4 juntas preferencia grada baja"), {"nivel"},
                      [dict(asientos=[asiento])], False)
    assert "cambia la grada (te la propongo en grada alta superior)" in texto