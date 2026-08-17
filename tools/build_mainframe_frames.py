#!/usr/bin/env python3
"""Los fotogramas del hero 05 (Mainframe), desde el MP4 del plató.

Lee `assets/src/5-mainframe/mainframe.mp4` (97 fotogramas, 3828x2164) y escribe
`public/media/5-mainframe/frames/NN.webp` más la miniatura del índice,
`public/media/5-mainframe/card.webp`.

Tres decisiones, que son las que hacen que esto pese 1,5 MB en vez de 4,4:

- **Se recorta a la caja del personaje**, la unión de su sitio en los 97
  fotogramas. La pared del plató no viaja en las imágenes: la rehace un
  degradado radial en `src/pages/mainframe.astro` con estos mismos grises. Los
  bordes del recorte los plumea una `mask-image` en el CSS.
- **Uno de cada dos**: 49 pasos bastan para el arrastre del ratón y es la mitad
  de peso y de memoria de decodificación.
- webp de 1300 px. Se probó AVIF (más grande aquí: el grano del plató le sienta
  mal) y un MP4 local todo-intra, que seguía costando un seek por fotograma.

Requiere `ffmpeg` en el PATH y Pillow.

    python tools/build_mainframe_frames.py [ruta/al/original.mp4]
"""

import os
import subprocess
import sys
import tempfile

from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    ROOT, "assets", "src", "5-mainframe", "mainframe.mp4"
)
OUT = os.path.join(ROOT, "public", "media", "5-mainframe")
FRAMES_DIR = os.path.join(OUT, "frames")

# la caja del personaje en el original, con 130 px de margen; hasta el borde de
# abajo, porque ahí el cuerpo sale de cuadro
CROP = (1618, 366, 1618 + 2010, 2164)
WIDTH = 1300
QUALITY = 74
STEP = 2      # uno de cada dos fotogramas
STILL = 25    # el de frente; el que se usa de reposo y de miniatura


def main() -> None:
    if not os.path.exists(SRC):
        sys.exit(f"no está el original: {SRC}")
    os.makedirs(FRAMES_DIR, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(
            ["ffmpeg", "-v", "error", "-i", SRC, "-fps_mode", "passthrough",
             os.path.join(tmp, "%03d.png")],
            check=True,
        )
        src_frames = sorted(os.listdir(tmp))
        n = 0
        for i, name in enumerate(src_frames):
            if i % STEP:
                continue
            n += 1
            frame = Image.open(os.path.join(tmp, name)).convert("RGB").crop(CROP)
            frame = frame.resize(
                (WIDTH, round(WIDTH * frame.height / frame.width)), Image.LANCZOS
            )
            frame.save(
                os.path.join(FRAMES_DIR, f"{n:02d}.webp"), quality=QUALITY, method=6
            )

    still = Image.open(os.path.join(FRAMES_DIR, f"{STILL:02d}.webp"))
    still.resize((800, round(800 * still.height / still.width)), Image.LANCZOS).save(
        os.path.join(OUT, "card.webp"), quality=72, method=6
    )

    total = sum(
        os.path.getsize(os.path.join(FRAMES_DIR, f)) for f in os.listdir(FRAMES_DIR)
    )
    print(f"{n} fotogramas, {total // 1024} KB  (original: {os.path.getsize(SRC) // 1024} KB)")


if __name__ == "__main__":
    main()
