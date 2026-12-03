/* ---------------------------------------------------------------------------
   WebGL page-curl renderer.

   One full-viewport canvas, two draw calls:

   * the incoming room, drawn flat as an exact screen rect, with the soft
     shadow the turning sheet casts onto it;
   * the outgoing sheet as a subdivided grid whose vertex shader bends the
     paper around a cylinder that travels across the page — flat ahead of
     the tangent line, wrapped behind it. The fragment shader lights the
     front with the room's own pixels and paints the backside as warm paper
     with a sheen, choosing the side from the surface normal.

   Everything is plain WebGL 1 so it runs anywhere; the context is created
   once per turn and released with `loseContext` when the turn ends.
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

const SHEET_VS = `
attribute vec2 aPaper;
uniform mat4 uMvp;
uniform float uT;
uniform float uR;
uniform float uDir;
uniform vec2 uPage;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vFlat;

void main() {
  float s = aPaper.x;
  float t = aPaper.y;
  float m = uDir > 0.0 ? s : 1.0 - s;
  float tangent = uDir > 0.0 ? uT : 1.0 - uT;

  vec3 p;
  vec3 n;
  float isFlat;
  if (m <= tangent) {
    p = vec3(m, t, 0.0);
    n = vec3(0.0, 0.0, 1.0);
    isFlat = 1.0;
  } else {
    float phi = (m - tangent) / uR;
    p = vec3(tangent - uR * sin(phi), t, uR * (1.0 - cos(phi)));
    n = normalize(vec3(tangent - p.x, 0.0, uR - p.z));
    isFlat = 0.0;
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
  vFlat = isFlat;
  vUv = vec2(s, t);
  gl_Position = uMvp * vec4(world, 1.0);
}
`;

const SHADE_FS = `
precision highp float;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vFlat;
uniform sampler2D uTex;
uniform vec3 uLight;
uniform float uEx;
uniform float uDir;
uniform float uW;

float shadowAt(float wx) {
  float ahead = (wx - uEx) * uDir;
  float soft = ahead > 0.0 ? 0.5 * exp(-ahead / (0.22 * uW)) : 0.0;
  float near = abs(wx - uEx);
  return max(soft, 0.38 * exp(-near / (0.07 * uW)));
}

void main() {
  vec4 tex = texture2D(uTex, vUv);
  vec3 n = normalize(vNormal);
  bool front = n.z > 0.0;
  vec3 lit = front ? n : -n;
  float lam = max(dot(lit, uLight), 0.0);
  vec3 col;
  if (front) {
    col = tex.rgb * (0.72 + 0.44 * lam);
    if (vFlat > 0.5) col *= 1.0 - shadowAt(vWorld.x);
  } else {
    vec3 back = vec3(0.94, 0.905, 0.82) * (0.66 + 0.42 * lam);
    float spec = pow(max(dot(reflect(-uLight, lit), vec3(0.0, 0.0, 1.0)), 0.0), 30.0);
    back += vec3(1.0, 0.98, 0.92) * spec * 0.5;
    back = mix(back, tex.rgb, 0.06);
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
  float soft = ahead > 0.0 ? 0.5 * exp(-ahead / (0.22 * uW)) : 0.0;
  float near = abs(vWx - uEx);
  float shadow = max(soft, 0.38 * exp(-near / (0.07 * uW)));
  gl_FragColor = vec4(tex.rgb * (1.0 - shadow * 0.85), 1.0);
}
`;

const COLUMNS = 160;
const ROWS = 2;
const FOVY = (36 * Math.PI) / 180;
const CAMERA_DIST = 1;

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

  /* Full-screen quad for the incoming room. */
  const quadBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  /* The sheet: (COLUMNS + 1) × (ROWS + 1) paper-space vertices. */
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
    uT: gl.getUniformLocation(sheetProgram, 'uT'),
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
  let radius = 0.1;
  let hasOutgoing = false;
  let hasIncoming = false;
  let mvp = perspective(FOVY, 1, 0.1, 10);

  const light = new Float32Array([-0.4, 0.65, 0.66]);
  {
    const len = Math.hypot(light[0], light[1], light[2]);
    light[0] /= len;
    light[1] /= len;
    light[2] /= len;
  }

  const resize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    /* Measure the shell, not the window: it owns the dynamic viewport. */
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
    /* The roll is sized against the short edge so it reads the same on a
       phone and on a desktop. */
    radius = (0.11 * Math.min(cssW, cssH)) / cssW;
  };

  resize();

  const render = (progress: number): void => {
    const p = Math.min(1, Math.max(0, progress));
    const tangent = 1 - p * (1.25 + radius);
    const edgeM = tangent + radius;
    const edgeX = (dir > 0 ? edgeM - 0.5 : 0.5 - edgeM) * worldW;

    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    /* Incoming room, flat, with the sheet's shadow across it — only once
       the new room has been rasterised. Before that the outgoing sheet
       alone covers the viewport so the handoff from live DOM is seamless. */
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

    /* Outgoing sheet, bent around the travelling cylinder. */
    if (!hasOutgoing) return;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.useProgram(sheetProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, sheetBuffer);
    gl.enableVertexAttribArray(sheetLoc.aPaper);
    gl.vertexAttribPointer(sheetLoc.aPaper, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.uniformMatrix4fv(sheetLoc.uMvp, false, mvp);
    gl.uniform1f(sheetLoc.uT, tangent);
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
