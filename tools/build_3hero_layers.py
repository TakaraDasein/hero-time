#!/usr/bin/env python3
"""Parte cada foto del hero 04 en tres capas con alfa, para el parallax.

    pip install pillow
    python tools/build_3hero_layers.py

Lee `assets/src/4-jardin/perso-{sin,planta}.jpeg` y escribe, para cada una:

  <nombre>-fig.webp    el personaje recortado (mitad de arriba, sin el fondo negro)
  <nombre>-near.webp   todo el terreno: la loma, la pradera y el bajo del hábito
  <nombre>-tile.webp   un pedazo de pradera limpia, para prolongar el terreno

El corte va por la cintura, no por los pies. La loma y la pradera tienen que ir
en la MISMA capa: si se reparten en dos que se mueven a distinta velocidad, el
terreno se parte y la loma queda flotando como un bloque suelto. Lo que sí se
parte es la figura, y por eso las dos capas se solapan y se funden en una banda
ancha: por ahí el desfase entre ellas no se ve.

El parche sale de la esquina de abajo a la izquierda, que en las dos fotos es
pradera y nada más. Prolongar el terreno repitiendo la banda entera no valía:
arrastraba el hábito y el bastón, y aparecían personajes de más a los lados.

El recorte no es una segmentación: el fondo de las dos fotos es negro puro, así
que el alfa sale de la luminancia (suavizada, para que el borde no quede a
diente de sierra). No se guarda ninguna capa de fondo: detrás no va foto, va un
ambiente hecho con degradados y partículas, y por eso las capas también se
desvanecen por los lados —si acabaran en un corte recto se vería la columna
rectangular de la foto.
"""

import os

from PIL import Image, ImageChops, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = os.path.join(ROOT, "assets", "src", "4-jardin")
OUT = os.path.join(ROOT, "public", "media", "4-jardin")

# la figura vive de arriba hasta aquí; el terreno empieza aquí. Se solapan a
# propósito: la banda común es la que se funde y esconde el corte
FIG_BOTTOM = 0.63
NEAR_TOP = 0.55
FEATHER = 0.10          # alto del degradado del corte, en fracción de la banda
SIDE = 0.18             # ancho del desvanecido lateral, en fracción del ancho

# pedazo de pradera sin figura, en coordenadas normalizadas de la foto: la
# esquina de abajo a la izquierda, que es hierba y flores y nada más
PATCH = (0.0, 0.68, 0.42, 1.0)
PATCH_WIDTH = 900
NEAR_FEATHER = 0.22     # el corte cae sobre el hábito: cuanto más ancha la fusión, mejor

# umbrales de luminancia del alfa: por debajo de LO es fondo, por encima de HI
# es materia. Entre medias, transición
LO, HI = 16, 52

WIDTH = 1500            # ancho de salida de las capas


def alpha_from_luma(img: Image.Image) -> Image.Image:
    """Alfa a partir del brillo, con una rampa suave entre LO y HI."""
    luma = img.convert("L").filter(ImageFilter.GaussianBlur(1.2))
    lut = [0 if v <= LO else 255 if v >= HI else int(255 * (v - LO) / (HI - LO)) for v in range(256)]
    return luma.point(lut)


def feather(mask: Image.Image, edge: str, px: int) -> Image.Image:
    """Desvanece un borde de la máscara: 'top' o 'bottom'."""
    w, h = mask.size
    ramp = Image.linear_gradient("L").resize((w, px))       # 0 arriba → 255 abajo
    if edge == "bottom":
        ramp = ramp.transpose(Image.FLIP_TOP_BOTTOM)
    band = mask.crop((0, 0, w, px)) if edge == "top" else mask.crop((0, h - px, w, h))
    faded = Image.composite(band, Image.new("L", band.size, 0), ramp)
    out = mask.copy()
    out.paste(faded, (0, 0) if edge == "top" else (0, h - px))
    return out


def feather_sides(mask: Image.Image, px: int) -> Image.Image:
    """Desvanece los dos bordes verticales, para que la capa no acabe en recto."""
    w, h = mask.size
    # 0 a la izquierda → 255 a la derecha: transparente por fuera, opaco hacia dentro
    ramp = Image.linear_gradient("L").rotate(90, expand=True).resize((px, h))
    out = mask.copy()
    left = mask.crop((0, 0, px, h))
    out.paste(Image.composite(left, Image.new("L", left.size, 0), ramp), (0, 0))
    right = mask.crop((w - px, 0, w, h))
    out.paste(
        Image.composite(right, Image.new("L", right.size, 0), ramp.transpose(Image.FLIP_LEFT_RIGHT)),
        (w - px, 0),
    )
    return out


def patch(img: Image.Image) -> Image.Image:
    """Recorta el pedazo de pradera limpia y lo desvanece por los cuatro lados."""
    x0, y0, x1, y1 = PATCH
    grass = img.crop(
        (round(img.width * x0), round(img.height * y0),
         round(img.width * x1), round(img.height * y1))
    )
    grass = scaled(grass, PATCH_WIDTH)
    mask = alpha_from_luma(grass)
    mask = feather(mask, "top", round(grass.height * 0.3))
    mask = feather(mask, "bottom", round(grass.height * 0.12))
    mask = feather_sides(mask, round(grass.width * 0.22))
    grass = grass.convert("RGBA")
    grass.putalpha(mask)
    return grass


def scaled(img: Image.Image, width: int) -> Image.Image:
    if img.width <= width:
        return img
    return img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)


def cutout(img: Image.Image, top: float, bottom: float, edge: str, fade: float = FEATHER) -> Image.Image:
    box = (0, round(img.height * top), img.width, round(img.height * bottom))
    band = img.crop(box)
    band = scaled(band, WIDTH)
    mask = alpha_from_luma(band)
    mask = feather(mask, edge, max(8, round(band.height * fade)))
    mask = feather_sides(mask, max(8, round(band.width * SIDE)))
    band = band.convert("RGBA")
    band.putalpha(mask)
    return band


def build(name: str) -> None:
    src = Image.open(os.path.join(SRC, f"{name}.jpeg")).convert("RGB")

    cutout(src, 0.0, FIG_BOTTOM, "bottom").save(
        os.path.join(OUT, f"{name}-fig.webp"), quality=86, method=5
    )
    ground = cutout(src, NEAR_TOP, 1.0, "top", NEAR_FEATHER)
    ground.save(os.path.join(OUT, f"{name}-near.webp"), quality=86, method=5)
    patch(src).save(os.path.join(OUT, f"{name}-tile.webp"), quality=86, method=5)

    for suffix in ("fig", "near", "tile"):
        path = os.path.join(OUT, f"{name}-{suffix}.webp")
        print(f"{os.path.relpath(path, ROOT):48} {os.path.getsize(path) // 1024:5} KB")


if __name__ == "__main__":
    for name in ("perso-sin", "perso-planta"):
        build(name)
