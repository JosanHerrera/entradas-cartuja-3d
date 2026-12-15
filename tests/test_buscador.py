import pytest

from buscador import interpretar

CASOS = [
    ("2 juntas, centradas, menos de 60 €",
     dict(cantidad=2, juntas=True, centrada=True, precio_max_centimos=6000)),
    ("4 entradas en gol norte hasta 50 euros",
     dict(cantidad=4, zonas=["gol_norte"], precio_max_centimos=5000)),
    ("una entrada barata en la grada alta",
     dict(cantidad=1, barato=True, niveles=["alta_inferior", "alta_superior"])),
    ("somos 3, preferencia, cerca del campo, máximo 120 euros en total",
     dict(cantidad=3, zonas=["preferencia"], cerca_campo=True, precio_max_centimos=4000)),
    ("dos asientos juntos en el fondo, abajo, por menos de 80€",
     dict(cantidad=2, juntas=True, zonas=["fondo"], niveles=["baja_nueva", "baja_antigua"],
          precio_max_centimos=8000)),
    ("accesible para silla de ruedas, 2 plazas",
     dict(cantidad=2, accesible=True)),
    ("pareja, centrados, lo más barato",
     dict(cantidad=2, centrada=True, barato=True)),
    ("una sola entrada en el sur, media, menos de 100",
     dict(cantidad=1, zonas=["gol_sur"], niveles=["media"], precio_max_centimos=10000)),
    ("Quiero 59,99 euros máximo para 2",
     dict(cantidad=2, precio_max_centimos=5999)),
]


@pytest.mark.parametrize("frase,esperado", CASOS)
def test_interpretar(frase, esperado):
    c = interpretar(frase)
    for campo, valor in esperado.items():
        assert getattr(c, campo) == valor, f"{campo}: {getattr(c, campo)!r} != {valor!r}"


def test_mas_de_ocho_se_recorta_con_aviso():
    c = interpretar("10 entradas juntas")
    assert c.cantidad == 8
    assert c.avisos


def test_frase_vacia_da_valores_por_defecto():
    c = interpretar("")
    assert c.cantidad == 1 and not c.juntas and c.precio_max_centimos is None