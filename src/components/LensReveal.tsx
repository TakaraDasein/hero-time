import { useEffect, useRef } from 'react';

/**
 * Una imagen congelada cubre el hero; alrededor del cursor se abre un disco de
 * vidrio y dentro está el vídeo, vivo.
 *
 * Las dos capas se componen en un único fragment shader. Es la única forma de
 * que el borde del disco distorsione: con una máscara CSS la capa de abajo se
 * recorta, pero no se puede curvar el muestreo. Aquí, para cada píxel dentro del
 * radio, se trata el disco como una esfera de vidrio: se calcula el ángulo de
 * incidencia, se refracta con índice `ior` y se muestrea el vídeo en el punto
 * desplazado. El centro magnifica limpio y el borde estira, como una lupa real.
 *
 * Si la imagen estática no carga, se usa el primer fotograma del propio vídeo:
 * así el hero funciona aunque sólo haya clip.
 */
type Props = {
  /** imagen fija que cubre el hero */
  still: string;
  /** vídeo que se ve dentro de la lente */
  video: string;
  poster: string;
  alt: string;
  /** radio de la lente, en fracción de la altura del hero */
  radius?: number;
  /** magnificación en el centro */
  zoom?: number;
  /** índice de refracción del vidrio: cuánto estira el borde */
  ior?: number;
};

const STIFF = 11; // rigidez del muelle que suaviza el seguimiento
const OPEN = 6; // rigidez con la que la lente abre y cierra

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uStill;
uniform sampler2D uLive;
uniform vec2 uStillScale, uStillOff;  // encuadre 'cover' de cada capa
uniform vec2 uLiveScale, uLiveOff;
uniform vec2 uMouse;                  // centro de la lente, en uv
uniform float uAspect;                // ancho/alto del hero
uniform float uR;                     // radio, en unidades de alto
uniform float uZoom;
uniform float uIor;

vec3 sampleLive(vec2 uv) {
  return texture(uLive, uv * uLiveScale + uLiveOff).rgb;
}

void main() {
  vec3 still = texture(uStill, vUv * uStillScale + uStillOff).rgb;

  // espacio corregido por aspecto: el disco es un círculo, no una elipse
  vec2 p = (vUv - uMouse) * vec2(uAspect, 1.0);
  float d = length(p);

  if (uR <= 0.0001 || d > uR) {
    outColor = vec4(still, 1.0);
    return;
  }

  float k = clamp(d / uR, 0.0, 1.0);
  float z = sqrt(max(1.0 - k * k, 0.0));   // altura sobre la esfera

  // refracción: el rayo entra con ángulo theta y sale con phi
  float theta = asin(k);
  float phi = theta - asin(clamp(sin(theta) / uIor, -1.0, 1.0));
  float rs = k / uZoom + z * tan(phi) * 0.5; // radio de muestreo, en unidades de uR

  vec2 dir = d > 0.0 ? p / d : vec2(0.0);
  vec2 uv = uMouse + dir * (rs * uR) / vec2(uAspect, 1.0);
  vec3 live = sampleLive(uv);

  // aro de vidrio: un realce especular arriba-izquierda y sombra en el canto
  float rim = smoothstep(0.86, 1.0, k);
  vec3 n = vec3(dir * sqrt(1.0 - z * z), z);
  float spec = pow(max(dot(normalize(n), normalize(vec3(-0.45, 0.65, 0.61))), 0.0), 12.0);
  live = mix(live, live * 0.72, rim * 0.55);
  live += vec3(0.9, 0.95, 0.92) * spec * (0.10 + 0.55 * rim);

  // los últimos píxeles se funden con la imagen fija: sin escalón ni aliasing
  float edge = 1.0 - smoothstep(uR * 0.965, uR, d);
  outColor = vec4(mix(still, live, edge), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(sh) ?? 'shader');
  }
  return sh;
}

/** textura no-mipmap, con bordes pegados: nunca repite al muestrear fuera */
function makeTexture(gl: WebGL2RenderingContext) {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

/** encuadre `cover`: escala y desplazamiento en uv para una textura dada */
function cover(texW: number, texH: number, w: number, h: number, focusY = 0.5) {
  const ta = texW / texH;
  const ca = w / h;
  if (ta > ca) {
    const s = ca / ta;
    return { scale: [s, 1] as const, off: [(1 - s) / 2, 0] as const };
  }
  const s = ta / ca;
  return { scale: [1, s] as const, off: [0, (1 - s) * focusY] as const };
}

export default function LensReveal({
  still,
  video: videoSrc,
  poster,
  alt,
  radius = 0.22,
  zoom = 1.6,
  ior = 1.42,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current!;
    const canvas = canvasRef.current!;
    const video = videoRef.current!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = matchMedia('(hover: none)').matches;

    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
    if (!gl) return; // sin WebGL2 queda el póster de fondo, que ya es el hero

    // ---- programa --------------------------------------------------------
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const U = (n: string) => gl.getUniformLocation(prog, n);
    const u = {
      still: U('uStill'), live: U('uLive'),
      stillScale: U('uStillScale'), stillOff: U('uStillOff'),
      liveScale: U('uLiveScale'), liveOff: U('uLiveOff'),
      mouse: U('uMouse'), aspect: U('uAspect'), r: U('uR'),
      zoom: U('uZoom'), ior: U('uIor'),
    };
    gl.uniform1i(u.still, 0);
    gl.uniform1i(u.live, 1);
    gl.uniform1f(u.zoom, zoom);
    gl.uniform1f(u.ior, ior);

    // uv con la y hacia arriba, igual que el clip space: así el ratón y la
    // textura hablan el mismo idioma y no hay que invertir nada en el shader
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

    const stillTex = makeTexture(gl);
    const liveTex = makeTexture(gl);

    // ---- estado ----------------------------------------------------------
    const aim = { x: 0.5, y: 0.45 }; // objetivo, en uv
    const lens = { x: 0.5, y: 0.45, r: 0 };
    let targetR = 0;
    let stillSize = { w: 0, h: 0 };
    let liveSize = { w: 0, h: 0 };
    let stillReady = false;
    let stillFailed = false;
    let liveReady = false;
    let onScreen = true;
    let lastTime = -1;
    let raf = 0;
    let last = 0;
    // hasta que llega el primer gesto, la lente se pasea sola: así se ve de qué
    // va el hero sin tener que adivinarlo (y en táctil es lo único que hay)
    let drift = !reduced;
    let t0 = 0;

    // ---- carga de capas --------------------------------------------------
    const img = new Image();
    img.decoding = 'async';

    function uploadStill(src: TexImageSource, w: number, h: number) {
      gl!.activeTexture(gl!.TEXTURE0);
      gl!.bindTexture(gl!.TEXTURE_2D, stillTex);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, src);
      stillSize = { w, h };
      stillReady = true;
      layout();
      show();
    }

    /** sin imagen fija, el primer fotograma del vídeo hace de capa congelada */
    function stillFromVideo() {
      if (stillReady || !liveReady) return;
      const c = document.createElement('canvas');
      c.width = video.videoWidth;
      c.height = video.videoHeight;
      c.getContext('2d')!.drawImage(video, 0, 0);
      uploadStill(c, c.width, c.height);
    }

    img.onload = () => uploadStill(img, img.naturalWidth, img.naturalHeight);
    img.onerror = () => {
      stillFailed = true;
      stillFromVideo();
    };

    function onVideoReady() {
      if (liveReady) return;
      liveSize = { w: video.videoWidth, h: video.videoHeight };
      liveReady = true;
      gl!.activeTexture(gl!.TEXTURE1);
      gl!.bindTexture(gl!.TEXTURE_2D, liveTex);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, video);
      if (stillFailed) stillFromVideo();
      layout();
      show();
    }

    function show() {
      if (stillReady && liveReady) wrap.dataset.ready = 'true';
    }

    // ---- medidas ---------------------------------------------------------
    function layout() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const w = Math.round(wrap.clientWidth * dpr);
      const h = Math.round(wrap.clientHeight * dpr);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl!.viewport(0, 0, w, h);
      }
      gl!.uniform1f(u.aspect, w / h);
      // en vertical el encuadre sube (uv con y hacia arriba), como en el hero 01
      const focusY = h > w ? 0.72 : 0.5;
      if (stillReady) {
        const c = cover(stillSize.w, stillSize.h, w, h, focusY);
        gl!.uniform2f(u.stillScale, c.scale[0], c.scale[1]);
        gl!.uniform2f(u.stillOff, c.off[0], c.off[1]);
      }
      if (liveReady) {
        const c = cover(liveSize.w, liveSize.h, w, h, focusY);
        gl!.uniform2f(u.liveScale, c.scale[0], c.scale[1]);
        gl!.uniform2f(u.liveOff, c.off[0], c.off[1]);
      }
    }

    // ---- puntero ---------------------------------------------------------
    function aimAt(ev: PointerEvent) {
      const r = wrap.getBoundingClientRect();
      aim.x = (ev.clientX - r.left) / r.width;
      // uv de textura: y hacia abajo igual que el ratón, el shader ya lo asume así
      aim.y = 1 - (ev.clientY - r.top) / r.height;
      drift = false;
      if (targetR === 0) {
        targetR = radius;
        if (reduced) play();
      }
    }
    const onMove = (ev: PointerEvent) => aimAt(ev);
    const onEnter = (ev: PointerEvent) => {
      // la lente nace donde entra el puntero, no viaja desde el centro
      aimAt(ev);
      if (lens.r < 0.001) {
        lens.x = aim.x;
        lens.y = aim.y;
      }
    };
    const onLeave = () => {
      targetR = 0;
      if (coarse && !reduced) drift = true;
      if (reduced) play();
    };

    wrap.addEventListener('pointermove', onMove, { passive: true });
    wrap.addEventListener('pointerenter', onEnter, { passive: true });
    wrap.addEventListener('pointerdown', onMove, { passive: true });
    wrap.addEventListener('pointerleave', onLeave, { passive: true });
    wrap.addEventListener('pointercancel', onLeave, { passive: true });
    if (drift) targetR = radius;

    // ---- bucle -----------------------------------------------------------
    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - (last || now)) / 1000, 0.1);
      last = now;
      if (!t0) t0 = now;

      if (drift) {
        // una deriva lenta en lemniscata: se lee el efecto sin puntero
        const t = (now - t0) / 1000;
        aim.x = 0.5 + 0.26 * Math.sin(t * 0.45);
        aim.y = 0.48 + 0.16 * Math.sin(t * 0.9);
      }

      const kMove = 1 - Math.exp(-STIFF * dt);
      lens.x += (aim.x - lens.x) * kMove;
      lens.y += (aim.y - lens.y) * kMove;
      lens.r += (targetR - lens.r) * (1 - Math.exp(-OPEN * dt));

      if (!stillReady || !liveReady) return;

      if (liveReady && video.readyState >= 2 && video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        gl!.activeTexture(gl!.TEXTURE1);
        gl!.bindTexture(gl!.TEXTURE_2D, liveTex);
        gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, video);
      }

      gl!.activeTexture(gl!.TEXTURE0);
      gl!.bindTexture(gl!.TEXTURE_2D, stillTex);
      gl!.activeTexture(gl!.TEXTURE1);
      gl!.bindTexture(gl!.TEXTURE_2D, liveTex);

      gl!.uniform2f(u.mouse, lens.x, lens.y);
      gl!.uniform1f(u.r, lens.r);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    }

    // ---- reproducción ----------------------------------------------------
    /**
     * Con `prefers-reduced-motion` el clip no corre solo: sólo se mueve mientras
     * la lente está abierta, que es respuesta directa al gesto del usuario.
     */
    function play() {
      const wanted = onScreen && !document.hidden && (!reduced || targetR > 0);
      if (wanted) video.play().catch(() => {});
      else video.pause();
    }

    video.addEventListener('loadeddata', onVideoReady);
    if (video.readyState >= 2) onVideoReady();
    img.src = still;
    video.src = videoSrc;

    const io = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting;
        play();
        if (onScreen && !raf) raf = requestAnimationFrame(frame);
        if (!onScreen && raf) {
          cancelAnimationFrame(raf);
          raf = 0;
          last = 0;
        }
      },
      { threshold: 0.01 },
    );
    io.observe(wrap);

    const onVis = () => play();
    document.addEventListener('visibilitychange', onVis);
    const ro = new ResizeObserver(layout);
    ro.observe(wrap);

    layout();
    play();
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      wrap.removeEventListener('pointermove', onMove);
      wrap.removeEventListener('pointerenter', onEnter);
      wrap.removeEventListener('pointerdown', onMove);
      wrap.removeEventListener('pointerleave', onLeave);
      wrap.removeEventListener('pointercancel', onLeave);
      video.removeEventListener('loadeddata', onVideoReady);
      img.onload = img.onerror = null;
      video.removeAttribute('src');
      video.load();
      gl.deleteProgram(prog);
      gl.deleteTexture(stillTex);
      gl.deleteTexture(liveTex);
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
    };
  }, [still, videoSrc, radius, zoom, ior]);

  return (
    <div className="lens" ref={wrapRef} role="img" aria-label={alt}>
      <canvas className="lens__canvas" ref={canvasRef} aria-hidden="true"></canvas>
      <video
        className="lens__source"
        ref={videoRef}
        poster={poster}
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
        tabIndex={-1}
      />
    </div>
  );
}
