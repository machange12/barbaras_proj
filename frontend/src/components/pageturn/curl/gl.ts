/* ---------------------------------------------------------------------------
   WebGL page-curl renderer — ebook-reader style peel.

   One full-viewport canvas, two draw calls:

   * the incoming room as an exact screen rect, with the soft shadow the
     airborne sheet casts across it;
   * the outgoing sheet as a dense grid whose vertex shader performs a
     genuine peel: a fold front travels across the page (right→left for a
     forward turn), the paper ahead of the front stays flat, the paper
     within one band wraps around a cylinder (so the free edge lifts, the
     fold reads as a curved crease, and the reverse side turns toward the
     viewer), and paper past the band lies flipped on the far side showing
     its back. The fold front bows so the centre of the page leads — the
     crease is an arc, not a straight hinge.

   Plain WebGL 1; context created once per turn and released with
   `loseContext` when the turn ends.
   --------------------------------------------------------------------------- */

const QUAD_VS = `
attribute vec2 aPos;
varying vec2 vUv;
varying float vWx;
uniform float uHalfW;
void main() {
  vUv = vec2((aPos.x + 1.0) * 0.5, (aPos.y + 1.0) * 0.5);
  vWx = aPos.x * uHalfW;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

/* Paper space: aPaper = (s, t), s∈[0,1] across the sheet, t∈[0,1] down.
   u = s for a forward turn (free edge at s=1), u = 1-s backward (free edge
   at s=0) so both directions share one peel model in u-space. World x is
   mirrored back for dir < 0. */
const SHEET_VS = `
attribute vec2 aPaper;
uniform mat4 uMvp;
uniform float uPeel;
uniform float uBulge;
uniform float uR;
uniform float uDir;
uniform vec2 uPage;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vLanded;

const float PI = 3.14159265;

void main() {
  float s = aPaper.x;
  float t = aPaper.y;
  float u = uDir > 0.0 ? s : 1.0 - s;

  /* Fold front bows: centre of the page peels slightly earlier than the
     head/tail edges. Zero when the peel has not started (uPeel≈1). */
  float shape = 1.0 - (2.0 * t - 1.0) * (2.0 * t - 1.0);
  float startGate = clamp(1.0 - uPeel, 0.0, 1.0);
  float peel = uPeel - uBulge * shape * startGate;

  float maxArc = PI * uR;
  float arc = u - peel;
  vec3 p;
  vec3 n;

  if (u <= peel) {
    /* Still lying flat, front face up — has not reached the fold. */
    p = vec3(u, t, 0.0);
    n = vec3(0.0, 0.0, 1.0);
  } else if (arc <= maxArc) {
    /* On the cylinder: the paper continues rightward off the fold (the
       tangent matches the flat sheet — no crease), rises over the arch,
       and rolls past vertical so the reverse side faces the viewer near
       the end of the band. */
    float phi = arc / uR;
    float peelT = peel;
    /* d/dt [1 - (2t-1)^2] = -4*(2t-1). */
    float dPeel = -uBulge * (-4.0 * (2.0 * t - 1.0)) * startGate;

    p = vec3(peelT + uR * sin(phi), t, uR * (1.0 - cos(phi)));

    /* Analytic normal from ∂p/∂u × ∂p/∂t so the front face (outgoing
       artwork) stays camera-facing until the wrap turns past vertical. */
    vec3 du = vec3(cos(phi), 0.0, sin(phi));
    vec3 dt = vec3(dPeel * (1.0 - cos(phi)), 1.0, -dPeel * sin(phi));
    n = normalize(cross(du, dt));
  } else {
    /* Past a half-turn: lying flipped, reverse side up, sliding left. */
    float extra = arc - maxArc;
    float peelT = peel;
    p = vec3(peelT - extra, t, 2.0 * uR);
    n = vec3(0.0, 0.0, -1.0);
  }

  float x = (p.x - 0.5) * uPage.x;
  float z = p.z * uPage.x;
  float y = (p.y - 0.5) * uPage.y;
  if (uDir < 0.0) {
    x = -x;
    n.x = -n.x;
  }

  vec3 world = vec3(x, y, z);
  vWorld = world;
  vNormal = n;
  /* Lands onto the flipped half-turn near arc = maxArc; used to fade the
     cast shadow out instead of a hard per-vertex branch. */
  vLanded = smoothstep(maxArc - 0.04, maxArc, arc);
  vUv = vec2(s, t);
  gl_Position = uMvp * vec4(world, 1.0);
}
`;

const SHADE_FS = `
precision highp float;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vLanded;
uniform sampler2D uTex;
uniform vec3 uLight;
uniform float uEx;
uniform float uDir;
uniform float uW;

float shadowAt(float wx) {
  float ahead = (wx - uEx) * uDir;
  /* Ease the cast-shadow onset across the contact line — a hard
     ahead>0 gate steps shadowAt by 0.13 and draws a vertical seam
     down the page at uEx. */
  float soft = 0.55 * smoothstep(0.0, 0.05 * uW, ahead)
    * exp(-max(ahead, 0.0) / (0.28 * uW));
  float near = abs(wx - uEx);
  return max(soft, 0.42 * exp(-near / (0.10 * uW)));
}

void main() {
  vec4 tex = texture2D(uTex, vUv);
  vec3 n = normalize(vNormal);
  bool front = n.z > 0.0;
  vec3 lit = front ? n : -n;
  float lam = max(dot(lit, uLight), 0.0);
  vec3 col;

  /* Distance from the fold contact line, normalised to page width — drives
     the crease highlight and the trough AO that sell the bend's depth. */
  float foldDist = abs(vWorld.x - uEx) / max(uW, 1e-4);
  float height = vWorld.z / max(uW, 1e-4);

  if (front) {
    col = tex.rgb * (0.78 + 0.38 * lam);
    /* 1 while the sheet lies on the page (z ≈ 0), easing to 0 as it lifts
       over the fold — keeps the cast shadow and trough AO continuous
       across the flat/band seam instead of per-vertex branches. */
    float grounded = 1.0 - smoothstep(0.0, 0.08 * uW, vWorld.z);
    col *= mix(0.92 + 0.08 * lam, 1.0, grounded);
    col *= 1.0 - shadowAt(vWorld.x) * grounded;
    /* Trough AO: paper darkens slightly where it rolls into the crease. */
    float trough = exp(-foldDist * foldDist / 0.004) * (1.0 - grounded);
    col *= 1.0 - 0.18 * trough;
    /* Moving crease highlight — a thin specular line that rides the fold
       as it travels, brightest on the lit side of the bend. */
    float crease = exp(-foldDist * foldDist / 0.00045);
    float facing = clamp(dot(normalize(vec3(-uDir, 0.0, 0.6)), uLight) + 0.35, 0.0, 1.0);
    col += vec3(1.0, 0.98, 0.92) * crease * facing * 0.22 * smoothstep(0.0, 0.02, height + 0.01);
    /* Soft sheen along the airborne arc — depth cue while held mid-turn. */
    float arcSheen = smoothstep(0.01, 0.06, height) * (1.0 - smoothstep(0.06, 0.16, height));
    col += vec3(0.95, 0.93, 0.88) * arcSheen * lam * 0.10;
  } else {
    /* Reverse of the sheet: warm paper, slight show-through of the front. */
    vec3 back = vec3(0.93, 0.89, 0.80) * (0.70 + 0.36 * lam);
    float spec = pow(max(dot(reflect(-uLight, lit), vec3(0.0, 0.0, 1.0)), 0.0), 28.0);
    back += vec3(1.0, 0.98, 0.93) * spec * 0.45;
    back = mix(back, tex.rgb, 0.07);
    /* Soft AO where the sheet meets the page below. */
    back *= 0.88 + 0.12 * lam;
    /* Crease shadow on the back face too — keeps the fold readable from
       either side while the sheet rolls past vertical. */
    back *= 1.0 - 0.20 * exp(-foldDist * foldDist / 0.001);
    /* Landed region still receives the cast shadow from the fold; vLanded
       eases it in over the last stretch of the band. */
    back *= 1.0 - shadowAt(vWorld.x) * 0.55 * vLanded;
    col = back;
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

const FLOOR_FS = `
precision highp float;
varying vec2 vUv;
varying float vWx;
uniform sampler2D uTex;
uniform float uEx;
uniform float uDir;
uniform float uW;

void main() {
  vec4 tex = texture2D(uTex, vUv);
  float ahead = (vWx - uEx) * uDir;
  float soft = 0.55 * smoothstep(0.0, 0.05 * uW, ahead)
    * exp(-max(ahead, 0.0) / (0.28 * uW));
  float near = abs(vWx - uEx);
  float shadow = max(soft, 0.42 * exp(-near / (0.10 * uW)));
  gl_FragColor = vec4(tex.rgb * (1.0 - shadow * 0.88), 1.0);
}
`;

const COLUMNS = 180;
const ROWS = 180;
const FOVY = (36 * Math.PI) / 180;
const CAMERA_DIST = 1;

/** Peel band half-width in paper units (controls curl tightness). */
const BULGE = 0.14;

export type CurlRenderer = {
  render(progress: number): void;
  resize(): void;
  setOutgoing(source: TexImageSource): void;
  setIncoming(source: TexImageSource): void;
  destroy(): void;
};

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function link(
  gl: WebGLRenderingContext,
  vsSource: string,
  fsSource: string,
): WebGLProgram | null {
  const vs = compile(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) return null;
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

function makeTexture(gl: WebGLRenderingContext): WebGLTexture | null {
  const texture = gl.createTexture();
  if (!texture) return null;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return texture;
}

function upload(gl: WebGLRenderingContext, texture: WebGLTexture, source: TexImageSource): void {
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
}

/** Perspective matrix that maps the page exactly onto the viewport at z = 0. */
function perspective(fovy: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan(fovy / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

/** View matrix: camera on +z looking at the page. */
function viewMatrix(): Float32Array {
  const m = new Float32Array(16);
  m[0] = 1;
  m[5] = 1;
  m[10] = 1;
  m[14] = -CAMERA_DIST;
  m[15] = 1;
  return m;
}

function multiply(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      out[col * 4 + row] =
        a[row] * b[col * 4] +
        a[4 + row] * b[col * 4 + 1] +
        a[8 + row] * b[col * 4 + 2] +
        a[12 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

export function createCurlRenderer(
  canvas: HTMLCanvasElement,
  dir: 1 | -1,
): CurlRenderer | null {
  const gl =
    (canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      depth: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    }) as WebGLRenderingContext | null) ??
    (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
  if (!gl) return null;

  const floorProgram = link(gl, QUAD_VS, FLOOR_FS);
  const sheetProgram = link(gl, SHEET_VS, SHADE_FS);
  if (!floorProgram || !sheetProgram) {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return null;
  }

  const quadBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const positions = new Float32Array((COLUMNS + 1) * (ROWS + 1) * 2);
  let cursor = 0;
  for (let row = 0; row <= ROWS; row += 1) {
    for (let col = 0; col <= COLUMNS; col += 1) {
      positions[cursor] = col / COLUMNS;
      positions[cursor + 1] = row / ROWS;
      cursor += 2;
    }
  }
  const indices = new Uint16Array(COLUMNS * ROWS * 6);
  cursor = 0;
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLUMNS; col += 1) {
      const a = row * (COLUMNS + 1) + col;
      const b = a + 1;
      const c = a + COLUMNS + 1;
      const d = c + 1;
      indices[cursor] = a;
      indices[cursor + 1] = c;
      indices[cursor + 2] = b;
      indices[cursor + 3] = b;
      indices[cursor + 4] = c;
      indices[cursor + 5] = d;
      cursor += 6;
    }
  }
  const sheetBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, sheetBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
  const indexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

  const outgoingTex = makeTexture(gl);
  const incomingTex = makeTexture(gl);
  if (!outgoingTex || !incomingTex) {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return null;
  }

  const floorLoc = {
    aPos: gl.getAttribLocation(floorProgram, 'aPos'),
    uHalfW: gl.getUniformLocation(floorProgram, 'uHalfW'),
    uTex: gl.getUniformLocation(floorProgram, 'uTex'),
    uEx: gl.getUniformLocation(floorProgram, 'uEx'),
    uDir: gl.getUniformLocation(floorProgram, 'uDir'),
    uW: gl.getUniformLocation(floorProgram, 'uW'),
  };
  const sheetLoc = {
    aPaper: gl.getAttribLocation(sheetProgram, 'aPaper'),
    uMvp: gl.getUniformLocation(sheetProgram, 'uMvp'),
    uPeel: gl.getUniformLocation(sheetProgram, 'uPeel'),
    uBulge: gl.getUniformLocation(sheetProgram, 'uBulge'),
    uR: gl.getUniformLocation(sheetProgram, 'uR'),
    uDir: gl.getUniformLocation(sheetProgram, 'uDir'),
    uPage: gl.getUniformLocation(sheetProgram, 'uPage'),
    uTex: gl.getUniformLocation(sheetProgram, 'uTex'),
    uLight: gl.getUniformLocation(sheetProgram, 'uLight'),
    uEx: gl.getUniformLocation(sheetProgram, 'uEx'),
    uW: gl.getUniformLocation(sheetProgram, 'uW'),
  };

  let worldW = 1;
  let worldH = 1;
  /** Cylinder radius in paper-x units — sized so one half-turn spans a
      believable curl band (~0.32 of the page width → R ≈ 0.20). */
  let radius = 0.2;
  let hasOutgoing = false;
  let hasIncoming = false;
  let mvp = perspective(FOVY, 1, 0.1, 10);

  const light = new Float32Array([-0.35, 0.55, 0.76]);
  {
    const len = Math.hypot(light[0], light[1], light[2]);
    light[0] /= len;
    light[1] /= len;
    light[2] /= len;
  }

  const resize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const shell = document.querySelector<HTMLElement>('.shell');
    const cssW = Math.max(1, shell?.clientWidth || window.innerWidth);
    const cssH = Math.max(1, shell?.clientHeight || window.innerHeight);
    const w = Math.round(cssW * dpr);
    const h = Math.round(cssH * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);

    const aspect = w / h;
    worldH = 2 * Math.tan(FOVY / 2) * CAMERA_DIST;
    worldW = worldH * aspect;
    mvp = multiply(perspective(FOVY, aspect, 0.1, 10), viewMatrix());
    /* Radius in paper-x units: a half-turn (πR) should read as a soft
       curl roughly a third of the short edge, scaled to page width. */
    const shortOverW = Math.min(cssW, cssH) / cssW;
    radius = 0.20 * shortOverW + 0.08;
  };

  resize();

  const render = (progress: number): void => {
    const p = Math.min(1, Math.max(0, progress));
    /* Peel front travels from just off the free edge (1) past the spine
       (0) and a little beyond so the sheet fully departs. The fold's
       contact line sits at peel; screen-space shadow follows it. */
    const peel = 1.05 - p * 1.35;
    const bulge = BULGE;
    /* Contact line for shadows: centre of the bow at t=0.5 → peel (shape=1
       at centre, so centre is furthest along). Use centre peel for the
       floor shadow so the dark band tracks the visible crease. */
    const peelCenter = peel - bulge * clamp01(1 - peel);
    const edgeM = peelCenter;
    const edgeX = (dir > 0 ? edgeM - 0.5 : 0.5 - edgeM) * worldW;

    /* Page ivory (#f6f0e3) until the incoming floor is uploaded — an early
       peel mid-drag must read as paper, never as a black hole. */
    gl.clearColor(0.965, 0.941, 0.89, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);

    if (hasIncoming) {
      gl.useProgram(floorProgram);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
      gl.enableVertexAttribArray(floorLoc.aPos);
      gl.vertexAttribPointer(floorLoc.aPos, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1f(floorLoc.uHalfW, worldW / 2);
      gl.uniform1f(floorLoc.uEx, edgeX);
      gl.uniform1f(floorLoc.uDir, dir);
      gl.uniform1f(floorLoc.uW, worldW);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, incomingTex);
      gl.uniform1i(floorLoc.uTex, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    if (!hasOutgoing) return;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.useProgram(sheetProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, sheetBuffer);
    gl.enableVertexAttribArray(sheetLoc.aPaper);
    gl.vertexAttribPointer(sheetLoc.aPaper, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.uniformMatrix4fv(sheetLoc.uMvp, false, mvp);
    gl.uniform1f(sheetLoc.uPeel, peel);
    gl.uniform1f(sheetLoc.uBulge, bulge);
    gl.uniform1f(sheetLoc.uR, radius);
    gl.uniform1f(sheetLoc.uDir, dir);
    gl.uniform2f(sheetLoc.uPage, worldW, worldH);
    gl.uniform3fv(sheetLoc.uLight, light);
    gl.uniform1f(sheetLoc.uEx, edgeX);
    gl.uniform1f(sheetLoc.uW, worldW);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, outgoingTex);
    gl.uniform1i(sheetLoc.uTex, 0);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  };

  return {
    render,
    resize,
    setOutgoing(source) {
      upload(gl, outgoingTex, source);
      hasOutgoing = true;
    },
    setIncoming(source) {
      upload(gl, incomingTex, source);
      hasIncoming = true;
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
