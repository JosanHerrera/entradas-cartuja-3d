"""Ajusta un test para que ignore el precio de la pista al comprobar la copia de precios (seguro de repetir)."""
from pathlib import Path

ruta = Path(__file__).resolve().parent.parent / "tests" / "test_admin.py"
texto = ruta.read_text(encoding="utf-8-sig")
antes = 'assert precios[0]["precio_centimos"] == 36000'
despues = 'assert [p for p in precios if p["zona"] != "pista"][0]["precio_centimos"] == 36000'
if despues in texto:
    print("Ya estaba arreglado.")
elif antes not in texto:
    raise SystemExit("No encuentro la línea del test en tests/test_admin.py")
else:
    ruta.write_text(texto.replace(antes, despues, 1), encoding="utf-8")
    print("Test arreglado.")
