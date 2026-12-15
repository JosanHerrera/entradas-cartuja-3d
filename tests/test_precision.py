from medir_buscador import medir


def test_el_interprete_entiende_todas_las_frases_de_prueba():
    frases_ok, _, total, fallos = medir()
    assert frases_ok == total, f"Fallan {len(fallos)} frases: {[f for f, _ in fallos]}"