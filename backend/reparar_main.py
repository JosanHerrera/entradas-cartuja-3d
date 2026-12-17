"""Arregla los acentos rotos de main.py y prepara la API para eventos sin pista (seguro de repetir)."""
import re
from pathlib import Path

ruta = Path(__file__).resolve().parent / "main.py"
texto = ruta.read_text(encoding="utf-8-sig")


def reparar(cadena):
    """Deshace 'AlgÃºn' -> 'Algún' (UTF-8 leído como Windows-1252). Devuelve None si no se puede."""
    datos = bytearray()
    for c in cadena:
        try:
            datos += c.encode("cp1252")
        except UnicodeEncodeError:
            if ord(c) < 256:
                datos += c.encode("latin-1")
            else:
                return None
    try:
        return datos.decode("utf-8")
    except UnicodeDecodeError:
        return None


roto = re.compile("[ÃÂâ][\u0080-\u00bf\u0152\u0153\u0160\u0161\u0178\u017d\u017e\u0192\u02c6\u02dc\u2013\u2014\u2018-\u201e\u2020-\u2022\u2026\u2030\u2039\u203a\u20ac\u2122]")
if roto.search(texto):
    entero = reparar(texto)
    if entero is not None:
        texto = entero
    else:  # mezcla de líneas buenas y rotas: se arregla línea a línea
        texto = "\n".join((reparar(l) if roto.search(l) and reparar(l) is not None else l)
                          for l in texto.split("\n"))
    print("Acentos reparados.")
else:
    print("Los acentos ya estaban bien.")


def cambiar(antes, despues, marca):
    global texto
    if marca in texto:
        return
    if antes not in texto:
        raise SystemExit("No encuentro este trozo en main.py: " + antes[:60])
    texto = texto.replace(antes, despues, 1)


# 1) la lista de sectores solo incluye los que tienen precio en ese evento (la pista solo se vende en conciertos)
cambiar("        for s, z, n, t in totales\n    ]",
        "        for s, z, n, t in totales if (z, n) in precios\n    ]",
        "for s, z, n, t in totales if (z, n) in precios")

# 2) un sector sin precio en este evento no existe para ese evento
cambiar("    resultado = []\n    for a in asientos:",
        "    if (asientos[0].zona, asientos[0].nivel) not in precios:\n"
        "        raise HTTPException(404, \"Sector no disponible en este evento\")\n"
        "    resultado = []\n    for a in asientos:",
        "Sector no disponible en este evento")

# 3) no se puede reservar un asiento que no está a la venta en este evento
cambiar("    ahora_ = ahora()\n    # 1. Quitar reservas caducadas",
        "    en_venta = {(p.zona, p.nivel) for p in db.scalars(\n"
        "        select(PriceCategory).where(PriceCategory.event_id == evento_id))}\n"
        "    if any((a.zona, a.nivel) not in en_venta\n"
        "           for a in db.scalars(select(Seat).where(Seat.id.in_(ids)))):\n"
        "        raise HTTPException(409, \"Algún asiento no está a la venta en este evento\")\n\n"
        "    ahora_ = ahora()\n    # 1. Quitar reservas caducadas",
        "no está a la venta en este evento")

ruta.write_text(texto, encoding="utf-8")  # sin BOM
print("main.py listo.")
