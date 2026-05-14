// world.js — CSE 160 Assignment 3: Virtual World
// Bayo Bandele — UC Santa Cruz

// ============================================================
// SHADERS
// ============================================================
const VSHADER = `
  attribute vec4 a_Position;
  attribute vec2 a_UV;
  uniform mat4 u_ModelMatrix;
  uniform mat4 u_ViewMatrix;
  uniform mat4 u_ProjectionMatrix;
  varying vec2 v_UV;
  void main() {
    gl_Position = u_ProjectionMatrix * u_ViewMatrix * u_ModelMatrix * a_Position;
    v_UV = a_UV;
  }
`;

const FSHADER = `
  precision mediump float;
  varying vec2 v_UV;
  uniform vec4 u_FragColor;
  uniform sampler2D u_Sampler0;
  uniform sampler2D u_Sampler1;
  uniform int u_whichTexture;
  void main() {
    if      (u_whichTexture == -2) { gl_FragColor = u_FragColor; }
    else if (u_whichTexture == -1) { gl_FragColor = vec4(v_UV, 1.0, 1.0); }
    else if (u_whichTexture ==  0) { gl_FragColor = texture2D(u_Sampler0, v_UV); }
    else if (u_whichTexture ==  1) { gl_FragColor = texture2D(u_Sampler1, v_UV); }
    else                           { gl_FragColor = vec4(1.0, 0.2, 0.2, 1.0); }
  }
`;

// ============================================================
// GLOBALS
// ============================================================
let canvas, gl;
let a_Position, a_UV;
let u_FragColor, u_ModelMatrix, u_ViewMatrix, u_ProjectionMatrix;
let u_Sampler0, u_Sampler1, u_whichTexture;

let g_vertBuffer = null;
let g_uvBuffer   = null;

let camera;

const keys = {};

let g_startTime  = performance.now() / 1000.0;
let g_seconds    = 0;
let g_frameCount = 0;

// ============================================================
// DAY/NIGHT CYCLE  (60-second loop)
// ============================================================
const DAY_DURATION = 60.0;

function getDayNightState() {
  const t = (g_seconds % DAY_DURATION) / DAY_DURATION; // 0..1
  let r, g2, b;
  if (t < 0.25) {
    const f = t / 0.25;
    r = lerp(0.9, 0.3, f); g2 = lerp(0.5, 0.65, f); b = lerp(0.3, 0.95, f);
  } else if (t < 0.5) {
    const f = (t - 0.25) / 0.25;
    r = lerp(0.3, 0.85, f); g2 = lerp(0.65, 0.4, f); b = lerp(0.95, 0.25, f);
  } else if (t < 0.75) {
    const f = (t - 0.5) / 0.25;
    r = lerp(0.85, 0.03, f); g2 = lerp(0.4, 0.03, f); b = lerp(0.25, 0.08, f);
  } else {
    const f = (t - 0.75) / 0.25;
    r = lerp(0.03, 0.9, f); g2 = lerp(0.03, 0.5, f); b = lerp(0.08, 0.3, f);
  }
  const brightness = 0.15 + 0.85 * Math.max(0, Math.sin(t * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5);
  return { r, g: g2, b, brightness };
}

function lerp(a, b, t) { return a + (b - a) * t; }

// ============================================================
// COLLECTIBLES GAME
// ============================================================
const TOTAL_GEMS = 10;
let g_gems  = [];
let g_score = 0;
let g_gameWon = false;

function initGems() {
  const positions = [
    [3,3],[7,7],[15,15],[20,5],[5,20],
    [25,10],[10,25],[20,20],[28,5],[5,28]
  ];
  g_gems = positions.map((p, i) => ({
    x: p[0] + 0.5, z: p[1] + 0.5,
    collected: false,
    bobOffset: i * 0.63
  }));
}

function checkGemCollection() {
  if (g_gameWon) return;
  const ex = camera.eye.elements[0];
  const ez = camera.eye.elements[2];
  for (const gem of g_gems) {
    if (gem.collected) continue;
    const dx = ex - gem.x, dz = ez - gem.z;
    if (Math.sqrt(dx*dx + dz*dz) < 0.8) {
      gem.collected = true;
      g_score++;
      updateHUD();
      if (g_score >= TOTAL_GEMS) {
        g_gameWon = true;
        document.getElementById('win-msg').style.display = 'block';
      }
    }
  }
}

function updateHUD() {
  document.getElementById('score').textContent = `Gems: ${g_score}/${TOTAL_GEMS}`;
}

// ============================================================
// 32x32 MAP
// ============================================================
const g_map = [
  [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,2,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,3,0,4],
  [4,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,4],
  [4,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,3,3,3,3,3,3,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,3,3,3,0,3,3,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,4],
  [4,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,4],
  [4,0,0,0,2,2,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,2,2,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,4,4,4,4,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,4,0,0,4,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,4,0,0,4,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,4,4,4,4,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,4],
  [4,0,0,3,3,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,3,3,3,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,1,1,1,0,0,0,0,1,1,1,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
];

// ============================================================
// MINIMAP (Canvas 2D overlay)
// ============================================================
let minimapCanvas, minimapCtx;
const MM_SIZE = 160;
const MM_CELL = MM_SIZE / 32;

function initMinimap() {
  minimapCanvas = document.getElementById('minimap');
  minimapCanvas.width  = MM_SIZE;
  minimapCanvas.height = MM_SIZE;
  minimapCtx = minimapCanvas.getContext('2d');
}

function drawMinimap() {
  const ctx = minimapCtx;
  ctx.clearRect(0, 0, MM_SIZE, MM_SIZE);
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, 0, MM_SIZE, MM_SIZE);

  for (let z = 0; z < 32; z++) {
    for (let x = 0; x < 32; x++) {
      const h = g_map[z][x];
      if (h === 0) continue;
      const bri = 80 + h * 25;
      ctx.fillStyle = `rgb(${bri},${Math.floor(bri*0.45)},${Math.floor(bri*0.35)})`;
      ctx.fillRect(x * MM_CELL, z * MM_CELL, MM_CELL, MM_CELL);
    }
  }

  for (const gem of g_gems) {
    if (gem.collected) continue;
    ctx.fillStyle = '#ffe000';
    ctx.beginPath();
    ctx.arc(gem.x * MM_CELL, gem.z * MM_CELL, MM_CELL * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const ex = camera.eye.elements[0];
  const ez = camera.eye.elements[2];
  const ax = camera.at.elements[0];
  const az = camera.at.elements[2];
  const px = ex * MM_CELL, pz = ez * MM_CELL;
  const fx = ax - ex, fz = az - ez;
  const flen = Math.sqrt(fx*fx + fz*fz) || 1;

  ctx.strokeStyle = '#00ffaa';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(px, pz);
  ctx.lineTo(px + (fx/flen)*7, pz + (fz/flen)*7);
  ctx.stroke();

  ctx.fillStyle = '#00ffaa';
  ctx.beginPath();
  ctx.arc(px, pz, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#555';
  ctx.lineWidth = 1;
  ctx.strokeRect(0, 0, MM_SIZE, MM_SIZE);
}

// ============================================================
// INIT
// ============================================================
function main() {
  canvas = document.getElementById('webgl');
  gl = canvas.getContext('webgl', { antialias: true });
  if (!gl) { alert('WebGL not supported'); return; }

  gl.enable(gl.DEPTH_TEST);

  if (!initShaders(gl, VSHADER, FSHADER)) { alert('Shader init failed'); return; }

  connectVariablesToGLSL();
  initTextures();
  setupEventListeners();
  initMinimap();
  initGems();
  updateHUD();

  camera = new Camera();
  requestAnimationFrame(tick);
}

// ============================================================
// CONNECT VARIABLES
// ============================================================
function connectVariablesToGLSL() {
  a_Position = gl.getAttribLocation(gl.program, 'a_Position');
  a_UV       = gl.getAttribLocation(gl.program, 'a_UV');

  u_FragColor        = gl.getUniformLocation(gl.program, 'u_FragColor');
  u_ModelMatrix      = gl.getUniformLocation(gl.program, 'u_ModelMatrix');
  u_ViewMatrix       = gl.getUniformLocation(gl.program, 'u_ViewMatrix');
  u_ProjectionMatrix = gl.getUniformLocation(gl.program, 'u_ProjectionMatrix');
  u_Sampler0         = gl.getUniformLocation(gl.program, 'u_Sampler0');
  u_Sampler1         = gl.getUniformLocation(gl.program, 'u_Sampler1');
  u_whichTexture     = gl.getUniformLocation(gl.program, 'u_whichTexture');
}

// ============================================================
// TEXTURES
// ============================================================
function initTextures() {
  loadProceduralTexture(0, makeBrickTexture);
  loadProceduralTexture(1, makeGrassTexture);
}

function loadProceduralTexture(unit, generatorFn) {
  const SIZE = 128;
  const data = generatorFn(SIZE);
  const tex  = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SIZE, SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.uniform1i(unit === 0 ? u_Sampler0 : u_Sampler1, unit);
}

function makeBrickTexture(size) {
  const data = new Uint8Array(size * size * 4);
  const brickH = 16, brickW = 32;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const row = Math.floor(y / brickH);
      const offset = (row % 2) * (brickW / 2);
      const bx = (x + offset) % brickW;
      const by = y % brickH;
      const mortar = by <= 1 || bx <= 1;
      const i = (y * size + x) * 4;
      if (mortar) {
        data[i]=180; data[i+1]=170; data[i+2]=160; data[i+3]=255;
      } else {
        const n = Math.floor(Math.random() * 20) - 10;
        data[i]=180+n; data[i+1]=80+n; data[i+2]=60+n; data[i+3]=255;
      }
    }
  }
  return data;
}

function makeGrassTexture(size) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const n = Math.floor(Math.random() * 30) - 15;
      data[i]=40+n; data[i+1]=120+n; data[i+2]=40+n; data[i+3]=255;
    }
  }
  return data;
}

// ============================================================
// EVENT LISTENERS
// ============================================================
function setupEventListeners() {
  document.addEventListener('keydown', e => {
    keys[e.key.toLowerCase()] = true;
    if (e.key === 'f') addBlock();
    if (e.key === 'r') deleteBlock();
  });
  document.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  canvas.addEventListener('click', () => canvas.requestPointerLock());
  document.addEventListener('mousemove', e => {
    if (document.pointerLockElement === canvas) camera.panByPixels(e.movementX, e.movementY);
  });
}

function handleKeys() {
  if (keys['w']) camera.moveForward();
  if (keys['s']) camera.moveBackwards();
  if (keys['a']) camera.moveLeft();
  if (keys['d']) camera.moveRight();
  if (keys['q']) camera.panLeft();
  if (keys['e']) camera.panRight();
}

// ============================================================
// ADD / DELETE BLOCK
// ============================================================
function addBlock() {
  const pos = getBlockInFront();
  if (!pos) return;
  const [x, z] = pos;
  if (g_map[z][x] < 4) g_map[z][x]++;
}

function deleteBlock() {
  const pos = getBlockInFront();
  if (!pos) return;
  const [x, z] = pos;
  if (g_map[z][x] > 0) g_map[z][x]--;
}

function getBlockInFront() {
  const e = camera.eye.elements, a = camera.at.elements;
  const fx = a[0]-e[0], fz = a[2]-e[2];
  const len = Math.sqrt(fx*fx+fz*fz);
  if (len === 0) return null;
  const nx = fx/len, nz = fz/len;
  const tx = Math.floor(e[0] + nx*1.5);
  const tz = Math.floor(e[2] + nz*1.5);
  if (tz < 0 || tz >= 32 || tx < 0 || tx >= 32) return null;
  return [tx, tz];
}

// ============================================================
// RENDER LOOP
// ============================================================
function tick() {
  g_seconds    = performance.now() / 1000.0 - g_startTime;
  g_frameCount++;

  handleKeys();
  checkGemCollection();
  renderAllShapes();
  drawMinimap();

  if (g_frameCount % 30 === 0) {
    const fps = Math.round(g_frameCount / g_seconds);
    document.getElementById('fps').textContent = 'FPS: ' + fps;
    // Update time-of-day label
    const t = (g_seconds % DAY_DURATION) / DAY_DURATION;
    let label;
    if      (t < 0.12) label = '🌅 Dawn';
    else if (t < 0.38) label = '☀️ Day';
    else if (t < 0.55) label = '🌇 Dusk';
    else               label = '🌙 Night';
    document.getElementById('time-hud').textContent = label;
  }

  requestAnimationFrame(tick);
}

const g_cube = new Cube();

function renderAllShapes() {
  const start = performance.now();
  const sky = getDayNightState();

  gl.clearColor(sky.r, sky.g, sky.b, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  gl.uniformMatrix4fv(u_ViewMatrix,       false, camera.viewMatrix.elements);
  gl.uniformMatrix4fv(u_ProjectionMatrix, false, camera.projectionMatrix.elements);

  // SKY BOX
  g_cube.color      = [sky.r, sky.g, sky.b, 1.0];
  g_cube.textureNum = -2;
  g_cube.matrix.setIdentity();
  g_cube.matrix.translate(-500, -500, -500);
  g_cube.matrix.scale(1000, 1000, 1000);
  g_cube.render();

  // GROUND
  g_cube.textureNum = 1;
  g_cube.color      = [sky.brightness, sky.brightness, sky.brightness, 1.0];
  g_cube.matrix.setIdentity();
  g_cube.matrix.translate(-1, -0.01, -1);
  g_cube.matrix.scale(34, 0.02, 34);
  g_cube.render();

  // WALLS
  g_cube.textureNum = 0;
  g_cube.color      = [sky.brightness, sky.brightness, sky.brightness, 1.0];
  for (let z = 0; z < 32; z++) {
    for (let x = 0; x < 32; x++) {
      const h = g_map[z][x];
      if (h === 0) continue;
      for (let y = 0; y < h; y++) {
        g_cube.matrix.setIdentity();
        g_cube.matrix.translate(x, y, z);
        g_cube.render();
      }
    }
  }

  // GEMS — bobbing, spinning, pulsing gold cubes
  for (const gem of g_gems) {
    if (gem.collected) continue;
    const bob  = 0.3 + 0.15 * Math.sin(g_seconds * 2.5 + gem.bobOffset);
    const spin = g_seconds * 90 + gem.bobOffset * 57;
    const pulse = 0.7 + 0.3 * Math.sin(g_seconds * 4 + gem.bobOffset);
    g_cube.textureNum = -2;
    g_cube.color      = [1.0, 0.85 * pulse, 0.0, 1.0];
    g_cube.matrix.setIdentity();
    g_cube.matrix.translate(gem.x, bob, gem.z);
    g_cube.matrix.rotate(spin, 0, 1, 0);
    g_cube.matrix.translate(-0.2, -0.2, -0.2);
    g_cube.matrix.scale(0.4, 0.4, 0.4);
    g_cube.render();
  }

  document.getElementById('ms').textContent = (performance.now() - start).toFixed(1) + ' ms';
}

// ============================================================
// SHADER INIT HELPER
// ============================================================
function initShaders(gl, vshader, fshader) {
  const vs = createShader(gl, gl.VERTEX_SHADER,   vshader);
  const fs = createShader(gl, gl.FRAGMENT_SHADER, fshader);
  if (!vs || !fs) return false;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error('Link error:', gl.getProgramInfoLog(prog));
    return false;
  }
  gl.useProgram(prog);
  gl.program = prog;
  return true;
}

function createShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error('Shader compile error:', gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}
