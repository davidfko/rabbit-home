// Shared 3D setup: renderer, camera, lights, helpers, animation loop and touch input.
import * as THREE from 'three';
import { report } from './state.js';
export { THREE };

export const canvas = document.getElementById('scene');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
scene.add(new THREE.HemisphereLight(0xffffff, 0xb0a090, 1.6));
export const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
scene.add(sun, sun.target);

export const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
export const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o;
};
export const pickable = (obj, id) => { obj.traverse((o) => { o.userData.pick = id; }); return obj; };

// ---------- The active place (town or a room) ----------
export const world = { root: new THREE.Group(), mode: 'room' };
scene.add(world.root);
// Free the graphics memory of a place we have left (the rabbit is kept).
function dispose(root) {
  root.traverse((o) => {
    if (o.userData.keep) return;
    if (o.geometry) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    ms.forEach((m) => { if (m.map && !m.map.userData.shared) m.map.dispose(); m.dispose(); });
  });
}
export function setRoot(group, mode, sky) {
  scene.remove(world.root);
  const old = world.root;
  old.children.filter((c) => c.userData.keep).forEach((c) => old.remove(c));
  dispose(old);
  world.root = group; world.mode = mode;
  scene.add(group);
  scene.background = new THREE.Color(sky);
}

// ---------- Camera ----------
export const cam = { target: new THREE.Vector3(0, 1, -0.5), yaw: 0, dist: 10, height: 4.2, clamp: 0.7, follow: null };
export function setCam(opts) { Object.assign(cam, opts); }
function updateCamera(snap) {
  if (cam.follow) {
    const want = cam.follow.position.clone().add(new THREE.Vector3(0, 1, 0));
    if (snap) cam.target.copy(want); else cam.target.lerp(want, 0.12);
  }
  const portrait = innerHeight > innerWidth;
  const d = cam.dist * (portrait ? 1.3 : 1), h = cam.height * (portrait ? 1.3 : 1);
  camera.position.set(cam.target.x + Math.sin(cam.yaw) * d, cam.target.y + h, cam.target.z + Math.cos(cam.yaw) * d);
  camera.lookAt(cam.target);
  sun.position.set(cam.target.x + 6, 14, cam.target.z + 8);
  sun.target.position.copy(cam.target);
}
export function snapCamera() { updateCamera(true); }
export function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = innerHeight > innerWidth ? 60 : 48;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- Tweens, hops and hearts ----------
const anims = [];
export function tween(dur, fn) { return new Promise((res) => anims.push({ t0: performance.now(), dur, fn, res })); }
export const ease = (t) => 1 - Math.pow(1 - t, 3);
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let heartTex;
const hearts = [];
export function burstHearts(pos, n = 8) {
  if (!heartTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#ff5c8a'; x.beginPath(); x.moveTo(32, 56); x.bezierCurveTo(-10, 28, 14, -2, 32, 18); x.bezierCurveTo(50, -2, 74, 28, 32, 56); x.fill();
    heartTex = new THREE.CanvasTexture(c); heartTex.userData.shared = true;
  }
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTex, transparent: true }));
    s.scale.set(0.35, 0.35, 1); s.position.copy(pos);
    s.userData.v = new THREE.Vector3((Math.random() - 0.5) * 1.5, 2 + Math.random(), (Math.random() - 0.5) * 1.5); s.userData.t = 0;
    world.root.add(s); hearts.push(s);
  }
}

// Character sign drawn on a canvas. As a sprite (always faces camera) or a flat plate.
export function signTexture(text, bg = '#fffdf7') {
  const n = [...text].length;
  const c = document.createElement('canvas'); c.width = 64 + 180 * n; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.beginPath(); x.roundRect(8, 8, c.width - 16, 240, 40); x.fill();
  x.lineWidth = 10; x.strokeStyle = '#2d1b4e'; x.stroke();
  x.fillStyle = '#2d1b4e'; x.font = '170px "PingFang TC","Noto Sans TC","Heiti TC",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, c.width / 2, 140);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return { tex: t, aspect: c.width / c.height };
}
export function makeSign(text, size = 0.7) {
  const { tex, aspect } = signTexture(text);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
  s.scale.set(size * aspect, size, 1);
  return s;
}
export function makePlate(text, size = 1) {
  const { tex, aspect } = signTexture(text);
  return mesh(new THREE.PlaneGeometry(size * aspect, size), new THREE.MeshBasicMaterial({ map: tex }), 0, 0, 0, false);
}

// ---------- Touch input: drag to turn the view, tap to pick or walk ----------
export const input = { onTap: null };
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, yaw: cam.yaw, moved: false }; });
canvas.addEventListener('pointermove', (e) => {
  if (!down) return;
  const dx = e.clientX - down.x; if (Math.abs(dx) > 8 || Math.abs(e.clientY - down.y) > 8) down.moved = true;
  const y = down.yaw - dx * 0.006;
  cam.yaw = cam.clamp ? Math.max(-cam.clamp, Math.min(cam.clamp, y)) : y;
});
canvas.addEventListener('pointerup', (e) => {
  const d = down; down = null;
  if (!d || d.moved || !input.onTap) return;
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hits = ray.intersectObjects(world.root.children, true);
  const hit = hits.find((h) => h.object.userData.pick);
  const ground = hits.find((h) => h.object.userData.ground);
  input.onTap(hit ? hit.object.userData.pick : null, ground ? ground.point : null);
});

// ---------- Main loop ----------
export const onFrame = new Set();
let frames = 0, fpsStart = performance.now(), last = performance.now();
const fpsSamples = [];
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  frames++;
  if (now - fpsStart > 1000) {
    fpsSamples.push(frames * 1000 / (now - fpsStart)); frames = 0; fpsStart = now;
    const s = fpsSamples.slice(-20); report.fps = Math.round(s.reduce((a, b) => a + b, 0) / s.length);
  }
  onFrame.forEach((f) => f(dt, now));
  for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; const t = Math.min(1, (now - a.t0) / a.dur); a.fn(t); if (t >= 1) { anims.splice(i, 1); a.res(); } }
  for (let i = hearts.length - 1; i >= 0; i--) {
    const s = hearts[i]; if (!s.parent) { hearts.splice(i, 1); continue; } s.userData.t += dt; s.userData.v.y -= 3 * dt; s.position.addScaledVector(s.userData.v, dt);
    s.material.opacity = 1 - s.userData.t / 1.4;
    if (s.userData.t > 1.4) { s.parent && s.parent.remove(s); hearts.splice(i, 1); }
  }
  updateCamera(false);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
export function startLoop() { resize(); updateCamera(true); requestAnimationFrame(loop); }
