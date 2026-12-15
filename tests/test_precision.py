import pytest

from medir_buscador import RUTA, medir

ARCHIVOS = [RUTA, RUTA.with_name("frases_nuevas.json")]


@pytest.mark.parametrize("archivo", ARCHIVOS, ids=lambda a: a.name)
def test_el_interprete_entiende_todas_las_frases_de_prueba(archivo):
    frases_ok, _, total, fallos = medir(archivo)
    assert frases_ok == total, f"Fallan {len(fallos)} frases: {[f for f, _ in fallos]}"