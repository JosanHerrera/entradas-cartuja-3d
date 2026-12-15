from generar_inventario import generar
from stadium_config import CAPACIDAD_TOTAL


def test_total_es_capacidad():
    assert len(generar()) == CAPACIDAD_TOTAL


def test_codigos_unicos():
    codigos = [a[0] for a in generar()]
    assert len(codigos) == len(set(codigos))


def test_asientos_nuevos_oficiales():
    nuevos = [a for a in generar() if a[2] == "baja_nueva"]
    assert len(nuevos) == 15430