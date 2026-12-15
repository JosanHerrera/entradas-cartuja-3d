"""Hace fotos 360 grados (panoramas) desde asientos de muestra del estadio.

Se ejecuta SIN abrir la ventana de Blender, desde la terminal (ver instrucciones de Palco).
Para cada asiento de muestra: reconstruye el estadio (sin público pegado a la cámara),
coloca una cámara panorámica a la altura de los ojos y guarda un JPG.
Si el archivo ya existe se salta, así puedes parar y seguir otro día.

Variables opcionales (entorno):
  PANO_MODO=prueba   -> solo 3 asientos, para medir el tiempo
  PANO_ANCHO / PANO_ALTO / PANO_MUESTRAS   -> calidad (por defecto 2048 x 1024, 48 muestras)
  PANO_SALIDA        -> carpeta de salida (por defecto frontend/vistas/futbol)
  ESTADIO_JSON       -> estructura del estadio (por defecto data/estadio.json)
"""
import json
import math
import os
import sys
import time

import bpy
from mathutils import Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SALIDA = os.environ.get("PANO_SALIDA", os.path.join(RAIZ, "frontend", "vistas", "futbol"))
ANCHO = int(os.environ.get("PANO_ANCHO", 2048))
ALTO = int(os.environ.get("PANO_ALTO", 1024))
MUESTRAS = int(os.environ.get("PANO_MUESTRAS", 48))
MODO = os.environ.get("PANO_MODO", "completo")
ESTRUCTURA = os.environ.get("ESTADIO_JSON", os.path.join(RAIZ, "data", "estadio.json"))

# 1) cargar construir_estadio.py sin ejecutarlo
ruta_construir = os.path.join(AQUI, "construir_estadio.py")
ns = {"__PALCO_NO_MAIN__": True, "__name__": "palco_estadio", "__file__": ruta_construir}
os.environ["ESTADIO_JSON"] = ESTRUCTURA
exec(compile(open(ruta_construir, encoding="utf-8").read(), ruta_construir, "exec"), ns)
a_blender, COLOCACION, NIVELES = ns["a_blender"], ns["COLOCACION"], ns["NIVELES"]
ORDEN, DIST_ALT, HUECO = ns["ORDEN_NIVELES"], ns["ALTURA_OJOS"], ns["HUECO_PASILLO"]


def asientos_de_muestra(estructura):
    """Elige asientos repartidos: en cada zona y nivel, 3 sectores (izquierda, centro, derecha), fila del medio."""
    muestras = []
    for zona, col in COLOCACION.items():
        niveles = estructura.get(zona, {})
        offset, h_previa = col["dist"], 0.0
        for nivel in ORDEN:
            sectores = niveles.get(nivel)
            if not sectores:
                continue
            d = NIVELES[nivel]
            h0, h1, prof = h_previa, d["alt"], d["prof"]
            h_previa = h1
            n_filas = max(len(s["columnas_por_fila"]) for s in sectores)
            fila = n_filas // 2
            dz = prof / n_filas
            suelo = h0 + (h1 - h0) * (fila + 1) / n_filas
            lz = offset + dz * (fila + 0.5)
            largo = col["largo"]
            ancho_sector = largo / len(sectores)
            indices = sorted({round((len(sectores) - 1) * f) for f in (0.17, 0.5, 0.83)})
            for i in indices:
                lx = -largo / 2 + ancho_sector * (i + 0.5)
                pos = Vector(a_blender(zona, lx, lz, suelo + DIST_ALT))
                muestras.append({"zona": zona, "nivel": nivel, "sector": sectores[i].get("sector"),
                                 "indice_sector": i, "sectores_en_nivel": len(sectores), "fila": fila + 1,
                                 "archivo": f"{zona}_{nivel}_{i:02d}.jpg", "pos": pos})
            offset += prof
    return muestras


def preparar_render():
    esc = bpy.context.scene
    esc.render.engine = "CYCLES"
    esc.cycles.device = "CPU"
    esc.cycles.samples = MUESTRAS
    esc.cycles.use_denoising = True
    esc.render.resolution_x, esc.render.resolution_y = ANCHO, ALTO
    esc.render.resolution_percentage = 100
    esc.render.image_settings.file_format = "JPEG"
    esc.render.image_settings.quality = 88


def camara_panoramica(pos):
    cam = bpy.data.cameras.new("Pano")
    cam.type = "PANO"
    try:
        cam.panorama_type = "EQUIRECTANGULAR"
    except Exception:
        cam.cycles.panorama_type = "EQUIRECTANGULAR"
    o = bpy.data.objects.new("Pano", cam)
    bpy.context.scene.collection.objects.link(o)
    o.location = pos
    dx, dy = -pos.x, -pos.y                          # el centro de la imagen mira al centro del campo
    yaw = math.atan2(-dx, dy)
    o.rotation_euler = (math.radians(90), 0, yaw)    # horizonte recto
    bpy.context.scene.camera = o
    return o


def main():
    with open(ESTRUCTURA, encoding="utf-8") as f:
        estructura = json.load(f)
    muestras = asientos_de_muestra(estructura)
    if MODO == "prueba":
        paso = max(1, len(muestras) // 3)
        muestras = muestras[::paso][:3]
    os.makedirs(SALIDA, exist_ok=True)
    indice = [{k: v for k, v in m.items() if k != "pos"} for m in muestras]
    with open(os.path.join(SALIDA, "indice.json"), "w", encoding="utf-8") as f:
        json.dump({"ancho": ANCHO, "alto": ALTO, "vistas": indice}, f, ensure_ascii=False, indent=1)
    print(f"Panoramas previstos: {len(muestras)} (carpeta: {SALIDA})")
    inicio = time.time()
    hechos = 0
    for n, m in enumerate(muestras, 1):
        destino = os.path.join(SALIDA, m["archivo"])
        if os.path.exists(destino):
            print(f"[{n}/{len(muestras)}] ya existe, salto: {m['archivo']}")
            continue
        t0 = time.time()
        ns["EVITAR"][:] = [m["pos"]]                 # sin público pegado a la cámara
        ns["DETALLE_CERCA"][:] = [m["pos"]]          # y con más detalle en la gente cercana
        ns["main"]()                                 # reconstruye el estadio
        preparar_render()
        camara_panoramica(m["pos"])
        esc = bpy.context.scene
        esc.render.filepath = destino
        bpy.ops.render.render(write_still=True)
        hechos += 1
        media = (time.time() - inicio) / hechos
        print(f"[{n}/{len(muestras)}] {m['archivo']} en {time.time() - t0:.0f} s | quedan ~{media * (len(muestras) - n) / 60:.0f} min")
    print("Terminado.")


main()
