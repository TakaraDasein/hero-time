#!/usr/bin/env python3
"""Separa el clip en dos capas: fondo en bucle y bichito quieto recortado.

    pip install opencv-python-headless numpy
    python tools/build_layers.py ../bichito.mp4 227

Escribe:
  public/media/1-mirada/fondo.mp4               el prado y el arroyo, en bucle, sin bicho
  public/media/1-mirada/bichito.webp            el bichito recortado (PNG/WebP con alfa)
  public/media/1-mirada/poster.jpg              primer fotograma compuesto, para el fallback
  src/data/eyes.json                   geometría de los dos globos oculares

El recorte cubre no sólo la silueta del fotograma elegido, sino todo lo que el
bicho ocupa en cualquier otro fotograma: si no, al reproducirse el fondo asomaría
por detrás el bicho original moviéndose.

Las elipses de los ojos van medidas a mano; ver README.
"""

import json
import os
import shutil
import subprocess
import sys
import tempfile

import cv2
import numpy as np

SRC = sys.argv[1] if len(sys.argv) > 1 else "../bichito.mp4"
FRAME = int(sys.argv[2]) if len(sys.argv) > 2 else 227

# [cx, cy, rx, ry] de cada globo ocular, en coordenadas de la imagen
EYES = [
    [357.0, 298.0, 52.0, 40.0],
    [531.0, 296.0, 45.0, 39.0],
]
ROI = (150, 40, 740, 700)   # zona donde vive el bicho, para no confundirlo con el agua

root = os.path.join(os.path.dirname(__file__), "..")
media = os.path.join(root, "public", "media", "1-mirada")
os.makedirs(media, exist_ok=True)
tmp = tempfile.mkdtemp()
frames_dir = os.path.join(tmp, "f")
os.makedirs(frames_dir)

print("extrayendo fotogramas…")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", SRC, "-fps_mode", "passthrough",
                os.path.join(frames_dir, "%03d.png")], check=True)
files = sorted(os.listdir(frames_dir))
paths = [os.path.join(frames_dir, f) for f in files]
frame = cv2.imread(paths[FRAME - 1])
H, W = frame.shape[:2]

# ---- 1. silueta del fotograma elegido ---------------------------------------
print("recortando…")
gc = np.full((H, W), cv2.GC_BGD, np.uint8)
gc[ROI[1]:ROI[3], ROI[0]:ROI[2]] = cv2.GC_PR_BGD
gc[120:640, 230:640] = cv2.GC_PR_FGD
gc[240:520, 300:560] = cv2.GC_FGD          # cuerpo y cara, seguro dentro
bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
cv2.grabCut(frame, gc, None, bgd, fgd, 6, cv2.GC_INIT_WITH_MASK)
m = np.where((gc == cv2.GC_FGD) | (gc == cv2.GC_PR_FGD), 1, 0).astype(np.uint8)
nl, lab, stats, _ = cv2.connectedComponentsWithStats(m, 8)
if nl > 1:
    m = (lab == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
ell = cv2.getStructuringElement
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, ell(cv2.MORPH_ELLIPSE, (25, 25)))

# ---- 2. unión con dónde estuvo el bicho en el resto del clip ----------------
acc = acc2 = None
for p in paths[::2]:
    g = cv2.cvtColor(cv2.imread(p), cv2.COLOR_BGR2GRAY).astype(np.float32)
    acc = g if acc is None else acc + g
    acc2 = g * g if acc2 is None else acc2 + g * g
n = len(paths[::2])
std = np.sqrt(np.maximum(acc2 / n - (acc / n) ** 2, 0))
mv = np.zeros((H, W), np.uint8)
mv[ROI[1]:ROI[3], ROI[0]:ROI[2]] = (std[ROI[1]:ROI[3], ROI[0]:ROI[2]] > 9)
mv = cv2.morphologyEx(mv, cv2.MORPH_CLOSE, ell(cv2.MORPH_ELLIPSE, (25, 25)))
# sólo las manchas de movimiento pegadas a la silueta: el arroyo y la hierba fuera
nl, lab, _, _ = cv2.connectedComponentsWithStats(mv, 8)
mv = np.isin(lab, np.unique(lab[(m > 0) & (lab > 0)])).astype(np.uint8)

mask = cv2.bitwise_or(m, mv) * 255
mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, ell(cv2.MORPH_ELLIPSE, (31, 31)))
mask = cv2.dilate(mask, ell(cv2.MORPH_ELLIPSE, (15, 15)))
alpha = cv2.GaussianBlur(mask, (0, 0), 3.5)   # el pelo es difuso: borde plumeado
cv2.imwrite(os.path.join(media, "bichito.webp"),
            np.dstack([frame, alpha]), [cv2.IMWRITE_WEBP_QUALITY, 92])
print("cobertura del recorte", round(float((alpha > 8).mean() * 100), 1), "%")

# ---- 3. fondo: el clip con la zona tapada emborronada -----------------------
# se emborrona en vez de dejarla negra para que, si alguna vez asomara un píxel,
# parezca fondo desenfocado; y de paso comprime mucho mejor que el pelo original.
inner = cv2.erode(mask, ell(cv2.MORPH_ELLIPSE, (25, 25)))
inner = (cv2.GaussianBlur(inner, (0, 0), 6).astype(np.float32) / 255)[..., None]
bg_dir = os.path.join(tmp, "bg")
os.makedirs(bg_dir)
print("preparando el fondo…")
for i, p in enumerate(paths):
    im = cv2.imread(p).astype(np.float32)
    soft = cv2.GaussianBlur(im, (0, 0), 26)
    cv2.imwrite(os.path.join(bg_dir, f"{i + 1:03d}.png"),
                np.clip(im * (1 - inner) + soft * inner, 0, 255).astype(np.uint8))

enc = os.path.join(bg_dir, "%03d.png")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "24", "-i", enc,
                "-c:v", "libx264", "-crf", "24", "-preset", "slow", "-pix_fmt", "yuv420p",
                "-movflags", "+faststart", os.path.join(media, "fondo.mp4")], check=True)
# póster: fondo + bicho, para el fallback sin JS
a = alpha[..., None].astype(np.float32) / 255
bg0 = cv2.imread(os.path.join(bg_dir, "001.png")).astype(np.float32)
cv2.imwrite(os.path.join(media, "poster.jpg"),
            np.clip(bg0 * (1 - a) + frame.astype(np.float32) * a, 0, 255).astype(np.uint8),
            [cv2.IMWRITE_JPEG_QUALITY, 86])

with open(os.path.join(root, "src", "data", "eyes.json"), "w") as fh:
    json.dump({"image": [W, H], "frame": FRAME, "eyes": EYES}, fh, indent=2)

shutil.rmtree(tmp, ignore_errors=True)
for f in ("fondo.mp4", "bichito.webp", "poster.jpg"):
    print(f, os.path.getsize(os.path.join(media, f)) // 1024, "kB")
