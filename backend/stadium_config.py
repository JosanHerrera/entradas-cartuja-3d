# Datos del estadio. Cada bloque lleva su etiqueta: CONFIRMADO / ESTIMADO / DEMO

CAPACIDAD_TOTAL = 70000  # CONFIRMADO

# Grada baja nueva (CONFIRMADO): asientos y filas por zona
GRADA_BAJA_NUEVA = {
    "preferencia": {"asientos": 2976, "filas": 16},
    "fondo":       {"asientos": 3178, "filas": 16},
    "gol_norte":   {"asientos": 4638, "filas": 32},
    "gol_sur":     {"asientos": 4638, "filas": 32},
}

# Asientos antiguos ya colocados (CONFIRMADO)
ASIENTOS_ANTIGUOS = {"preferencia": 2917, "fondo": 2944}

# Gradas media y alta (DEMO): lo que falta hasta los 70.000
# El reparto por sector no es público, lo inventamos
DEMO_RESTO = CAPACIDAD_TOTAL \
    - sum(z["asientos"] for z in GRADA_BAJA_NUEVA.values()) \
    - sum(ASIENTOS_ANTIGUOS.values())

if __name__ == "__main__":
    nuevos = sum(z["asientos"] for z in GRADA_BAJA_NUEVA.values())
    print("Asientos nuevos:", nuevos, "(oficial: 15430)")
    print("Asientos antiguos:", sum(ASIENTOS_ANTIGUOS.values()))
    print("Resto DEMO (media y alta):", DEMO_RESTO)