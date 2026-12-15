"""Los textos que devuelve la búsqueda salen en el idioma pedido."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
from buscador import interpretar  # noqa: E402
from busqueda import _avisos, _entendido, _explicar, euros  # noqa: E402


def _propuesta(zona="preferencia", nivel="baja_nueva", precio=8500, n=2):
    return {"sector": "PRE-101",
            "asientos": [{"zona": zona, "nivel": nivel, "precio_centimos": precio}] * n}


def test_entendido_en_espanol_por_defecto():
    c = interpretar("2 juntas, centradas, menos de 60 €")
    assert _entendido(c).startswith("Busco 2 asientos juntos")
    assert _entendido(c, "es") == _entendido(c)


def test_entendido_en_ingles():
    c = interpretar("2 seats together, central, under €60")
    assert _entendido(c, "en") == "Looking for 2 seats together, central, up to €60.00 each"


def test_explicacion_en_ingles_con_condiciones_relajadas():
    c = interpretar("2 seats together, north end, under €60")
    texto = _explicar(c, {"zona", "precio"}, [_propuesta()], True, "en")
    assert texto.startswith("There are no free seats that meet everything you asked for.")
    assert "I suggest it in Preferred" in texto
    assert "€85.00 per ticket, €25.00 over your limit" in texto


def test_explicacion_sin_resultados_en_ingles():
    c = interpretar("3 seats together")
    assert _explicar(c, set(), [], True, "en").startswith("There is no free group of 3 seat(s)")


def test_aviso_del_maximo_en_ingles():
    c = interpretar("10 seats together")
    assert _avisos(c, "es") == c.avisos
    assert _avisos(c, "en") == ["The maximum is 8 tickets per purchase; searching for 8."]


def test_euros_en_los_dos_idiomas():
    assert euros(8500) == "85,00 €"
    assert euros(8500, "en") == "€85.00"