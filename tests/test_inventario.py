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

    

def test_todos_tienen_sector():
    assert all(a[3] for a in generar())


def test_numero_de_sectores():
    assert len({a[3] for a in generar()}) == 198