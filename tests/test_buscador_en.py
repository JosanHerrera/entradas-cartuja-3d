"""El intérprete entiende frases en inglés (las mismas reglas que el español)."""
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
from buscador import interpretar  # noqa: E402

CARPETA = Path(__file__).resolve().parent
# Lo que vale cada campo si la frase no lo pide (así se detectan falsos positivos)
POR_DEFECTO = {"cantidad": 1, "juntas": False, "precio_max_centimos": None, "zonas": [],
               "niveles": [], "centrada": False, "cerca_campo": False, "barato": False,
               "accesible": False}


def _casos():
    for nombre in ("frases_en.json", "frases_en_nuevas.json"):
        for caso in json.loads((CARPETA / nombre).read_text(encoding="utf-8")):
            yield pytest.param(caso["frase"], caso["esperado"], id=caso["frase"][:60])


@pytest.mark.parametrize("frase,esperado", _casos())
def test_frase_en_ingles(frase, esperado):
    c = interpretar(frase)
    for campo, valor_defecto in POR_DEFECTO.items():
        quiere = esperado.get(campo, valor_defecto)
        real = getattr(c, campo)
        if isinstance(quiere, list):
            assert sorted(real) == sorted(quiere), campo
        else:
            assert real == quiere, campo
    if "tiene_aviso" in esperado:
        assert bool(c.avisos) == esperado["tiene_aviso"]


def test_el_precio_con_simbolo_delante():
    assert interpretar("2 seats under €60").precio_max_centimos == 6000


def test_el_espanol_sigue_igual():
    c = interpretar("2 juntas, centradas, menos de 60 €")
    assert (c.cantidad, c.juntas, c.centrada, c.precio_max_centimos) == (2, True, True, 6000)