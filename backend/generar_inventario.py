import csv
from collections import Counter
from pathlib import Path
from stadium_config import (GRADA_BAJA_NUEVA, ASIENTOS_ANTIGUOS,
                            DEMO_RESTO, CAPACIDAD_TOTAL)

PREFIJO = {"preferencia": "PRE", "fondo": "FON",
           "gol_norte": "GNO", "gol_sur": "GSU"}

# ---- ESTIMADO: serie de numeración de sectores (lectura del mapa comercial) ----
# ---- DEMO: cuántos sectores hay por zona y nivel ----
SECTORES = {  # codigo nivel: (serie, nº de sectores)
    "B":  (100, 9),
    "BA": (120, 9),
    "M":  (200, 12),
    "AI": (400, 12),
    "AS": (500, 12),
}

# ---- DEMO: reparto inventado de gradas media y alta ----
FILAS_ANTIGUA = 16
PESO_ZONA = {"preferencia": 0.28, "fondo": 0.28,
             "gol_norte": 0.22, "gol_sur": 0.22}
NIVELES_DEMO = {  # codigo: (nombre, filas, peso)
    "M":  ("media", 25, 0.40),
    "AI": ("alta_inferior", 20, 0.30),
    "AS": ("alta_superior", 20, 0.30),
}


def asientos_de_bloque(zona, cod, nivel, total, filas):
    serie, nsec = SECTORES[cod]
    salida = []
    base, resto = divmod(total, filas)
    for fila in range(1, filas + 1):
        n = base + (1 if fila <= resto else 0)
        for num in range(1, n + 1):
            idx = (num - 1) * nsec // n + 1  # sector dentro de la fila
            sector = f"{PREFIJO[zona]}-{serie + idx}"
            codigo = f"{PREFIJO[zona]}-{cod}-F{fila:02d}-{num:03d}"
            salida.append([codigo, zona, nivel, sector, fila, num])
    return salida


def generar():
    salida = []
    for zona, d in GRADA_BAJA_NUEVA.items():
        salida += asientos_de_bloque(zona, "B", "baja_nueva",
                                     d["asientos"], d["filas"])
    for zona, total in ASIENTOS_ANTIGUOS.items():
        salida += asientos_de_bloque(zona, "BA", "baja_antigua",
                                     total, FILAS_ANTIGUA)
    celdas = [(z, c) for z in PESO_ZONA for c in NIVELES_DEMO]
    repartido = 0
    for i, (zona, cod) in enumerate(celdas):
        nombre, filas, peso = NIVELES_DEMO[cod]
        if i == len(celdas) - 1:
            total = DEMO_RESTO - repartido
        else:
            total = round(DEMO_RESTO * PESO_ZONA[zona] * peso)
        repartido += total
        salida += asientos_de_bloque(zona, cod, nombre, total, filas)
    return salida


if __name__ == "__main__":
    datos = generar()
    assert len(datos) == CAPACIDAD_TOTAL, "El total no cuadra"
    destino = Path(__file__).resolve().parent.parent / "data" / "asientos.csv"
    with open(destino, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["codigo", "zona", "nivel", "sector", "fila", "numero"])
        w.writerows(datos)
    print("Asientos generados:", len(datos))
    print("Sectores distintos:", len({d[3] for d in datos}))
    for nivel, n in Counter(d[2] for d in datos).items():
        print(f"  {nivel}: {n}")