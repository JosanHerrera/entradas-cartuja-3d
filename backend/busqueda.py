"""Búsqueda de asientos LIBRES que cumplen los criterios del intérprete.

El intérprete (buscador.py) solo entiende la frase. Aquí se busca en la base de
datos con código normal: nunca se propone un asiento vendido o reservado.
Si no hay resultado exacto, se relajan condiciones, de la menos a la más
importante, y se explica qué se ha relajado.
"""
from collections import defaultdict, namedtuple
from itertools import combinations

from sqlalchemy import and_, exists, select

from buscador import MAX_ASIENTOS, Criterios
from db import Hold, PriceCategory, Seat, Ticket, ahora

MAX_PROPUESTAS = 3
FAMILIA_EN = {"baja": "lower", "media": "middle", "alta": "upper"}
NIVEL_ORDEN = ["baja_nueva", "baja_antigua", "media", "alta_inferior", "alta_superior"]
# Cuánto "cuesta" renunciar a cada condición (precio y juntas, lo último)
PESO_RELAJAR = {"zona": 1, "nivel": 2, "juntas": 4, "precio": 8}
NOMBRE_ZONA = {"preferencia": "Preferencia", "fondo": "Fondo",
               "gol_norte": "Gol Norte", "gol_sur": "Gol Sur", "pista": "Pista"}
IDIOMAS = ("es", "en")  # idiomas de los textos que devuelve el servidor
NOMBRE_ZONA_EN = {"preferencia": "Preferred", "fondo": "Back stand",
                  "gol_norte": "North End", "gol_sur": "South End", "pista": "Floor"}

A = namedtuple("A", "id codigo zona nivel sector fila numero pmr precio libre")


def euros(centimos: int, lang: str = "es") -> str:
    if lang == "en":
        return f"€{centimos / 100:.2f}"
    return f"{centimos / 100:.2f}".replace(".", ",") + " €"


def _cargar(s, evento_id):
    vendido = exists().where(Ticket.event_id == evento_id, Ticket.seat_id == Seat.id)
    reservado = exists().where(Hold.event_id == evento_id, Hold.seat_id == Seat.id,
                               Hold.expires_at > ahora())
    consulta = (
        select(Seat.id, Seat.codigo, Seat.zona, Seat.nivel, Seat.sector, Seat.fila,
               Seat.numero, Seat.pmr, PriceCategory.precio_centimos,
               (~(vendido | reservado)).label("libre"))
        .join(PriceCategory, and_(PriceCategory.event_id == evento_id,
                                  PriceCategory.zona == Seat.zona,
                                  PriceCategory.nivel == Seat.nivel))
        .where(Seat.nivel != "palco")  # los palcos (8 asientos) no se proponen en la búsqueda
    )
    return [A(*fila) for fila in s.execute(consulta).all()]


class _Contexto:
    """Datos de toda la sala (libres u ocupados) para saber qué es 'centrado'."""

    def __init__(self, todos):
        sectores = defaultdict(set)
        self.extremos = {}
        self.max_fila = 1
        self.precio_max = 1
        for a in todos:
            sectores[(a.zona, a.nivel)].add(a.sector)
            k = (a.sector, a.fila)
            mn, mx = self.extremos.get(k, (a.numero, a.numero))
            self.extremos[k] = (min(mn, a.numero), max(mx, a.numero))
            self.max_fila = max(self.max_fila, a.fila)
            self.precio_max = max(self.precio_max, a.precio)
        self.pos_sector = {}  # 0 = sector del centro de su lado, 1 = el de la esquina
        for lista in sectores.values():
            orden = sorted(lista)
            n = len(orden)
            for i, sector in enumerate(orden):
                self.pos_sector[sector] = 0.0 if n == 1 else abs(i - (n - 1) / 2) / ((n - 1) / 2)

    def puntuar(self, a, c):
        """Menor puntuación = mejor asiento para lo que pidió."""
        mn, mx = self.extremos[(a.sector, a.fila)]
        mitad = (mx - mn) / 2 or 1
        centro = self.pos_sector[a.sector] + 0.3 * abs(a.numero - (mn + mx) / 2) / mitad
        cerca = (NIVEL_ORDEN.index(a.nivel) if a.nivel in NIVEL_ORDEN else 0) / 4 + 0.2 * (a.fila - 1) / max(1, self.max_fila - 1)
        precio = a.precio / self.precio_max
        return ((1.0 if c.centrada else 0.05) * centro
                + (1.0 if c.cerca_campo else 0.0) * cerca
                + (1.0 if c.barato else 0.05) * precio)


def _admite(a, c, relajar):
    if c.accesible and not a.pmr:
        return False
    if "zona" not in relajar and c.zonas and a.zona not in c.zonas:
        return False
    if "nivel" not in relajar and c.niveles and a.nivel not in c.niveles:
        return False
    if ("precio" not in relajar and c.precio_max_centimos is not None
            and a.precio > c.precio_max_centimos):
        return False
    return True


def _grupos(libres, c, relajar, ctx):
    """Grupos de c.cantidad asientos que cumplen las condiciones no relajadas."""
    validos = [a for a in libres if _admite(a, c, relajar)]
    notas = {a.id: ctx.puntuar(a, c) for a in validos}
    grupos = []
    if c.cantidad == 1:
        grupos = [[a] for a in validos]
    elif c.juntas and "juntas" not in relajar:
        filas = defaultdict(list)
        for a in validos:
            filas[(a.sector, a.fila)].append(a)
        for lista in filas.values():
            lista.sort(key=lambda a: a.numero)
            for i in range(len(lista) - c.cantidad + 1):
                trozo = lista[i:i + c.cantidad]
                if trozo[-1].numero - trozo[0].numero == c.cantidad - 1:  # números seguidos
                    grupos.append(trozo)
    else:
        sectores = defaultdict(list)
        for a in validos:
            sectores[a.sector].append(a)
        for lista in sectores.values():
            if len(lista) >= c.cantidad:
                lista.sort(key=lambda a: (notas[a.id], a.fila, a.numero))
                grupos.append(lista[:c.cantidad])
    puntuados = [(sum(notas[a.id] for a in g) / len(g), g) for g in grupos]
    puntuados.sort(key=lambda x: (x[0], x[1][0].sector, x[1][0].fila, x[1][0].numero))
    return puntuados


def _planes(c):
    """Combinaciones de condiciones a relajar, de menos a más 'costosas'."""
    activos = []
    if c.zonas: activos.append("zona")
    if c.niveles: activos.append("nivel")
    if c.juntas and c.cantidad > 1: activos.append("juntas")
    if c.precio_max_centimos is not None: activos.append("precio")
    planes = []
    for n in range(len(activos) + 1):
        planes += [set(x) for x in combinations(activos, n)]
    planes.sort(key=lambda p: sum(PESO_RELAJAR[k] for k in p))
    return planes


def _propuesta(g):
    return {
        "sector": g[0].sector,
        "total_centimos": sum(a.precio for a in g),
        "asientos": [{"id": a.id, "codigo": a.codigo, "zona": a.zona, "nivel": a.nivel,
                      "sector": a.sector, "fila": a.fila, "numero": a.numero,
                      "precio_centimos": a.precio} for a in g],
    }


def _entendido(c, lang="es"):
    if lang == "en":
        partes = [f"{c.cantidad} seat{'s' if c.cantidad > 1 else ''}"
                  + (" together" if c.juntas and c.cantidad > 1 else "")]
        if c.centrada: partes.append("central")
        if c.cerca_campo: partes.append("close to the pitch")
        if c.barato: partes.append("the cheapest")
        if c.accesible: partes.append("accessible spaces")
        if c.zonas: partes.append("in " + " or ".join(NOMBRE_ZONA_EN[z] for z in c.zonas))
        if c.niveles:
            familias = list(dict.fromkeys(FAMILIA_EN[n.split("_")[0]] for n in c.niveles))
            partes.append(" or ".join(familias) + " tier")
        if c.precio_max_centimos is not None:
            partes.append(f"up to {euros(c.precio_max_centimos, lang)} each")
        return "Looking for " + ", ".join(partes)
    partes = [f"{c.cantidad} asiento{'s' if c.cantidad > 1 else ''}"
              + (" juntos" if c.juntas and c.cantidad > 1 else "")]
    if c.centrada: partes.append("centrados")
    if c.cerca_campo: partes.append("cerca del campo")
    if c.barato: partes.append("los más baratos")
    if c.accesible: partes.append("plazas accesibles")
    if c.zonas: partes.append("en " + " o ".join(NOMBRE_ZONA[z] for z in c.zonas))
    if c.niveles:
        familias = list(dict.fromkeys(n.split("_")[0] for n in c.niveles))
        partes.append("grada " + " o ".join(familias))
    if c.precio_max_centimos is not None:
        partes.append(f"hasta {euros(c.precio_max_centimos)} cada uno")
    return "Busco " + ", ".join(partes)


NOMBRE_NIVEL = {"baja_nueva": "grada baja nueva", "baja_antigua": "grada baja antigua",
                "media": "grada media", "alta_inferior": "grada alta inferior",
                "alta_superior": "grada alta superior", "pista": "pista"}
NOMBRE_NIVEL_EN = {"baja_nueva": "new lower tier", "baja_antigua": "old lower tier",
                   "media": "middle tier", "alta_inferior": "upper tier (low)",
                   "alta_superior": "upper tier (high)", "pista": "floor"}


def _explicar(c, relajar, propuestas, hay_pmr, lang="es"):
    if lang == "en":
        if not propuestas:
            if c.accesible and not hay_pmr:
                return "This demo has no accessible spaces (PMR) set up yet."
            return (f"There is no free group of {c.cantidad} seat(s) left, "
                    "even after relaxing the conditions.")
        n = len(propuestas)
        if not relajar:
            if n == 1:
                return "I found 1 free option that meets everything you asked for."
            return f"I found {n} free options that meet everything you asked for."
        asientos = [a for p in propuestas for a in p["asientos"]]
        zonas = list(dict.fromkeys(NOMBRE_ZONA_EN[a["zona"]] for a in asientos))
        niveles = list(dict.fromkeys(NOMBRE_NIVEL_EN[a["nivel"]] for a in asientos))
        frases = []
        if "zona" in relajar:
            frases.append("the zone changes (I suggest it in " + " or ".join(zonas) + ")")
        if "nivel" in relajar:
            frases.append("the tier changes (I suggest it in " + " or ".join(niveles) + ")")
        if "juntas" in relajar:
            frases.append("they are not all together")
        if "precio" in relajar:
            mas_caro = max(a["precio_centimos"] for a in propuestas[0]["asientos"])
            frases.append(f"it costs {euros(mas_caro, lang)} per ticket, "
                          f"{euros(mas_caro - c.precio_max_centimos, lang)} over your limit")
        return ("There are no free seats that meet everything you asked for. "
                "The closest option: " + "; ".join(frases) + ".")
    if not propuestas:
        if c.accesible and not hay_pmr:
            return "En esta demo todavía no hay plazas accesibles (PMR) configuradas."
        return (f"No queda ningún grupo libre de {c.cantidad} asiento(s), "
                "ni siquiera relajando las condiciones.")
    n = len(propuestas)
    if not relajar:
        if n == 1:
            return "He encontrado 1 opción libre que cumple todo lo que pediste."
        return f"He encontrado {n} opciones libres que cumplen todo lo que pediste."
    asientos = [a for p in propuestas for a in p["asientos"]]
    zonas = list(dict.fromkeys(NOMBRE_ZONA[a["zona"]] for a in asientos))
    niveles = list(dict.fromkeys(NOMBRE_NIVEL[a["nivel"]] for a in asientos))
    frases = []
    if "zona" in relajar:
        frases.append("cambia la zona (te la propongo en " + " o ".join(zonas) + ")")
    if "nivel" in relajar:
        frases.append("cambia la grada (te la propongo en " + " o ".join(niveles) + ")")
    if "juntas" in relajar:
        frases.append("no están todos juntos")
    if "precio" in relajar:
        mas_caro = max(a["precio_centimos"] for a in propuestas[0]["asientos"])
        frases.append(f"cuesta {euros(mas_caro)} por entrada, "
                      f"{euros(mas_caro - c.precio_max_centimos)} por encima de tu límite")
    return ("No hay asientos libres que cumplan todo lo que pediste. "
            "La opción más cercana: " + "; ".join(frases) + ".")


def _avisos(c, lang):
    """Los avisos nacen en español en buscador.py; en inglés se traducen aquí."""
    if lang != "en":
        return c.avisos
    return [f"The maximum is {MAX_ASIENTOS} tickets per purchase; searching for {MAX_ASIENTOS}."
            if a.startswith("El máximo es") else a for a in c.avisos]


def buscar(s, evento_id: int, c: Criterios, lang: str = "es") -> dict:
    if lang not in IDIOMAS:
        lang = "es"
    todos = _cargar(s, evento_id)
    libres = [a for a in todos if a.libre]
    ctx = _Contexto(todos)
    relajado, grupos = [], []
    for plan in _planes(c):
        grupos = _grupos(libres, c, plan, ctx)
        if grupos:
            relajado = [k for k in PESO_RELAJAR if k in plan]
            break
    propuestas, sectores_usados = [], set()
    for _, g in grupos:  # como mucho una propuesta por sector
        if g[0].sector in sectores_usados:
            continue
        sectores_usados.add(g[0].sector)
        propuestas.append(_propuesta(g))
        if len(propuestas) == MAX_PROPUESTAS:
            break
    return {
        "entendido": _entendido(c, lang),
        "criterios": c.a_dict(),
        "exacto": bool(propuestas) and not relajado,
        "relajado": relajado,
        "explicacion": _explicar(c, set(relajado), propuestas, any(a.pmr for a in todos), lang),
        "avisos": _avisos(c, lang),
        "propuestas": propuestas,
    }