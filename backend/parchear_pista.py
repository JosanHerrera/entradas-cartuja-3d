"""Prepara main.py, admin.py y busqueda.py para la pista de concierto (se puede repetir sin problema)."""
import re
from pathlib import Path

carpeta = Path(__file__).resolve().parent


def parchear(nombre, cambios):
    ruta = carpeta / nombre
    texto = ruta.read_text(encoding="utf-8-sig")
    for antes, despues, marca in cambios:
        if marca in texto:
            continue
        if antes not in texto:
            raise SystemExit(f"No encuentro este trozo en {nombre}: {antes[:70]!r}")
        texto = texto.replace(antes, despues, 1)
    ruta.write_text(texto, encoding="utf-8")
    print(nombre, "listo.")


# ---- main.py: la pista se crea sola al arrancar ----
ruta = carpeta / "main.py"
texto = ruta.read_text(encoding="utf-8-sig")
if "completar_pista" not in texto:
    texto, n = re.subn(r"^(preparar\(\).*)$",
                       r"\1\nfrom pista import completar_pista  # noqa: E402\n"
                       r"completar_pista()  # asientos y precios de la pista (solo se venden en conciertos)",
                       texto, count=1, flags=re.M)
    if n == 0:
        raise SystemExit("No encuentro la línea preparar() en main.py")
ruta.write_text(texto, encoding="utf-8")
print("main.py listo.")

# ---- busqueda.py: sin palcos y con nombres para la pista ----
parchear("busqueda.py", [
    ('"gol_norte": "Gol Norte", "gol_sur": "Gol Sur"}',
     '"gol_norte": "Gol Norte", "gol_sur": "Gol Sur", "pista": "Pista"}', '"pista": "Pista"'),
    ('"gol_norte": "North End", "gol_sur": "South End"}',
     '"gol_norte": "North End", "gol_sur": "South End", "pista": "Floor"}', '"pista": "Floor"'),
    ('"alta_superior": "grada alta superior"}',
     '"alta_superior": "grada alta superior", "pista": "pista"}', '"pista": "pista"}'),
    ('"alta_superior": "upper tier (high)"}',
     '"alta_superior": "upper tier (high)", "pista": "floor"}', '"pista": "floor"'),
    ('                                  PriceCategory.nivel == Seat.nivel))\n    )',
     '                                  PriceCategory.nivel == Seat.nivel))\n'
     '        .where(Seat.nivel != "palco")  # los palcos (8 asientos) no se proponen en la búsqueda\n    )',
     'Seat.nivel != "palco"'),
    ('cerca = NIVEL_ORDEN.index(a.nivel) / 4 +',
     'cerca = (NIVEL_ORDEN.index(a.nivel) if a.nivel in NIVEL_ORDEN else 0) / 4 +',
     'if a.nivel in NIVEL_ORDEN else 0'),
])

# ---- admin.py: la pista solo existe en conciertos y los totales cuentan solo lo que se vende ----
parchear("admin.py", [
    ("from sqlalchemy import delete, func, select",
     "from sqlalchemy import and_, delete, func, select", "from sqlalchemy import and_"),
    ("from escenario import ORGANIZADOR, ZONAS_TRAS_EL_ESCENARIO, bloquear_zonas",
     "from escenario import ORGANIZADOR, ZONAS_TRAS_EL_ESCENARIO, bloquear_zonas\n"
     "from pista import ajustar_precios_pista", "from pista import ajustar_precios_pista"),
    ("def _resumen(s, e, total_asientos):\n    vendidos = _contar(s, Ticket, e.id)",
     "def _resumen(s, e, total_asientos):\n"
     "    # solo cuentan los asientos que tienen precio (están a la venta) en este evento\n"
     "    total_asientos = s.scalar(select(func.count()).select_from(Seat).join(\n"
     "        PriceCategory, and_(PriceCategory.event_id == e.id, PriceCategory.zona == Seat.zona,\n"
     "                            PriceCategory.nivel == Seat.nivel))) or 0\n"
     "    vendidos = _contar(s, Ticket, e.id)", "solo cuentan los asientos que tienen precio"),
    ('        if datos.tipo == "concierto":  # detrás del escenario no se vende',
     '        s.flush()\n        ajustar_precios_pista(s, e)  # la pista solo se vende en conciertos\n'
     '        if datos.tipo == "concierto":  # detrás del escenario no se vende', "ajustar_precios_pista(s, e)"),
    ("        salida = []\n        for (zona, nivel), total in sorted(totales.items()):",
     "        en_venta = {(c.zona, c.nivel) for c in s.scalars(\n"
     "            select(PriceCategory).where(PriceCategory.event_id == evento_id))}\n"
     "        salida = []\n        for (zona, nivel), total in sorted(totales.items()):\n"
     "            if (zona, nivel) not in en_venta:\n                continue",
     "if (zona, nivel) not in en_venta"),
])
