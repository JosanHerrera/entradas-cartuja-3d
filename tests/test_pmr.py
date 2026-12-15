"""Plazas PMR (movilidad reducida) de DEMO: el script que las marca y la búsqueda accesible."""
import runpy
from datetime import timedelta
from pathlib import Path

import pytest
from sqlalchemy import delete, select

from buscador import interpretar
from busqueda import buscar

SCRIPT = Path(__file__).resolve().parent.parent / "backend" / "marcar_pmr.py"
# En la sala de prueba (ver "sala"), el asiento n de cada sector tiene
# id = (sector - 1) * 10 + n. Las plazas PMR son la fila 1, asientos 1 y 2 de las gradas bajas.
PMR_ESPERADOS = {1, 2, 11, 12, 21, 22}  # GNO-101, GNO-102 y GNO-103


@pytest.fixture
def sala(client):
    """3 sectores de Gol Norte (grada baja) y 1 de Preferencia (grada media), sin PMR marcados."""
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


def marcar():
    """Ejecuta backend/marcar_pmr.py igual que si lo lanzaras desde la terminal."""
    runpy.run_path(str(SCRIPT), run_name="__main__")


def ids_pmr():
    from db import Seat, SessionLocal

    with SessionLocal() as s:
        return set(s.scalars(select(Seat.id).where(Seat.pmr.is_(True))))


def ocupar(ids, minutos=10):
    from db import Hold, SessionLocal, ahora

    with SessionLocal() as s:
        for i in ids:
            s.add(Hold(event_id=1, seat_id=i, session_id="otro",
                       expires_at=ahora() + timedelta(minutes=minutos)))
        s.commit()


def hacer(frase, lang="es"):
    from db import SessionLocal

    with SessionLocal() as s:
        return buscar(s, 1, interpretar(frase), lang)


def test_el_script_marca_solo_fila_1_asientos_1_y_2_de_las_gradas_bajas(sala, capsys):
    assert ids_pmr() == set()  # antes de ejecutarlo no hay ninguna
    marcar()
    assert ids_pmr() == PMR_ESPERADOS
    assert "Asientos PMR marcados: 6 en 3 sectores" in capsys.readouterr().out


def test_el_script_se_puede_repetir_con_el_mismo_resultado(sala):
    marcar()
    marcar()
    assert ids_pmr() == PMR_ESPERADOS


def test_la_busqueda_accesible_devuelve_solo_plazas_pmr(sala):
    marcar()
    r = hacer("2 juntas accesibles")
    assert r["exacto"] and len(r["propuestas"]) == 3
    for p in r["propuestas"]:
        assert {a["id"] for a in p["asientos"]} <= PMR_ESPERADOS
        assert [a["numero"] for a in p["asientos"]] == [1, 2]


def test_la_busqueda_accesible_en_ingles_da_lo_mismo(sala):
    marcar()
    en = hacer("2 wheelchair spaces together", "en")
    es = hacer("2 plazas juntas con silla de ruedas")
    assert [p["sector"] for p in en["propuestas"]] == [p["sector"] for p in es["propuestas"]]
    assert en["entendido"] == "Looking for 2 seats together, accessible spaces"


def test_una_plaza_pmr_reservada_no_se_propone(sala):
    marcar()
    ocupar([1, 2])  # las PMR de GNO-101
    r = hacer("2 juntas accesibles")
    usados = {a["id"] for p in r["propuestas"] for a in p["asientos"]}
    assert usados and usados <= PMR_ESPERADOS - {1, 2}
    assert "GNO-101" not in {p["sector"] for p in r["propuestas"]}


def test_si_todas_las_pmr_estan_ocupadas_no_se_propone_un_asiento_normal(sala):
    marcar()
    ocupar(PMR_ESPERADOS)
    r = hacer("2 juntas accesibles")
    assert r["propuestas"] == []
    assert "No queda ningún grupo libre" in r["explicacion"]  # hay PMR, pero ninguna libre


def test_sin_marcar_ninguna_pmr_la_busqueda_lo_avisa(sala):
    r = hacer("2 juntas accesibles")
    assert r["propuestas"] == []
    assert "todavía no hay plazas accesibles" in r["explicacion"]


def test_la_api_de_asientos_indica_cuales_son_pmr(client, sala):
    marcar()
    r = client.get("/api/eventos/1/sectores/GNO-101/asientos")
    assert r.status_code == 200
    asientos = r.json()
    assert {a["id"] for a in asientos if a["pmr"]} == {1, 2}
    assert all(a["pmr"] is False for a in asientos if a["numero"] > 2)