#!/usr/bin/env python3
"""Sintetiza el tema del hero: un bucle chiptune, lento y en modo lidio.

    pip install numpy      (y ffmpeg en el PATH)
    python tools/build_theme.py

Escribe `public/media/2-jardin/sylvarium.ogg` y `.mp3` (el mismo bucle, dos
formatos, porque no todos los navegadores comparten codec).

Las voces son las de un chip de 8/16 bits, sin muestras: dos ondas de pulso con
ciclo de trabajo distinto —una lleva la melodía y otra el arpegio—, una
triangular para el bajo y un poco de ruido filtrado haciendo de aire. Lo que lo
saca de sonar a videojuego de plataformas y lo deja en «mágico tranquilo» es el
tempo (76), el modo lidio (la cuarta aumentada), y que la melodía deja respirar:
más silencio que nota.

El bucle está cuadrado al compás para que empalme sin costura: la cola del eco
del final se suma al principio.
"""

import os
import subprocess
import wave

import numpy as np
from scipy.signal import lfilter

SR = 44100
BPM = 76
BEAT = 60.0 / BPM
BAR = 4 * BEAT

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "public", "media", "2-jardin", "sylvarium")

# fa lidio: la cuarta aumentada (si natural sobre fa) es la nota que suena a
# cuento. Los grados van en semitonos desde fa
KEY = 5  # fa


def hz(semitone: int, octave: int = 0) -> float:
    """La 440 como referencia; `semitone` va desde do."""
    return 440.0 * 2 ** ((semitone - 9 + 12 * octave) / 12)


def one_pole(x: np.ndarray, cutoff: float) -> np.ndarray:
    """Paso bajo de un polo: y[n] = y[n-1] + k·(x[n] - y[n-1])."""
    return lfilter([cutoff], [1, cutoff - 1], x)


def dc_block(x: np.ndarray) -> np.ndarray:
    """Quita el continuo que dejan los filtros de un polo y el ruido.

    Sin esto el bucle lleva un desplazamiento por debajo de lo audible que se
    come margen de volumen y hace saltar los altavoces al empalmar.
    """
    return lfilter([1, -1], [1, -0.995], x)


def env(n: int, attack: float, decay: float, sustain: float, release: float) -> np.ndarray:
    """Envolvente sencilla; los tiempos van en fracción de la nota."""
    a, d, r = (max(1, int(n * x)) for x in (attack, decay, release))
    s = max(1, n - a - d - r)
    return np.concatenate([
        np.linspace(0, 1, a),
        np.linspace(1, sustain, d),
        np.full(s, sustain),
        np.linspace(sustain, 0, r),
    ])[:n]


def pulse(freq: float, dur: float, duty: float = 0.5, vibrato: float = 0.0) -> np.ndarray:
    """Onda de pulso con vibrato opcional: la voz de melodía del chip."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = freq * (1 + vibrato * np.sin(2 * np.pi * 5.2 * t) * np.clip(t / 0.25, 0, 1))
    phase = np.cumsum(f) / SR
    return np.where((phase % 1.0) < duty, 1.0, -1.0)


def triangle(freq: float, dur: float) -> np.ndarray:
    n = int(SR * dur)
    phase = (np.arange(n) * freq / SR) % 1.0
    # escalonada a 16 pasos, como la triangular de la NES
    return np.round((2 * np.abs(2 * phase - 1) - 1) * 8) / 8


def noise(dur: float, cutoff: float = 0.08) -> np.ndarray:
    n = int(SR * dur)
    x = np.random.default_rng(7).standard_normal(n)
    # filtro de un polo: el ruido blanco crudo raspa
    y = one_pole(x, cutoff)
    return y / (np.abs(y).max() + 1e-9)


def place(track: np.ndarray, start: float, wave_: np.ndarray, gain: float) -> None:
    i = int(SR * start)
    end = min(len(track), i + len(wave_))
    track[i:end] += wave_[: end - i] * gain


def delay(track: np.ndarray, time: float, feedback: float, mix: float) -> np.ndarray:
    d = int(SR * time)
    out = track.copy()
    tail = track.copy()
    for _ in range(4):
        tail = np.concatenate([np.zeros(d), tail[:-d]]) * feedback
        out += tail * mix
    return out


# --- la pieza ---------------------------------------------------------------
# cuatro acordes, dos compases cada uno; el bucle entero son 16 compases
PROG = [
    (0, [0, 4, 7, 11]),     # Fa maj7
    (7, [7, 11, 14, 16]),   # Do add9 sobre la quinta
    (9, [9, 12, 16, 19]),   # Re m7
    (5, [5, 9, 12, 16]),    # Si b maj7 -> aquí es el IV con la cuarta lidia
]
# melodía: (compás, pulso dentro del compás, grado, duración en pulsos)
MELODY = [
    (0, 0, 16, 3), (0, 3, 19, 1), (1, 0, 21, 2), (1, 2.5, 19, 1.5),
    (2, 0, 23, 3), (2, 3, 21, 1), (3, 0, 19, 3),
    (4, 0, 21, 2), (4, 2, 23, 2), (5, 0, 26, 3), (5, 3, 23, 1),
    (6, 0, 21, 2), (6, 2, 19, 2), (7, 0, 16, 4),
    (8, 0, 19, 2), (8, 2, 23, 2), (9, 0, 21, 3), (9, 3, 19, 1),
    (10, 0, 18, 3), (10, 3, 16, 1), (11, 0, 14, 4),
    (12, 0, 16, 2), (12, 2, 19, 2), (13, 0, 21, 4),
    (14, 0, 23, 3), (14, 3, 21, 1), (15, 0, 19, 4),
]

BARS = 16
total = int(SR * BAR * BARS) + SR  # un segundo de cola para el eco

lead = np.zeros(total)
arp = np.zeros(total)
bass = np.zeros(total)
air = np.zeros(total)

for bar in range(BARS):
    root, chord = PROG[(bar // 2) % len(PROG)]
    t0 = bar * BAR

    # bajo: la fundamental, dos notas por compás, redonda y quieta
    for beat in (0, 2):
        note = triangle(hz(KEY + root, -1), BEAT * 1.9)
        place(bass, t0 + beat * BEAT, note * env(len(note), 0.01, 0.2, 0.7, 0.3), 0.30)

    # arpegio: semicorcheas subiendo y bajando por el acorde, muy atrás
    steps = chord + chord[::-1][1:-1]
    for k in range(8):
        deg = steps[k % len(steps)]
        note = pulse(hz(KEY + deg, 0), BEAT * 0.42, duty=0.25)
        place(arp, t0 + k * BEAT / 2, note * env(len(note), 0.01, 0.3, 0.25, 0.4), 0.075)

# melodía: pulso estrecho, con vibrato, dejando huecos
for bar, beat, deg, beats in MELODY:
    dur = BEAT * beats * 0.92
    note = pulse(hz(KEY + deg, 0), dur, duty=0.125, vibrato=0.004)
    place(lead, bar * BAR + beat * BEAT, note * env(len(note), 0.02, 0.25, 0.6, 0.35), 0.17)

# aire: ruido filtrado que entra y sale, para que el chip respire
breath = noise(BAR * BARS)
breath *= 0.5 + 0.5 * np.sin(2 * np.pi * np.arange(len(breath)) / SR / 9.0)
place(air, 0, breath, 0.035)

mix = delay(lead, BEAT * 0.75, 0.42, 0.5) + delay(arp, BEAT * 0.5, 0.35, 0.4) + bass + air

# la cola del eco se suma al principio: así el bucle empalma sin costura
loop_len = int(SR * BAR * BARS)
mix[:total - loop_len] += mix[loop_len:]
mix = mix[:loop_len]

# el pulso crudo pica en los agudos: se redondea y se le quita el continuo
mix = 0.9 * one_pole(mix, 0.2) + 0.1 * mix
mix = dc_block(mix)

mix /= np.abs(mix).max() / 0.85
pcm = (mix * 32767).astype("<i2")

wav = OUT + ".wav"
with wave.open(wav, "wb") as f:
    f.setnchannels(1)
    f.setsampwidth(2)
    f.setframerate(SR)
    f.writeframes(pcm.tobytes())

for args, ext in (
    (["-c:a", "libvorbis", "-q:a", "3"], ".ogg"),
    (["-c:a", "libmp3lame", "-b:a", "112k"], ".mp3"),
):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, *args, OUT + ext], check=True)
    print(f"{os.path.relpath(OUT + ext, ROOT):46} {os.path.getsize(OUT + ext) // 1024:4} KB")

os.remove(wav)
print(f"bucle de {BARS} compases a {BPM} bpm — {loop_len / SR:.1f} s")
