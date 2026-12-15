"""Construye el estadio de la maqueta en Blender (versión 3: gradas, público, techo, focos y luz de noche).

Uso: abre este archivo en la pestaña Scripting de Blender y pulsa "Run Script" (▶).
Lee la estructura real de data/estadio.json (la crea backend/exportar_estadio.py).

Medidas: las mismas que frontend/main.js.
  CONFIRMADO: campo de 105 x 68 m.   ESTIMADO: distancias campo-gradas.   DEMO: el resto.
Ejes: la web usa (x, y, z) con y hacia arriba. Blender usa (X, Y, Z) con Z hacia arriba.
Equivalencia: X = x, Y = -z, Z = y.
"""
import json
import math
import os
import random

import bmesh
import bpy
from mathutils import Vector

# ------------------------------------------------------------------ ajustes
RUTA_JSON = os.environ.get("ESTADIO_JSON", r"C:\dev\entradas-cartuja\data\estadio.json")

CAMPO_LARGO, CAMPO_ANCHO = 105.0, 68.0          # CONFIRMADO
DIST_LATERAL, DIST_GOL = 8.5, 14.0              # ESTIMADO (prensa)
ORDEN_NIVELES = ["baja_nueva", "baja_antigua", "media", "alta_inferior", "alta_superior"]
NIVELES = {                                     # DEMO: profundidad y altura del borde de atrás
    "baja_nueva":    {"prof": 12, "alt": 6,  "tono": 1.00},
    "baja_antigua":  {"prof": 10, "alt": 10, "tono": 0.85},
    "media":         {"prof": 16, "alt": 18, "tono": 0.70},
    "alta_inferior": {"prof": 14, "alt": 26, "tono": 0.55},
    "alta_superior": {"prof": 14, "alt": 34, "tono": 0.40},
}
# DEMO: lado del campo de cada zona: largo de la tribuna, distancia, posición (x, z) y giro
COLOCACION = {
    "preferencia": {"largo": CAMPO_LARGO + 20, "dist": DIST_LATERAL, "pos": (0, CAMPO_ANCHO / 2), "giro": 0},
    "fondo":       {"largo": CAMPO_LARGO + 20, "dist": DIST_LATERAL, "pos": (0, -CAMPO_ANCHO / 2), "giro": math.pi},
    "gol_norte":   {"largo": CAMPO_ANCHO + 2 * DIST_LATERAL, "dist": DIST_GOL, "pos": (-CAMPO_LARGO / 2, 0), "giro": -math.pi / 2},
    "gol_sur":     {"largo": CAMPO_ANCHO + 2 * DIST_LATERAL, "dist": DIST_GOL, "pos": (CAMPO_LARGO / 2, 0), "giro": math.pi / 2},
}
COLOR_ZONA = {                                  # los mismos colores de la web
    "preferencia": (0.90, 0.49, 0.13), "fondo": (0.20, 0.60, 0.86),
    "gol_norte": (0.18, 0.80, 0.44), "gol_sur": (0.61, 0.35, 0.71),
}
DETALLE_RADIO = 30.0       # el público a menos de 30 m de la cámara se dibuja con más detalle
HUECO_PASILLO = 0.6        # separación entre sectores (pasillo)
ALTURA_OJOS = 1.15         # ojos de una persona sentada, sobre el suelo de la fila


# ------------------------------------------------------------------ utilidades
def a_blender(zona, lx, lz, h):
    """Punto de la tribuna (lx a lo ancho, lz hacia fuera del campo, h altura) -> coordenadas de Blender."""
    col = COLOCACION[zona]
    c, s = math.cos(col["giro"]), math.sin(col["giro"])
    x = col["pos"][0] + lx * c + lz * s          # mismo giro que three.js
    z = col["pos"][1] - lx * s + lz * c
    return (x, -z, h)


def limpiar_escena():
    bpy.ops.object.select_all(action="SELECT") if bpy.context.object else None
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coleccion in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for bloque in list(coleccion):
            coleccion.remove(bloque)


def material(nombre, color, rugosidad=0.5, metalico=0.0, brillo_extra=None):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Roughness"].default_value = rugosidad
    p.inputs["Metallic"].default_value = metalico
    return m


def material_cesped():
    """Césped con franjas de 5,25 m (20 franjas en los 105 m) y algo de variación."""
    m = bpy.data.materials.new("Cesped")
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    p = n["Principled BSDF"]
    p.inputs["Roughness"].default_value = 0.85
    pos = n.new("ShaderNodeNewGeometry")
    sep = n.new("ShaderNodeSeparateXYZ")
    div = n.new("ShaderNodeMath"); div.operation = "DIVIDE"; div.inputs[1].default_value = 5.25
    fl = n.new("ShaderNodeMath"); fl.operation = "FLOOR"
    mod = n.new("ShaderNodeMath"); mod.operation = "MODULO"; mod.inputs[1].default_value = 2.0
    ruido = n.new("ShaderNodeTexNoise"); ruido.inputs["Scale"].default_value = 40.0
    ruido.inputs["Detail"].default_value = 6.0
    mezcla = n.new("ShaderNodeMix"); mezcla.data_type = "RGBA"
    mezcla.inputs["A"].default_value = (0.02, 0.16, 0.03, 1)
    mezcla.inputs["B"].default_value = (0.05, 0.30, 0.05, 1)
    var = n.new("ShaderNodeMix"); var.data_type = "RGBA"; var.inputs["Factor"].default_value = 0.25
    var.inputs["B"].default_value = (0.03, 0.12, 0.03, 1)
    l.new(pos.outputs["Position"], sep.inputs["Vector"])
    l.new(sep.outputs["X"], div.inputs[0])
    l.new(div.outputs[0], fl.inputs[0])
    l.new(fl.outputs[0], mod.inputs[0])
    l.new(mod.outputs[0], mezcla.inputs["Factor"])
    l.new(mezcla.outputs["Result"], var.inputs["A"])
    l.new(ruido.outputs["Fac"], var.inputs["Factor"])
    l.new(var.outputs["Result"], p.inputs["Base Color"])
    return m


def objeto_desde_malla(nombre, verts, caras, mat, coleccion, plano=False):
    malla = bpy.data.meshes.new(nombre)
    malla.from_pydata(verts, [], caras)
    malla.update()
    bm = bmesh.new()
    bm.from_mesh(malla)
    if plano:                                   # superficies planas: la cara mira hacia arriba
        bm.normal_update()
        for cara in bm.faces:
            if cara.normal.z < 0:
                cara.normal_flip()
    else:                                       # cuerpos cerrados: las caras miran hacia fuera
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(malla)
    bm.free()
    obj = bpy.data.objects.new(nombre, malla)
    obj.data.materials.append(mat)
    coleccion.objects.link(obj)
    return obj


class Constructor:
    """Acumula vértices y caras de muchas piezas para crear un solo objeto por material."""
    def __init__(self):
        self.v, self.f = [], []
        self.c = []                              # color de cada cara (solo para el público)
        self.zona_actual = None

    def caja(self, centro, tam, zona, color=None):
        """Caja alineada con la tribuna de la zona. centro = (lx, lz, h); tam = (ancho, fondo, alto)."""
        lx, lz, h = centro
        ax, az, ah = tam[0] / 2, tam[1] / 2, tam[2] / 2
        base = len(self.v)
        for dx in (-ax, ax):
            for dz in (-az, az):
                for dh in (-ah, ah):
                    self.v.append(a_blender(zona, lx + dx, lz + dz, h + dh))
        # índices: (dx, dz, dh) -> 4*i + 2*j + k
        for c in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            self.f.append(tuple(base + i for i in c))
            if color is not None:
                self.c.append(color)

    def cilindro(self, centro, radios, alto, zona, color=None, lados=8):
        """Cilindro vertical (sección ovalada). radios = (rx, rz)."""
        lx, lz, h = centro
        base = len(self.v)
        for hh in (-alto / 2, alto / 2):
            for i in range(lados):
                t = 2 * math.pi * i / lados
                self.v.append(a_blender(self.zona_actual, lx + radios[0] * math.cos(t), lz + radios[1] * math.sin(t), h + hh))
        caras = [tuple(base + i for i in range(lados - 1, -1, -1)), tuple(base + lados + i for i in range(lados))]
        for i in range(lados):
            j = (i + 1) % lados
            caras.append((base + i, base + j, base + lados + j, base + lados + i))
        for c in caras:
            self.f.append(c)
            if color is not None:
                self.c.append(color)

    def elipsoide(self, centro, radios, zona, color=None, seg=8, anillos=5):
        """Esfera achatada o alargada (cabezas). radios = (rx, rz, rh)."""
        lx, lz, h = centro
        base = len(self.v)
        self.v.append(a_blender(zona, lx, lz, h + radios[2]))
        for a in range(1, anillos):
            fi = math.pi * a / anillos
            for i in range(seg):
                t = 2 * math.pi * i / seg
                self.v.append(a_blender(zona, lx + radios[0] * math.sin(fi) * math.cos(t),
                                        lz + radios[1] * math.sin(fi) * math.sin(t), h + radios[2] * math.cos(fi)))
        self.v.append(a_blender(zona, lx, lz, h - radios[2]))
        polo_s = len(self.v) - 1
        caras = []
        for i in range(seg):
            j = (i + 1) % seg
            caras.append((base, base + 1 + j, base + 1 + i))
        for a in range(anillos - 2):
            r0, r1 = base + 1 + a * seg, base + 1 + (a + 1) * seg
            for i in range(seg):
                j = (i + 1) % seg
                caras.append((r0 + i, r0 + j, r1 + j, r1 + i))
        ultimo = base + 1 + (anillos - 2) * seg
        for i in range(seg):
            j = (i + 1) % seg
            caras.append((ultimo + i, ultimo + j, polo_s))
        for c in caras:
            self.f.append(c)
            if color is not None:
                self.c.append(color)

    def prisma(self, perfil, x0, x1, zona):
        """Perfil (lz, h) extruido a lo ancho de x0 a x1."""
        base = len(self.v)
        m = len(perfil)
        for lx in (x0, x1):
            for lz, h in perfil:
                self.v.append(a_blender(zona, lx, lz, h))
        self.f.append(tuple(base + i for i in range(m - 1, -1, -1)))
        self.f.append(tuple(base + m + i for i in range(m)))
        for i in range(m):
            j = (i + 1) % m
            self.f.append((base + i, base + j, base + m + j, base + m + i))

    def tira(self, p0, p1, ancho, h=0.02):
        """Línea plana sobre el campo entre dos puntos (x, z de la web)."""
        dx, dz = p1[0] - p0[0], p1[1] - p0[1]
        d = math.hypot(dx, dz)
        nx, nz = -dz / d * ancho / 2, dx / d * ancho / 2
        base = len(self.v)
        for px, pz in ((p0[0] + nx, p0[1] + nz), (p0[0] - nx, p0[1] - nz),
                       (p1[0] - nx, p1[1] - nz), (p1[0] + nx, p1[1] + nz)):
            self.v.append((px, -pz, h))
        self.f.append((base, base + 1, base + 2, base + 3))


# ------------------------------------------------------------------ construcción
def construir_campo(coleccion):
    mat_cesped = material_cesped()
    mat_linea = material("LineaCampo", (0.9, 0.9, 0.9), 0.8)
    # césped: ocupa el campo y un margen de 6 m hasta las gradas
    mc = Constructor()
    hx, hz = CAMPO_LARGO / 2 + 6, CAMPO_ANCHO / 2 + 6
    mc.v = [(-hx, -hz, 0), (hx, -hz, 0), (hx, hz, 0), (-hx, hz, 0)]
    mc.f = [(0, 1, 2, 3)]
    obj = objeto_desde_malla("Cesped", mc.v, mc.f, mat_cesped, coleccion, plano=True)
    # líneas reglamentarias
    L, A, w = CAMPO_LARGO / 2, CAMPO_ANCHO / 2, 0.12
    ln = Constructor()
    for a, b in (((-L, -A), (L, -A)), ((L, -A), (L, A)), ((L, A), (-L, A)), ((-L, A), (-L, -A)), ((0, -A), (0, A))):
        ln.tira(a, b, w)
    for lado in (-1, 1):                       # áreas grande y pequeña de cada portería
        for prof, mitad in ((16.5, 20.16), (5.5, 9.16)):
            x0, x1 = lado * L, lado * (L - prof)
            for a, b in (((x0, -mitad), (x1, -mitad)), ((x1, -mitad), (x1, mitad)), ((x1, mitad), (x0, mitad))):
                ln.tira(a, b, w)
    pasos = 48
    for i in range(pasos):                     # círculo central de 9,15 m
        t0, t1 = 2 * math.pi * i / pasos, 2 * math.pi * (i + 1) / pasos
        ln.tira((9.15 * math.cos(t0), 9.15 * math.sin(t0)), (9.15 * math.cos(t1), 9.15 * math.sin(t1)), w)
    objeto_desde_malla("LineasCampo", ln.v, ln.f, mat_linea, coleccion, plano=True)
    # porterías: dos postes y un larguero de 7,32 x 2,44 m
    mat_poste = material("Poste", (0.95, 0.95, 0.95), 0.35, 0.2)
    po = Constructor()
    for lado in (-1, 1):
        x = lado * L
        for z in (-3.66, 3.66):
            po.v += [(x - 0.06, -(z - 0.06), 0), (x + 0.06, -(z - 0.06), 0), (x + 0.06, -(z + 0.06), 0), (x - 0.06, -(z + 0.06), 0),
                     (x - 0.06, -(z - 0.06), 2.44), (x + 0.06, -(z - 0.06), 2.44), (x + 0.06, -(z + 0.06), 2.44), (x - 0.06, -(z + 0.06), 2.44)]
            b = len(po.v) - 8
            for c in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
                po.f.append(tuple(b + i for i in c))
        b = len(po.v)
        po.v += [(x - 0.06, 3.66, 2.38), (x + 0.06, 3.66, 2.38), (x + 0.06, -3.66, 2.38), (x - 0.06, -3.66, 2.38),
                 (x - 0.06, 3.66, 2.50), (x + 0.06, 3.66, 2.50), (x + 0.06, -3.66, 2.50), (x - 0.06, -3.66, 2.50)]
        for c in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
            po.f.append(tuple(b + i for i in c))
    objeto_desde_malla("Porterias", po.v, po.f, mat_poste, coleccion)


OCUPACION = {"baja_nueva": 0.82, "baja_antigua": 0.80, "media": 0.72, "alta_inferior": 0.62, "alta_superior": 0.5}
CAMISETAS = [(0.75, 0.1, 0.1), (0.9, 0.9, 0.9), (0.1, 0.25, 0.6), (0.1, 0.1, 0.12), (0.95, 0.75, 0.1),
             (0.15, 0.5, 0.25), (0.6, 0.6, 0.65), (0.85, 0.35, 0.1), (0.4, 0.15, 0.5), (0.8, 0.8, 0.55)]
PIELES = [(0.85, 0.65, 0.5), (0.7, 0.5, 0.38), (0.5, 0.33, 0.24), (0.9, 0.75, 0.62), (0.35, 0.22, 0.16)]


def posicion_vista_asiento():
    """Asiento de prueba: grada baja de preferencia, fila 6 de 10, a 8 m del centro."""
    h0, h1, prof, n_filas, fila = 0.0, NIVELES["baja_nueva"]["alt"], NIVELES["baja_nueva"]["prof"], 10, 5
    suelo = h0 + (h1 - h0) * (fila + 1) / n_filas
    lz = DIST_LATERAL + prof / n_filas * (fila + 0.5)
    return Vector(a_blender("preferencia", 8.0, lz, suelo + ALTURA_OJOS))


RADIO_LIBRE = 2.6          # no se dibuja público a menos de 2,6 m de la cámara (queda tapando la vista)
EVITAR = [posicion_vista_asiento()]


PELOS = [(0.05, 0.04, 0.03), (0.18, 0.1, 0.05), (0.45, 0.3, 0.12), (0.7, 0.6, 0.35), (0.5, 0.5, 0.5), (0.02, 0.02, 0.02)]
PANTALONES = [(0.08, 0.1, 0.2), (0.12, 0.12, 0.14), (0.25, 0.3, 0.45), (0.3, 0.25, 0.18), (0.05, 0.05, 0.05)]
DETALLE_CERCA = list(EVITAR)     # posiciones de cámara cerca de las cuales se dibuja con detalle


class Publico(Constructor):
    """Personas sentadas. Lejos: cajas simples. Cerca de la cámara: cuerpo, cabeza, pelo, brazos y piernas."""
    def persona(self, lx, lz, suelo, zona, azar):
        x, y, _ = a_blender(zona, lx, lz, suelo)
        if any(math.hypot(x - p.x, y - p.y) < RADIO_LIBRE for p in EVITAR):
            return
        asiento = suelo + 0.5
        camiseta, piel = azar.choice(CAMISETAS), azar.choice(PIELES)
        cerca = any(math.hypot(x - p.x, y - p.y) < DETALLE_RADIO for p in DETALLE_CERCA)
        if not cerca:
            self.caja((lx, lz + 0.06, asiento + 0.26), (0.36, 0.24, 0.52), zona, camiseta)
            self.caja((lx, lz + 0.06, asiento + 0.66), (0.17, 0.19, 0.22), zona, piel)
            self.caja((lx, lz - 0.14, asiento + 0.03), (0.34, 0.34, 0.1), zona, (0.12, 0.12, 0.15))
            return
        self.zona_actual = zona
        pantalon = azar.choice(PANTALONES)
        pelo = azar.choice(PELOS)
        lz0 = lz + 0.06
        # torso redondeado con hombros
        self.cilindro((lx, lz0, asiento + 0.24), (0.17, 0.11), 0.48, zona, camiseta, 8)
        self.cilindro((lx, lz0, asiento + 0.46), (0.21, 0.11), 0.12, zona, camiseta, 8)
        # cuello, cabeza y pelo
        self.cilindro((lx, lz0 - 0.01, asiento + 0.56), (0.045, 0.045), 0.1, zona, piel, 6)
        self.elipsoide((lx, lz0 - 0.01, asiento + 0.58), (0.085, 0.095, 0.115), zona, piel, 8, 5)
        self.elipsoide((lx, lz0 + 0.02, asiento + 0.61), (0.092, 0.1, 0.105), zona, pelo, 8, 4)
        # brazos: parte alta pegada al cuerpo y antebrazos hacia delante
        for lado in (-1, 1):
            self.cilindro((lx + lado * 0.235, lz0, asiento + 0.36), (0.04, 0.04), 0.26, zona, camiseta, 6)
            self.caja((lx + lado * 0.235, lz0 - 0.13, asiento + 0.25), (0.07, 0.26, 0.07), zona, piel)
        # piernas: muslos hacia delante y espinillas hacia abajo
        for lado in (-1, 1):
            self.caja((lx + lado * 0.095, lz0 - 0.2, asiento + 0.07), (0.15, 0.42, 0.14), zona, pantalon)
            self.caja((lx + lado * 0.095, lz0 - 0.41, asiento - 0.16), (0.13, 0.13, 0.36), zona, pantalon)


def construir_publico(publico_por_zona, coleccion):
    mat = bpy.data.materials.new("Publico")
    mat.use_nodes = True
    nodos, enlaces = mat.node_tree.nodes, mat.node_tree.links
    color = nodos.new("ShaderNodeVertexColor")
    color.layer_name = "Col"
    p = nodos["Principled BSDF"]
    p.inputs["Roughness"].default_value = 0.8
    enlaces.new(color.outputs["Color"], p.inputs["Base Color"])
    for zona, pub in publico_por_zona.items():
        if not pub.f:
            continue
        obj = objeto_desde_malla(f"Publico_{zona}", pub.v, pub.f, mat, coleccion)
        atributo = obj.data.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="CORNER")
        plano = []
        for cara, c in zip(obj.data.polygons, pub.c):
            plano.extend((*c, 1.0) * cara.loop_total)
        atributo.data.foreach_set("color", plano)


def construir_entorno(coleccion):
    """Cubierta, vallas del campo, focos y suelo alrededor del estadio."""
    mat_techo = material("Techo", (0.72, 0.74, 0.78), 0.35, 0.7)
    techo = Constructor()
    estructura = Constructor()
    foco_mesh = Constructor()
    mat_foco = bpy.data.materials.new("Foco")
    mat_foco.use_nodes = True
    emision = mat_foco.node_tree.nodes["Principled BSDF"]
    emision.inputs["Base Color"].default_value = (1, 1, 1, 1)
    emision.inputs["Emission Color"].default_value = (1.0, 0.95, 0.85, 1)
    emision.inputs["Emission Strength"].default_value = 600.0
    for zona, col in COLOCACION.items():
        info = ZONA_INFO.get(zona)
        if not info:
            continue
        largo = col["largo"]
        dentro, fuera = info["fin"] - 24.0, info["fin"] + 9.0
        h = info["alto"] + 7.0
        techo.prisma([(dentro, h), (fuera, h + 3.0), (fuera, h + 4.4), (dentro, h + 1.4)],
                     -largo / 2 - 4.0, largo / 2 + 4.0, zona)
        # estructura: costillas bajo el techo y columnas traseras cada 10 m
        paso = largo / round(largo / 10.0)
        lx = -largo / 2
        while lx <= largo / 2 + 0.01:
            estructura.prisma([(dentro + 1.0, h + 0.1), (fuera - 0.5, h + 3.0), (fuera - 0.5, h - 2.8)],
                              lx - 0.2, lx + 0.2, zona)
            estructura.prisma([(info["fin"] + 3.0, -0.3), (info["fin"] + 3.9, -0.3), (info["fin"] + 3.9, h + 2.4),
                               (info["fin"] + 3.0, h + 2.1)], lx - 0.45, lx + 0.45, zona)
            lx += paso
        # focos: una fila de paneles bajo el borde interior de la cubierta
        n = 7
        for i in range(n):
            lx = -largo / 2 + largo * (i + 0.5) / n
            foco_mesh.caja((lx, dentro + 0.6, h + 0.4), (2.4, 0.5, 0.9), zona)
            x, y, z = a_blender(zona, lx, dentro + 1.0, h + 0.1)
            luz = bpy.data.lights.new(f"Foco_{zona}_{i}", "AREA")
            luz.energy = 5000.0
            luz.size = 3.0
            luz.spread = math.radians(100)
            o = bpy.data.objects.new(f"Foco_{zona}_{i}", luz)
            bpy.context.scene.collection.objects.link(o)
            o.location = (x, y, z)
            direccion = Vector((0, 0, -2.0)) - Vector((x, y, z))
            o.rotation_euler = direccion.to_track_quat("-Z", "Y").to_euler()
    objeto_desde_malla("Techo", techo.v, techo.f, mat_techo, coleccion)
    objeto_desde_malla("EstructuraTecho", estructura.v, estructura.f, material("Estructura", (0.2, 0.21, 0.24), 0.5, 0.8), coleccion)
    objeto_desde_malla("PanelesFocos", foco_mesh.v, foco_mesh.f, mat_foco, coleccion)
    # vallas bajas alrededor del campo (sin marcas ni anuncios)
    mat_valla = material("Vallas", (0.06, 0.09, 0.22), 0.4)
    vallas = Constructor()
    hx, hz = CAMPO_LARGO / 2 + 4.0, CAMPO_ANCHO / 2 + 4.0
    for (x0, z0), (x1, z1) in (((-hx, -hz), (hx, -hz)), ((hx, -hz), (hx, hz)), ((hx, hz), (-hx, hz)), ((-hx, hz), (-hx, -hz))):
        d = math.hypot(x1 - x0, z1 - z0)
        ux, uz = (x1 - x0) / d, (z1 - z0) / d
        nx, nz = -uz * 0.12, ux * 0.12
        b = len(vallas.v)
        for (px, pz) in ((x0 + nx, z0 + nz), (x1 + nx, z1 + nz), (x1 - nx, z1 - nz), (x0 - nx, z0 - nz)):
            vallas.v += [(px, -pz, 0.0), (px, -pz, 0.95)]
        for a, c in ((0, 2), (2, 4), (4, 6), (6, 0)):
            vallas.f.append((b + a, b + c, b + c + 1, b + a + 1))
        vallas.f.append((b + 1, b + 3, b + 5, b + 7))
    objeto_desde_malla("Vallas", vallas.v, vallas.f, mat_valla, coleccion)
    # suelo de hormigón alrededor del estadio, para que el horizonte no quede vacío
    suelo = Constructor()
    r = 600.0
    suelo.v = [(-r, -r, -0.3), (r, -r, -0.3), (r, r, -0.3), (-r, r, -0.3)]
    suelo.f = [(0, 1, 2, 3)]
    objeto_desde_malla("Suelo", suelo.v, suelo.f, material("SueloExterior", (0.12, 0.12, 0.13), 0.95), coleccion, plano=True)



ZONA_INFO = {}      # por zona: dónde acaba la grada y qué altura alcanza (para techo y focos)


def construir_gradas(estructura, coleccion):
    mat_hormigon = material("Hormigon", (0.55, 0.55, 0.53), 0.9)
    total = 0
    azar = random.Random(7)
    publico_por_zona = {}
    for zona, col in COLOCACION.items():
        niveles = estructura.get(zona, {})
        largo, offset = col["largo"], col["dist"]   # offset crece con cada nivel
        hormigon = Constructor()
        publico = Publico()
        asientos = {}                           # nivel -> Constructor
        h_previa = 0.0
        for nivel in ORDEN_NIVELES:
            sectores = niveles.get(nivel)
            if not sectores:
                continue
            d = NIVELES[nivel]
            h0, h1, prof = h_previa, d["alt"], d["prof"]
            h_previa = h1
            n_filas = max(len(s["columnas_por_fila"]) for s in sectores)
            dz = prof / n_filas
            peldanos = [h0 + (h1 - h0) * (r + 1) / n_filas for r in range(n_filas)]
            # hormigón: una sola pieza escalonada para todo el nivel
            perfil = [(offset, 0.0), (offset + prof, 0.0), (offset + prof, peldanos[-1])]
            for r in range(n_filas - 1, -1, -1):
                z0 = offset + dz * r
                perfil.append((z0, peldanos[r]))
                if r > 0:
                    perfil.append((z0, peldanos[r - 1]))
            perfil.append((offset, peldanos[0]))
            hormigon.prisma(perfil, -largo / 2, largo / 2, zona)
            # asientos
            mat_nivel = asientos.setdefault(nivel, Constructor())
            ancho_sector_total = largo / len(sectores)
            for i, sec in enumerate(sectores):
                cx = -largo / 2 + ancho_sector_total * (i + 0.5)
                ancho_util = ancho_sector_total - HUECO_PASILLO
                for r, cols in enumerate(sec["columnas_por_fila"]):
                    dx = ancho_util / cols
                    sw = min(dx * 0.82, 0.5)
                    lz = offset + dz * (r + 0.5)
                    base_h = peldanos[r]
                    for c in range(cols):
                        lx = cx - ancho_util / 2 + dx * (c + 0.5)
                        mat_nivel.caja((lx, lz - 0.05, base_h + 0.44), (sw, min(0.42, dz * 0.55), 0.07), zona)
                        mat_nivel.caja((lx, lz + min(0.2, dz * 0.28), base_h + 0.68), (sw, 0.06, 0.42), zona)
                        total += 1
                        if azar.random() < OCUPACION[nivel]:
                            publico.persona(lx, lz, base_h, zona, azar)
            offset += prof                      # el siguiente nivel empieza donde acaba este
        objeto_desde_malla(f"Hormigon_{zona}", hormigon.v, hormigon.f, mat_hormigon, coleccion)
        ZONA_INFO[zona] = {"fin": offset, "alto": h_previa}
        publico_por_zona[zona] = publico
        for nivel, cons in asientos.items():
            tono = NIVELES[nivel]["tono"]
            color = tuple(c * tono for c in COLOR_ZONA[zona])
            mat = material(f"Asiento_{zona}_{nivel}", color, 0.45)
            objeto_desde_malla(f"Asientos_{zona}_{nivel}", cons.v, cons.f, mat, coleccion)
    construir_publico(publico_por_zona, coleccion)
    return total


def resplandor_focos(esc):
    """Halo alrededor de los focos (nodo Glare del compositor). Si esta versión no lo admite, se omite."""
    try:
        grupo = bpy.data.node_groups.new("Resplandor", "CompositorNodeTree")
        grupo.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        render = grupo.nodes.new("CompositorNodeRLayers")
        glare = grupo.nodes.new("CompositorNodeGlare")
        salida = grupo.nodes.new("NodeGroupOutput")
        glare.inputs["Type"].default_value = "Fog Glow"
        glare.inputs["Threshold"].default_value = 12.0
        glare.inputs["Strength"].default_value = 0.35
        glare.inputs["Size"].default_value = 0.4
        grupo.links.new(render.outputs["Image"], glare.inputs["Image"])
        grupo.links.new(glare.outputs["Image"], salida.inputs[0])
        esc.compositing_node_group = grupo
        esc.render.use_compositing = True
    except Exception as e:                      # el resplandor es un extra: nunca debe romper el estadio
        print("Sin resplandor:", e)


def construir_luz_y_cielo():
    mundo = bpy.data.worlds.get("World") or bpy.data.worlds.new("World")
    bpy.context.scene.world = mundo
    mundo.use_nodes = True
    n, l = mundo.node_tree.nodes, mundo.node_tree.links
    cielo = n.new("ShaderNodeTexSky")
    cielo.sun_elevation = math.radians(-1.5)
    cielo.sun_rotation = math.radians(200)
    cielo.sun_disc = False
    fondo = n["Background"]
    l.new(cielo.outputs["Color"], fondo.inputs["Color"])
    fondo.inputs["Strength"].default_value = 0.35
    sol = bpy.data.lights.new("Sol", "SUN")
    sol.energy = 0.0
    sol.angle = math.radians(1.0)
    obj = bpy.data.objects.new("Sol", sol)
    bpy.context.scene.collection.objects.link(obj)
    obj.rotation_euler = (math.radians(72), 0, math.radians(200))
    esc = bpy.context.scene
    esc.view_settings.view_transform = "AgX"
    esc.view_settings.exposure = 0.0
    try:                                        # más contraste, para que la noche no se vea lavada
        esc.view_settings.look = "AgX - Medium High Contrast"
    except TypeError:
        try:
            esc.view_settings.look = "Medium High Contrast"
        except TypeError:
            pass
    resplandor_focos(esc)


def colocar_camaras():
    """Dos cámaras de prueba: una general y una desde un asiento de la grada baja de preferencia."""
    cam = bpy.data.cameras.new("VistaGeneral")
    cam.lens = 24
    obj = bpy.data.objects.new("VistaGeneral", cam)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = (0, -150, 95)
    obj.rotation_euler = (math.radians(62), 0, 0)
    bpy.context.scene.camera = obj

    cam2 = bpy.data.cameras.new("VistaAsiento")
    cam2.lens = 18
    obj2 = bpy.data.objects.new("VistaAsiento", cam2)
    bpy.context.scene.collection.objects.link(obj2)
    pos = posicion_vista_asiento()
    obj2.location = pos
    direccion = Vector((0, 0, 0)) - pos                       # mira al centro del campo
    obj2.rotation_euler = direccion.to_track_quat("-Z", "Y").to_euler()
    return obj, obj2


def main():
    with open(RUTA_JSON, encoding="utf-8") as f:
        estructura = json.load(f)
    limpiar_escena()
    escena = bpy.context.scene
    coleccion = bpy.data.collections.new("Estadio")
    escena.collection.children.link(coleccion)
    construir_campo(coleccion)
    n = construir_gradas(estructura, coleccion)
    construir_entorno(coleccion)
    construir_luz_y_cielo()
    colocar_camaras()
    print(f"Estadio construido: {n} asientos")


if "__PALCO_NO_MAIN__" not in globals():     # panoramas.py lo carga sin construir nada todavía
    main()
