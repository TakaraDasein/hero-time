#!/usr/bin/env python3
"""Convierte el GIF de la aparición en un WebP animado con alfa de verdad.

    pip install pillow
    python tools/build_apparition.py

Lee `assets/src/2-jardin/12w.gif` y escribe `12w.webp`.

El GIF es blanco sobre negro puro: su luminancia ya es su transparencia. En vez
de dejarlo en `mix-blend-mode: screen` —que borra el negro pero arrastra el gris
del tramado y deja un rectángulo turbio sobre la escena—, aquí el negro
desaparece del archivo: el alfa sale del brillo y el color se sustituye por un
blanco de la paleta del jardín. Así la aparición se compone como cualquier PNG,
sin modo de fusión y sin bordes.

El alfa lleva una rampa: por debajo de LO es fondo y se va del todo, así el
tramado suelto no deja suciedad flotando.
"""

import os

from PIL import Image, ImageSequence

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = os.path.join(ROOT, "assets", "src", "2-jardin", "12w.gif")
OUT = os.path.join(ROOT, "public", "media", "2-jardin", "12w.webp")

LO, HI = 26, 150          # rampa del alfa sobre el brillo del GIF
TINT = (222, 232, 214)    # blanco tirando a verde, el del polvo de la escena


def convert(frame: Image.Image) -> Image.Image:
    luma = frame.convert("L")
    alpha = luma.point(
        [0 if v <= LO else 255 if v >= HI else int(255 * (v - LO) / (HI - LO)) for v in range(256)]
    )
    out = Image.new("RGBA", frame.size, TINT + (0,))
    out.putalpha(alpha)
    return out


src = Image.open(SRC)
frames = [convert(f.convert("RGB")) for f in ImageSequence.Iterator(src)]
durations = []
for f in ImageSequence.Iterator(Image.open(SRC)):
    durations.append(f.info.get("duration", 50))

frames[0].save(
    OUT,
    save_all=True,
    append_images=frames[1:],
    duration=durations,
    loop=0,
    quality=88,
    method=5,
)

print(
    f"{os.path.relpath(OUT, ROOT)}  {len(frames)} fotogramas  "
    f"{os.path.getsize(OUT) // 1024} KB  (GIF: {os.path.getsize(SRC) // 1024} KB)"
)
