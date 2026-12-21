import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

/* ------------------------------------------------------------------ helpers */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const rand = () => Math.random();

/** keyframe track: [[p, value], ...] with eased interpolation */
const track = (keys) => (p) => {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (p <= keys[i][0]) {
      const [p0, v0] = keys[i - 1], [p1, v1] = keys[i];
      const t = (p - p0) / (p1 - p0);
      return lerp(v0, v1, t * t * (3 - 2 * t));
    }
  }
  return keys[keys.length - 1][1];
};

/* ------------------------------------------------------------------ themes: one colour world per chapter */
const THEMES = [
  { bg: '#efe6d2', ink: '#14213d', accent: '#c8302b', cape: '#14213d' },
  { bg: '#14213d', ink: '#efe6d2', accent: '#ff6a55', cape: '#c8302b' },
  { bg: '#c8302b', ink: '#f6ecd8', accent: '#14213d', cape: '#efe6d2' },
  { bg: '#0e5a4a', ink: '#f1e6d0', accent: '#f4b9a1', cape: '#14213d' },
  { bg: '#dfe8dc', ink: '#0e3b32', accent: '#c8302b', cape: '#c8302b' },
].map(t => ({ bg: new THREE.Color(t.bg), ink: new THREE.Color(t.ink), accent: new THREE.Color(t.accent), cape: new THREE.Color(t.cape) }));

const live = { bg: new THREE.Color(), ink: new THREE.Color(), accent: new THREE.Color(), cape: new THREE.Color() };
function themeAt(p) {
  for (const k of Object.keys(live)) live[k].copy(THEMES[0][k]);
  for (let i = 1; i < THEMES.length; i++) {
    const m = smooth(i * 0.2 - 0.022, i * 0.2 + 0.022, p);
    for (const k of Object.keys(live)) live[k].lerp(THEMES[i][k], m);
  }
  return live;
}

/* ------------------------------------------------------------------ renderer */
const canvas = document.getElementById('gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  document.getElementById('fail').style.display = 'grid';
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
camera.position.set(0, 0, 7);

const key = new THREE.DirectionalLight(0xfff1de, 2.4); key.position.set(3, 4, 5); scene.add(key);
const fill = new THREE.DirectionalLight(0xdbe6ff, 0.5); fill.position.set(-4, 1, 3); scene.add(fill);
const rim = new THREE.DirectionalLight(0xffffff, 3.2); rim.position.set(-3, 2.5, -4); scene.add(rim);

/* ------------------------------------------------------------------ the barber pole */
function stripeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), img = g.createImageData(256, 256);
  const cols = [[200, 48, 43], [246, 238, 220], [20, 33, 61]];
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const k = Math.floor(((x + y) % 128) / (128 / 3)), c3 = cols[k], i = (y * 256 + x) * 4;
    img.data[i] = c3[0]; img.data[i + 1] = c3[1]; img.data[i + 2] = c3[2]; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2.4);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const poleTex = stripeTexture();
const pole = new THREE.Group();
const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 3.0, 64, 1, true), new THREE.MeshStandardMaterial({ map: poleTex, roughness: 0.35 }));
const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 3.04, 64, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.4, depthWrite: false }));
const chrome = new THREE.MeshStandardMaterial({ color: 0xdfe3ea, metalness: 1, roughness: 0.18, envMapIntensity: 1.6 });
const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.28, 48), chrome); capTop.position.y = 1.64;
const capBot = capTop.clone(); capBot.position.y = -1.64;
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.34, 40, 28), chrome); ball.position.y = 1.98;
const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 0.2, 40), chrome); foot.position.y = -1.88;
pole.add(tube, glass, capTop, capBot, ball, foot);
pole.position.set(0, -6, 0);
scene.add(pole);

/* ------------------------------------------------------------------ scroll tracks (p from 0 to 1) */
const T = {
  tx:   track([[0, 17], [.17, 17], [.27, 17], [.4, 17], [.47, 17], [.58, 17], [.65, -6], [.78, -6], [.88, 17], [1, 17]]),
  ty:   track([[0, 0], [.17, 0], [.27, 0], [.4, 0], [.47, 2], [.58, 2], [.66, 78], [.78, 78], [.88, 0], [1, 0]]),
  rot:  track([[0, -8], [.17, -8], [.27, 10], [.4, 10], [.47, -22], [.58, -22], [.66, -40], [.78, -40], [.88, 6], [1, 6]]),
  sc:   track([[0, 1], [.17, 1], [.27, 1], [.4, 1], [.47, .92], [.58, .92], [.66, .8], [.78, .8], [.88, 1], [1, 1]]),
  fold: track([[0, 15], [.1, 13], [.2, 7], [.27, 0], [.4, 0], [.47, 22], [.58, 22], [.66, 22], [.78, 22], [.88, 0], [1, 0]]),
  poleY: track([[0, -5.5], [.56, -5.5], [.66, -.05], [.76, -.05], [.86, 5.5], [1, 5.5]]),
};

/* ------------------------------------------------------------------ DOM */
const words = [...document.querySelectorAll('.words span')];
const copies = [...document.querySelectorAll('.copy')];
const dots = [...document.querySelectorAll('.rail .dots i')];
const countEl = document.getElementById('count');
const bar = document.getElementById('bar');
const hint = document.getElementById('hint');
const ringEl = document.getElementById('ring');
const razorIn = document.getElementById('razorIn'), bladeEl = document.getElementById('blade'), razorWrap = document.getElementById('razorWrap');
const tilt = { x: 0, y: 0 }; let snipKick = 0;
const root = document.documentElement.style;

let W = 1, H = 1, aspect = 1, portrait = false, halfW = 3;
function resize() {
  W = window.innerWidth; H = window.innerHeight; aspect = W / H; portrait = aspect < 1;
  renderer.setSize(W, H, false);
  camera.aspect = aspect; camera.updateProjectionMatrix();
  halfW = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z * aspect;
}
window.addEventListener('resize', resize); resize();

/* pointer */
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
const ring2 = { x: -100, y: -100 };
window.addEventListener('pointerdown', () => { snipKick = 1; });
window.addEventListener('pointermove', (e) => {
  mouse.x = (e.clientX / W) * 2 - 1; mouse.y = (e.clientY / H) * 2 - 1;
  ringEl.classList.add('on'); ring2.tx = e.clientX; ring2.ty = e.clientY;
}, { passive: true });
document.addEventListener('pointerleave', () => ringEl.classList.remove('on'));

/* scroll */
const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - H);
let target = 0, pc = 0;
const readScroll = () => { target = clamp(window.scrollY / maxScroll(), 0, 1); };
window.addEventListener('scroll', readScroll, { passive: true });
document.querySelectorAll('[data-jump]').forEach(a => a.addEventListener('click', (e) => { e.preventDefault(); window.scrollTo({ top: maxScroll(), behavior: 'smooth' }); }));
const dbg = new URLSearchParams(location.search).get('p');
if (dbg !== null) { window.scrollTo(0, clamp(parseFloat(dbg), 0, 1) * maxScroll()); pc = target = clamp(parseFloat(dbg), 0, 1); }
readScroll();
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ loop */
let last = performance.now(), time = 0, first = true;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
  pc += (target - pc) * (reduce ? 1 : 1 - Math.exp(-dt * 7));
  if (first && dbg !== null) pc = target;
  const p = pc;

  // colour world
  const th = themeAt(p);
  root.setProperty('--bg', '#' + th.bg.getHexString());
  root.setProperty('--ink', '#' + th.ink.getHexString());
  root.setProperty('--accent', '#' + th.accent.getHexString());

  // giant words + copy
  words.forEach((w, i) => {
    const o = smooth(i * 0.2 - 0.022, i * 0.2 + 0.022, p) * (1 - smooth((i + 1) * 0.2 - 0.022, (i + 1) * 0.2 + 0.022, p));
    const oo = i === 0 ? 1 - smooth(0.16, 0.24, p) : o;
    const ent = p < (i + 0.5) * 0.2 ? 1 : -1;
    w.style.opacity = oo;
    w.style.transform = `translateY(${(1 - oo) * 4 * ent}vh)`;
  });
  copies.forEach((c, i) => {
    const inn = i === 0 ? 1 : smooth(i * 0.2 - 0.005, i * 0.2 + 0.06, p);
    const out = i === 4 ? 1 : 1 - smooth((i + 1) * 0.2 - 0.07, (i + 1) * 0.2 - 0.015, p);
    const o = inn * out;
    c.style.opacity = o;
    c.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
    const rise = (1 - o) * 24;
    c.style.transform = `translateY(${rise}px)`;
  });
  const ci = clamp(Math.floor((p + 0.001) / 0.2 + 0.0), 0, 4);
  countEl.textContent = String(ci + 1).padStart(2, '0');
  dots.forEach((d, i) => d.classList.toggle('on', i === ci));
  bar.style.transform = `scaleX(${p})`;
  hint.style.opacity = 1 - smooth(0.0, 0.04, p);

  // layout (landscape: right and left of centre, portrait: stacked)
  // the razor: real photo layers, placed and folded by the scroll tracks, tilted by the cursor
  const kk = 1 - Math.exp(-dt * 8);
  tilt.x = lerp(tilt.x, mouse.x, kk); tilt.y = lerp(tilt.y, mouse.y, kk);
  const rise = reduce ? 0 : Math.sin(time * 0.8) * 0.9, wob = reduce ? 0 : Math.sin(time * 0.55) * 0.7;
  snipKick = Math.max(0, snipKick - dt * 2.6);
  const kick = Math.sin(clamp(snipKick, 0, 1) * Math.PI) * 9;
  const tx = portrait ? 0 : T.tx(p), ty = T.ty(p) + (portrait ? (p > 0.62 && p < 0.8 ? 0 : -24) : 0);
  const sc = T.sc(p) * (portrait ? 0.86 : 1);
  razorIn.style.transform = `translate(-50%,-50%) translate(${tx}vw,${ty + rise}vh) rotateY(${tilt.x * 11}deg) rotateX(${-tilt.y * 8}deg) rotate(${T.rot(p) + wob}deg) scale(${sc})`;
  bladeEl.style.transform = `rotate(${T.fold(p) + kick}deg)`;
  razorIn.style.setProperty('--sx', (50 + tilt.x * 38) + '%'); razorIn.style.setProperty('--sy', (40 + tilt.y * 30) + '%');
  razorWrap.style.opacity = 1;

  // pole
  poleTex.offset.y -= dt * 0.22;
  const halfH = halfW / aspect;
  pole.position.set(portrait ? halfW * 0.76 : halfW * 0.34, T.poleY(p) + (portrait ? halfH * 0.56 : 0), 0);
  pole.scale.setScalar(portrait ? 0.24 : 0.8);
  pole.rotation.z = 0.06;
  pole.rotation.y = time * 0.3;

  renderer.render(scene, camera);

  // ring cursor
  if (ring2.tx !== undefined) {
    ring2.x = lerp(ring2.x, ring2.tx, 1 - Math.exp(-dt * 14)); ring2.y = lerp(ring2.y, ring2.ty, 1 - Math.exp(-dt * 14));
    ringEl.style.transform = `translate(${ring2.x}px,${ring2.y}px)`;
  }
  first = false;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
