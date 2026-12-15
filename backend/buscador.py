"""Intérprete de frases en lenguaje natural -> criterios de búsqueda.

Funciona con reglas (sin IA externa): gratis, rápido y predecible.
Solo entiende la frase; NO toca la base de datos.
"""
import re
import unicodedata
from dataclasses import asdict, dataclass, field

MAX_ASIENTOS = 8  # el mismo límite que la API de reservas

NUMEROS = {"un": 1, "una": 1, "uno": 1, "dos": 2, "tres": 3, "cuatro": 4,
           "cinco": 5, "seis": 6, "siete": 7, "ocho": 8,
           # inglés
           "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
           "six": 6, "seven": 7, "eight": 8}
NUM = r"\d+|" + "|".join(NUMEROS)
SUSTANTIVO = (r"(?:entradas?|asientos?|sitios?|plazas?|localidades?|personas?|"
              r"butacas?|billetes?|junt[oa]s?|seguid[oa]s?|"
              r"tickets?|seats?|spots?|places?|spaces?|people|persons?|together)")

PRECIO_CON_PALABRA = re.compile(
    r"(?:\b(?:menos de|maximo|max|hasta|por debajo de|no mas de|como mucho|"
    r"under|below|up to|at most|maximum|no more than|not more than|less than|"
    r"cheaper than|within)|<)"
    r"\s*(\d+(?:[.,]\d+)?)(?:\s*(?:euros?|eur)\b)?")
PRECIO_CON_EUROS = re.compile(r"(\d+(?:[.,]\d+)?)\s*(?:euros?|eur)\b")
CANTIDADES = [
    re.compile(rf"\b({NUM})\s+(?:(?:wheelchair|accessible|disabled|adjacent|cheap|central)\s+)?{SUSTANTIVO}\b"),
    re.compile(rf"\b(?:para|somos|vamos|seremos|for|we are|we're|party of|group of)\s+({NUM})\b"),
    re.compile(rf"\b({NUM})\s+of us\b"),
]

ZONAS = [
    ("gol_norte", r"\b(?:gol norte|norte|north(?: end| goal| stand)?|"
                  r"behind the goals?|goal end)\b"),
    ("gol_sur", r"\b(?:gol sur|sur|south(?: end| goal| stand)?|"
                r"behind the goals?|goal end)\b"),
    ("preferencia", r"\b(?:preferencia|preferred|preference|main stand|sideline)\b"),
    ("fondo", r"\b(?:fondo|back stand|back side|opposite stand)\b"),
]
NIVELES = [
    (["baja_nueva", "baja_antigua"], r"\b(?:grada baja|baja|bajas|abajo|primera grada|"
                                    r"lower (?:tier|level|stand|deck)|bottom (?:tier|level)|"
                                    r"low tier|downstairs|ground level)\b"),
    (["media"], r"\b(?:media|intermedia|grada media|(?:nivel|grada|anillo|piso) medio|"
                r"(?:middle|mid|second) (?:tier|level|stand|deck)|midlevel)\b"),
    (["alta_inferior", "alta_superior"], r"\b(?:grada alta|alta|altas|arriba|"
                                         r"upper (?:tier|level|stand|deck)|top (?:tier|level)|"
                                         r"high tier|upstairs|high up|nosebleeds?|as high as possible|highest (?:tier|level))\b"),
]
JUNTAS = (r"\b(?:junt[oa]s?|seguid[oa]s?|al lado|contiguas?|contiguos|"
          r"pegad[oa]s (?:entre si|unos a otros|unas a otras)|"
          r"together|next to each other|side by side|beside each other|"
          r"adjacent|consecutive|contiguous|in a row)\b")
CENTRADA = (r"\b(?:centrad[oa]s?|centro|en el medio|medio campo|"
            r"central|centred|centered|center|centre|in the middle(?! (?:tier|level|stand|deck))|"
            r"midfield|halfway line)\b")
CERCA = (r"\b(?:cerca (?:\w+ ){0,3}?(?:campo|cesped|terreno)|pegad[oa]s? al campo|lo mas cerca|"
         r"(?:close|closer|closest|near|next) (?:\w+ ){0,3}?(?:pitch|field|grass)|"
         r"pitchside|as close as possible)\b")
BARATO = (r"\b(?:barat[oa]s?|economic[oa]s?|asequibles?|precio bajo|"
          r"no (?:\w+ ){0,2}car[oa]s?|"
          r"cheap(?:est|er)?|inexpensive|affordable|budget|lowest price|low price|low cost|"
          r"not (?:\w+ ){0,2}(?:expensive|pricey|pricy))\b")
ACCESIBLE = (r"\b(?:silla de ruedas|pmr|accesibles?|movilidad reducida|"
             r"minusvalia|discapacidad|"
             r"wheelchairs?|accessible|disabled|disability|reduced mobility|"
             r"limited mobility|handicap(?:ped)?)\b")
EN_TOTAL = r"\b(?:en total|entre todos|total|altogether|combined|between us|for all of us|overall)\b"


@dataclass
class Criterios:
    cantidad: int = 1
    juntas: bool = False
    precio_max_centimos: int | None = None  # por entrada
    zonas: list[str] = field(default_factory=list)
    niveles: list[str] = field(default_factory=list)
    centrada: bool = False
    cerca_campo: bool = False
    barato: bool = False
    accesible: bool = False
    avisos: list[str] = field(default_factory=list)

    def a_dict(self):
        return asdict(self)


def _normalizar(texto: str) -> str:
    t = unicodedata.normalize("NFD", texto.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")  # sin tildes
    t = t.replace("\u2019", "'")
    t = re.sub(r"€\s*(\d+(?:[.,]\d+)?)", r"\1 euros", t)  # "€60" (inglés) -> "60 euros"
    t = t.replace("€", " euros ")
    return re.sub(r"\s+", " ", t).strip()


def _a_entero(palabra: str) -> int:
    return int(palabra) if palabra.isdigit() else NUMEROS[palabra]


def _a_centimos(texto: str) -> int:
    return round(float(texto.replace(",", ".")) * 100)


def interpretar(frase: str) -> Criterios:
    t = _normalizar(frase)
    c = Criterios()

    # 1) Precio (se quita del texto para no confundirlo con la cantidad)
    precio = None
    for patron in (PRECIO_CON_PALABRA, PRECIO_CON_EUROS):
        m = patron.search(t)
        if m:
            precio = _a_centimos(m.group(1))
            t_sin_precio = t[:m.start()] + " " + t[m.end():]
            break
    else:
        t_sin_precio = t

    # 2) Cantidad
    cantidad = None
    for patron in CANTIDADES:
        m = patron.search(t_sin_precio)
        if m:
            cantidad = _a_entero(m.group(1))
            break
    if cantidad is None:
        if re.search(r"\b(?:sol[oa]|alone|just me|on my own|single)\b", t_sin_precio):
            cantidad = 1
        elif re.search(r"\b(?:pareja|couple|pair)\b", t_sin_precio):
            cantidad = 2
        else:
            m = re.search(r"\b(\d+)\b", t_sin_precio)
            if m:
                cantidad = int(m.group(1))
    if cantidad is not None:
        if cantidad > MAX_ASIENTOS:
            c.avisos.append(f"El máximo es {MAX_ASIENTOS} entradas por compra; se buscan {MAX_ASIENTOS}.")
            cantidad = MAX_ASIENTOS
        c.cantidad = max(1, cantidad)

    # 3) Precio por entrada (si dijo "en total", se reparte)
    if precio is not None:
        if re.search(EN_TOTAL, t):
            precio //= c.cantidad
        c.precio_max_centimos = precio

    # 4) El resto de criterios
    c.juntas = bool(re.search(JUNTAS, t))
    c.centrada = bool(re.search(CENTRADA, t))
    c.cerca_campo = bool(re.search(CERCA, t))
    c.barato = bool(re.search(BARATO, t))
    c.accesible = bool(re.search(ACCESIBLE, t))
    c.zonas = [z for z, patron in ZONAS if re.search(patron, t)]
    for niveles, patron in NIVELES:
        if re.search(patron, t):
            c.niveles += niveles
    return c