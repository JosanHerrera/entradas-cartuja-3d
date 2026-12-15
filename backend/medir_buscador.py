"""Mide cuántas frases de tests/frases.json entiende bien el intérprete.

Para cada frase compara TODOS los criterios: lo que no aparece en "esperado"
debe quedarse en su valor por defecto (así también se detectan los falsos positivos).
Uso:  python backend\\medir_buscador.py
"""
import json
from pathlib import Path

from buscador import Criterios, interpretar

CAMPOS = ["cantidad", "juntas", "precio_max_centimos", "zonas", "niveles",
          "centrada", "cerca_campo", "barato", "accesible"]
RUTA = Path(__file__).resolve().parent.parent / "tests" / "frases.json"


def medir():
    """Devuelve (frases_ok, campos_ok, total_frases, fallos)."""
    casos = json.loads(RUTA.read_text(encoding="utf-8"))
    por_defecto = Criterios().a_dict()
    frases_ok = campos_ok = 0
    fallos = []
    for caso in casos:
        obtenido = interpretar(caso["frase"]).a_dict()
        esperado = {**{k: por_defecto[k] for k in CAMPOS}, **caso["esperado"]}
        mal = {k: (esperado[k], obtenido[k]) for k in CAMPOS if esperado[k] != obtenido[k]}
        campos_ok += len(CAMPOS) - len(mal)
        if mal:
            fallos.append((caso["frase"], mal))
        else:
            frases_ok += 1
    return frases_ok, campos_ok, len(casos), fallos


if __name__ == "__main__":
    frases_ok, campos_ok, total, fallos = medir()
    for frase, mal in fallos:
        print(f"\nFALLA: {frase}")
        for campo, (esp, obt) in mal.items():
            print(f"   {campo}: esperado {esp!r} -> obtenido {obt!r}")
    print(f"\nFrases totalmente bien: {frases_ok}/{total} ({100 * frases_ok / total:.0f} %)")
    print(f"Criterios bien:         {campos_ok}/{total * len(CAMPOS)} "
          f"({100 * campos_ok / (total * len(CAMPOS)):.0f} %)")