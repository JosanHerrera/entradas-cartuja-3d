"""Renderiza una imagen de prueba desde la cámara 'VistaAsiento' y la guarda en blender/salida/.
Ejecútalo DESPUÉS de construir_estadio.py (en la misma sesión de Blender)."""
import os
import time

import bpy

CARPETA = os.environ.get("SALIDA_RENDER", r"C:\dev\entradas-cartuja\blender\salida")
ANCHO, ALTO = int(os.environ.get("RENDER_ANCHO", 1600)), int(os.environ.get("RENDER_ALTO", 900))
MUESTRAS = int(os.environ.get("RENDER_MUESTRAS", 64))

os.makedirs(CARPETA, exist_ok=True)
esc = bpy.context.scene
esc.camera = bpy.data.objects["VistaAsiento"]
esc.render.engine = "CYCLES"
esc.cycles.device = "CPU"
esc.cycles.samples = MUESTRAS
esc.cycles.use_denoising = True                 # quita el ruido con pocas muestras
esc.render.resolution_x, esc.render.resolution_y = ANCHO, ALTO
esc.render.resolution_percentage = 100
esc.render.image_settings.file_format = "PNG"
esc.render.filepath = os.path.join(CARPETA, "asiento_prueba.png")

t = time.time()
bpy.ops.render.render(write_still=True)
print(f"Render terminado en {time.time() - t:.0f} s: {esc.render.filepath}")
