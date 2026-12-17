import * as THREE from 'three';
import HanziWriter from 'hanzi-writer';
import dShui from './data/水.json';
import dChi from './data/吃.json';
import dCai from './data/菜.json';
import { loadEngine, record, transcribe, engineInfo } from './whisper.js';

{
const VERSION = '0.10';
const STROKES = { '水': dShui, '吃': dChi, '菜': dCai };

// ---------- Characters taught in this mission ----------
const CHARS = {
  '水': { py: 'shuǐ', say: '水', en: 'water', hint: 'Cantonese: seoi2. The same 水 you already say at home, now with a Putonghua sound.' },
  '菜': { py: 'cài', say: '菜', en: 'vegetables', hint: 'Cantonese: coi3, like in 白菜. In Putonghua it falls: cài.' },
  '吃': { py: 'chī', say: '吃', en: 'eat', hint: 'In Cantonese you say 食 (sik6). In Putonghua, "eat" is 吃, a high flat chī.' },
};

const STYLES = {
  meadow: { name: 'Meadow', wall: 0xbfe3c0, wall2: 0xa9d6ab, floor: 0xe8c48f, rug: 0xf6a6b2, wood: 0xb07a4f, accent: '#3f8f52', sky: 0xd8f1ff },
  candy:  { name: 'Candy',  wall: 0xffd1e3, wall2: 0xffbcd6, floor: 0xc9b6ff, rug: 0x8fd3ff, wood: 0xff9ec4, accent: '#e0407f', sky: 0xfff0f7 },
  cosy:   { name: 'Cosy',   wall: 0xf2d9b5, wall2: 0xe6c79c, floor: 0xa8714a, rug: 0xd9534f, wood: 0x6b4226, accent: '#a0522d', sky: 0xfde8c8 },
};
const FURS = { snow: { name: 'Snow', c: 0xf7f4ef }, caramel: { name: 'Caramel', c: 0xd9a066 }, cloud: { name: 'Cloud', c: 0xa9a9b8 } };

// ---------- Save data (kept on this iPad) ----------
const KEY = 'rabbit-game.v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
let S = load() || { name: '', style: 'meadow', fur: 'snow', coins: 0, level: 1, missionsDone: 0 };

const report = { fps: 0, voice: 'not checked', writing: 'not done', listening: 'not done', speaking: 'not tried', heard: '' };

// ---------- DOM helpers ----------
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const overlay = $('overlay');
const card = $('card');
function show(html) { card.innerHTML = html; overlay.hidden = false; }
function hide() { overlay.hidden = true; card.innerHTML = ''; }
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200); }
function hud() {
  $('ver').textContent = 'v' + VERSION;
  $('petname').textContent = S.name || 'Your rabbit';
  $('level').textContent = 'Level ' + S.level;
  $('coins').textContent = S.coins + ' coins';
  document.documentElement.style.setProperty('--accent', STYLES[S.style].accent);
}

// ---------- Putonghua voice ----------
let voice = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) { report.voice = 'speech synthesis not available'; return; }
  const vs = speechSynthesis.getVoices();
  voice = vs.find((v) => /zh[-_]CN/i.test(v.lang)) || vs.find((v) => /zh[-_](TW|HK)/i.test(v.lang) && !/HK/i.test(v.lang)) || vs.find((v) => /^zh/i.test(v.lang)) || null;
  report.voice = voice ? voice.name + ' (' + voice.lang + ')' : (vs.length ? 'no Chinese voice found' : 'voices still loading');
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
// iPad Safari lets the microphone work only once per page load, and not after the page has spoken.
// So before each listen we reload the page (keeping progress) if audio was already used.
let audioDirty = false;
function freshReload(mode) {
  S.resume = { mode, report }; save();
  try { speechSynthesis.cancel(); } catch {}
  location.reload();
}
// Workaround for WebKit bug 321436 (iOS 27): play a short spoken cue, start listening
// right after it ends, and let the session end on its own (never stop or abort it).
function speakThen(text, cb) {
  let fired = false; const go = () => { if (!fired) { fired = true; cb(); } };
  if (!('speechSynthesis' in window)) return go();
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice ? voice.lang : 'zh-CN'; if (voice) u.voice = voice; u.rate = 0.75;
    u.onend = go; u.onerror = go;
    speechSynthesis.speak(u);
    setTimeout(go, 4000);
  } catch { go(); }
}
function speak(text) {
  if (!('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice ? voice.lang : 'zh-CN';
    if (voice) u.voice = voice;
    u.rate = 0.75;
    audioDirty = true;
    speechSynthesis.speak(u);
  } catch {}
}

// ---------- 3D scene ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
const pivot = new THREE.Group(); scene.add(pivot);

scene.add(new THREE.HemisphereLight(0xffffff, 0xb0a090, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(4, 8, 5); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
scene.add(sun);

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; };

const M = {}; // materials that change with style
function buildRoom() {
  const st = STYLES[S.style];
  M.wall = mat(st.wall); M.wall2 = mat(st.wall2); M.floor = mat(st.floor); M.rug = mat(st.rug); M.wood = mat(st.wood);
  scene.background = new THREE.Color(st.sky);
  const room = new THREE.Group();
  room.add(mesh(new THREE.BoxGeometry(10, 0.3, 10), M.floor, 0, -0.15, 0, false));
  room.add(mesh(new THREE.BoxGeometry(10, 5, 0.3), M.wall, 0, 2.5, -5, false));
  room.add(mesh(new THREE.BoxGeometry(0.3, 5, 10), M.wall2, -5, 2.5, 0, false));
  room.add(mesh(new THREE.BoxGeometry(0.3, 5, 10), M.wall2, 5, 2.5, 0, false));
  // skirting
  room.add(mesh(new THREE.BoxGeometry(10, 0.3, 0.1), M.wood, 0, 0.15, -4.8, false));
  // window with sky
  const win = new THREE.Group();
  win.add(mesh(new THREE.BoxGeometry(2.6, 2, 0.1), M.wood, 0, 0, 0, false));
  win.add(mesh(new THREE.PlaneGeometry(2.3, 1.7), new THREE.MeshBasicMaterial({ color: st.sky }), 0, 0, 0.06, false));
  win.add(mesh(new THREE.BoxGeometry(0.08, 1.7, 0.05), M.wood, 0, 0, 0.1, false));
  win.add(mesh(new THREE.BoxGeometry(2.3, 0.08, 0.05), M.wood, 0, 0, 0.1, false));
  win.position.set(1.4, 2.8, -4.82); room.add(win);
  // rug
  room.add(mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.04, 48), M.rug, 0.2, 0.02, 0.6, false));
  // shelf with books
  const shelf = new THREE.Group();
  shelf.add(mesh(new THREE.BoxGeometry(2, 0.12, 0.6), M.wood, 0, 0, 0));
  [0xe86f6f, 0x6fa8e8, 0xf2c14e, 0x8bd17c].forEach((c, i) => shelf.add(mesh(new THREE.BoxGeometry(0.18, 0.6 - i * 0.06, 0.45), mat(c), -0.7 + i * 0.22, 0.33 - i * 0.03, 0)));
  shelf.position.set(-4.5, 2.2, -2); shelf.rotation.y = Math.PI / 2; room.add(shelf);
  // plant
  const plant = new THREE.Group();
  plant.add(mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.6, 20), mat(0xd98c5f), 0, 0.3, 0));
  for (let i = 0; i < 6; i++) { const l = mesh(new THREE.SphereGeometry(0.28, 12, 10), mat(0x4caf50), Math.cos(i) * 0.25, 0.8 + (i % 3) * 0.2, Math.sin(i) * 0.25); l.scale.set(1, 1.4, 0.6); plant.add(l); }
  plant.position.set(-4, 0, -4); room.add(plant);
  // table for the market items
  const table = new THREE.Group();
  table.add(mesh(new THREE.BoxGeometry(3.2, 0.15, 1.2), M.wood, 0, 1.1, 0));
  [[-1.4, -0.45], [1.4, -0.45], [-1.4, 0.45], [1.4, 0.45]].forEach(([x, z]) => table.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 10), M.wood, x, 0.55, z)));
  table.position.set(2.6, 0, -3.2); room.add(table);
  return room;
}

// Rabbit built from simple shapes (original design)
function buildRabbit() {
  const fur = mat(FURS[S.fur].c, { roughness: 1 });
  const pink = mat(0xffa3b5);
  const dark = mat(0x222222, { roughness: 0.3 });
  const r = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.7, 28, 20), fur, 0, 0.62, 0); body.scale.set(1, 0.85, 1.15); r.add(body);
  const head = new THREE.Group(); head.position.set(0, 1.25, 0.55); r.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.5, 28, 20), fur));
  [-1, 1].forEach((s) => {
    const ear = new THREE.Group(); ear.position.set(0.2 * s, 0.35, -0.05); ear.rotation.z = -0.18 * s; ear.rotation.x = -0.15;
    const outer = mesh(new THREE.CapsuleGeometry(0.13, 0.65, 6, 12), fur, 0, 0.45, 0); outer.scale.z = 0.55; ear.add(outer);
    const inner = mesh(new THREE.CapsuleGeometry(0.08, 0.5, 6, 12), pink, 0, 0.45, 0.05, false); inner.scale.z = 0.3; ear.add(inner);
    head.add(ear); r.userData['ear' + s] = ear;
    head.add(mesh(new THREE.SphereGeometry(0.075, 12, 10), dark, 0.2 * s, 0.08, 0.43, false));
    head.add(mesh(new THREE.SphereGeometry(0.025, 8, 6), mat(0xffffff), 0.2 * s + 0.025, 0.11, 0.5, false));
    head.add(mesh(new THREE.SphereGeometry(0.09, 12, 10), mat(0xffc2cf), 0.28 * s, -0.1, 0.36, false));
    const paw = mesh(new THREE.SphereGeometry(0.2, 14, 10), fur, 0.3 * s, 0.12, 0.55); paw.scale.set(1, 0.6, 1.5); r.add(paw);
    const leg = mesh(new THREE.SphereGeometry(0.22, 14, 10), fur, 0.5 * s, 0.25, -0.35); leg.scale.set(0.8, 0.8, 1.6); r.add(leg);
  });
  head.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), pink, 0, -0.02, 0.5, false));
  r.add(mesh(new THREE.SphereGeometry(0.22, 14, 10), mat(0xffffff, { roughness: 1 }), 0, 0.6, -0.85));
  r.userData.head = head;
  r.traverse((o) => { o.userData.pick = 'rabbit'; });
  return r;
}

function buildBowl() {
  const g = new THREE.Group();
  const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(0.35 + 0.25 * Math.sin(t * Math.PI / 2), t * 0.35)); }
  const bowl = mesh(new THREE.LatheGeometry(pts, 32), mat(0x5aa9e6, { side: THREE.DoubleSide, roughness: 0.4 }));
  g.add(bowl);
  g.add(mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 32), mat(0x5aa9e6), 0, 0.01, 0));
  const water = mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.22, 32), mat(0x7fd3ff, { transparent: true, opacity: 0.85, roughness: 0.1 }), 0, 0.12, 0, false);
  water.scale.set(1, 0.001, 1); water.visible = false; g.add(water);
  g.userData.water = water;
  return g;
}

function buildCabbage() {
  const g = new THREE.Group();
  const greens = [0x7ccf63, 0x9be07f, 0x5fb34b];
  g.add(mesh(new THREE.SphereGeometry(0.32, 18, 14), mat(0xc8f0a8), 0, 0.3, 0));
  for (let i = 0; i < 7; i++) { const l = mesh(new THREE.SphereGeometry(0.3, 14, 10), mat(greens[i % 3]), Math.cos(i * 0.9) * 0.18, 0.25 + (i % 2) * 0.08, Math.sin(i * 0.9) * 0.18); l.scale.set(1, 0.75, 0.45); l.rotation.y = i * 0.9; g.add(l); }
  return g;
}
function buildBall() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(0.3, 24, 16), mat(0xf25f5c, { roughness: 0.5 }), 0, 0.3, 0));
  const band = mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 32), mat(0xffe066), 0, 0.3, 0); band.rotation.x = Math.PI / 2; g.add(band);
  return g;
}
function buildCup() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.42, 24), mat(0xffffff, { roughness: 0.3 }), 0, 0.21, 0));
  const h = mesh(new THREE.TorusGeometry(0.12, 0.035, 8, 20), mat(0xffffff), 0.27, 0.24, 0); g.add(h);
  return g;
}
function buildTray() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.6, 0.55, 0.08, 32), mat(0xffd27f), 0, 0.04, 0));
  return g;
}

// Floating character sign, drawn on a canvas
function makeSign(ch) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#fffdf7'; x.beginPath(); x.roundRect(8, 8, 240, 240, 40); x.fill();
  x.lineWidth = 10; x.strokeStyle = '#2d1b4e'; x.stroke();
  x.fillStyle = '#2d1b4e'; x.font = '170px "PingFang TC","Noto Sans TC","Heiti TC",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(ch, 128, 140);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
  s.scale.set(0.7, 0.7, 1);
  return s;
}

let room, rabbit, bowl, tray, items = [], traySign, bowlSign;
function buildWorld() {
  pivot.clear();
  room = buildRoom(); pivot.add(room);
  rabbit = buildRabbit(); rabbit.position.set(0, 0, 1); pivot.add(rabbit);
  bowl = buildBowl(); bowl.position.set(-1.8, 0, 1.2); pivot.add(bowl);
  tray = buildTray(); tray.position.set(1.7, 0, 1.4); pivot.add(tray);
  bowlSign = makeSign('水'); bowlSign.position.set(-1.8, 1.3, 1.2); bowlSign.visible = false; pivot.add(bowlSign);
  traySign = makeSign('吃'); traySign.position.set(1.7, 1.3, 1.4); traySign.visible = false; pivot.add(traySign);
  const defs = [['cabbage', buildCabbage(), 1.6], ['ball', buildBall(), 2.6], ['cup', buildCup(), 3.6]];
  items = defs.map(([id, g, x]) => { g.position.set(x, 1.18, -3.2); g.userData.id = id; g.userData.home = g.position.clone(); g.traverse((o) => { o.userData.pick = id; }); pivot.add(g); return g; });
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const portrait = h > w;
  camera.fov = portrait ? 62 : 45;
  camera.position.set(0, portrait ? 6.5 : 5.2, portrait ? 11.5 : 9.5);
  camera.lookAt(0, 1, -0.5);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- Animation ----------
const anims = []; // {t0, dur, fn}
function tween(dur, fn) { return new Promise((res) => anims.push({ t0: performance.now(), dur, fn, res })); }
const ease = (t) => 1 - Math.pow(1 - t, 3);
let hopUntil = 0, nextIdleHop = 3000, eating = false;
function hop() { hopUntil = performance.now() + 600; }

const hearts = [];
function burstHearts(pos) {
  for (let i = 0; i < 8; i++) {
    const s = makeHeart(); s.position.copy(pos); s.userData.v = new THREE.Vector3((Math.random() - 0.5) * 1.5, 2 + Math.random(), (Math.random() - 0.5) * 1.5); s.userData.t = 0;
    pivot.add(s); hearts.push(s);
  }
}
let heartTex;
function makeHeart() {
  if (!heartTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#ff5c8a'; x.beginPath(); x.moveTo(32, 56); x.bezierCurveTo(-10, 28, 14, -2, 32, 18); x.bezierCurveTo(50, -2, 74, 28, 32, 56); x.fill();
    heartTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTex, transparent: true })); s.scale.set(0.35, 0.35, 1); return s;
}

let frames = 0, fpsStart = performance.now(), last = performance.now();
const fpsSamples = [];
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  frames++;
  if (now - fpsStart > 1000) { fpsSamples.push(frames * 1000 / (now - fpsStart)); frames = 0; fpsStart = now; report.fps = Math.round(fpsSamples.slice(-20).reduce((a, b) => a + b, 0) / Math.min(20, fpsSamples.length)); }
  if (rabbit) {
    const h = hopUntil - now;
    rabbit.position.y = h > 0 ? Math.sin((1 - h / 600) * Math.PI) * 0.6 : 0;
    const breathe = 1 + Math.sin(now / 400) * 0.02;
    rabbit.scale.set(1, breathe, 1);
    rabbit.userData.ear1.rotation.x = -0.15 + Math.sin(now / 700) * 0.08;
    rabbit.userData['ear-1'].rotation.x = -0.15 + Math.sin(now / 700 + 1) * 0.08;
    rabbit.userData.head.rotation.x = eating ? 0.35 + Math.sin(now / 90) * 0.12 : Math.sin(now / 1500) * 0.05;
    if (now > nextIdleHop && !eating) { hop(); nextIdleHop = now + 4000 + Math.random() * 4000; }
  }
  pivot.rotation.y += (targetRot - pivot.rotation.y) * 0.1;
  for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; const t = Math.min(1, (now - a.t0) / a.dur); a.fn(t); if (t >= 1) { anims.splice(i, 1); a.res(); } }
  for (let i = hearts.length - 1; i >= 0; i--) { const s = hearts[i]; s.userData.t += dt; s.userData.v.y -= 3 * dt; s.position.addScaledVector(s.userData.v, dt); s.material.opacity = 1 - s.userData.t / 1.4; if (s.userData.t > 1.4) { pivot.remove(s); hearts.splice(i, 1); } }
  [bowlSign, traySign].forEach((s) => { if (s && s.visible) s.position.y = 1.3 + Math.sin(now / 500) * 0.06; });
  items.forEach((g) => { if (g.userData.glow) g.rotation.y = Math.sin(now / 300) * 0.2; });
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// ---------- Touch: drag to look around, tap to pick ----------
let targetRot = 0, down = null;
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let onPick = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, rot: targetRot, moved: false }; });
canvas.addEventListener('pointermove', (e) => {
  if (!down) return;
  const dx = e.clientX - down.x; if (Math.abs(dx) > 8) down.moved = true;
  targetRot = Math.max(-0.7, Math.min(0.7, down.rot + dx * 0.005));
});
canvas.addEventListener('pointerup', (e) => {
  const d = down; down = null;
  if (!d || d.moved) return;
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hit = ray.intersectObjects(pivot.children, true).find((h) => h.object.userData.pick);
  if (!hit) return;
  const id = hit.object.userData.pick;
  if (onPick && onPick(id)) return;
  if (id === 'rabbit') { hop(); burstHearts(rabbit.position.clone().add(new THREE.Vector3(0, 1.8, 0))); }
});

// ---------- Mission ----------
const STEPS = ['Meet 水', 'Write 水 to fill the bowl', 'Meet 菜', 'Find the 菜', 'Meet 吃', 'Say 吃菜 to your rabbit'];
let step = 0;
function renderMission() {
  $('mission').innerHTML = `<b>Breakfast for ${esc(S.name)}</b><ol>${STEPS.map((s, i) => `<li class="${i < step ? 'done' : i === step ? 'now' : ''}">${s}</li>`).join('')}</ol>`;
}
function reward(coins, msg) { S.coins += coins; save(); hud(); toast(msg + '  +' + coins + ' coins'); }

function learnCard(ch, next) {
  const c = CHARS[ch];
  show(`<div class="learn"><div class="big">${ch}</div><div class="py">${c.py}</div><div class="en">${c.en}</div>
    <p class="hint">${esc(c.hint)}</p>
    <div class="row"><button id="hear" class="ghost">Hear it again</button><button id="next">Got it</button></div></div>`);
  speak(c.say);
  $('hear').onclick = () => speak(c.say);
  $('next').onclick = () => { hide(); step++; renderMission(); next(); };
}

function writeCard(ch, done) {
  const size = Math.min(320, innerWidth - 80);
  show(`<h2>Write ${ch} on the bowl</h2><p class="sub">Use your Apple Pencil. Follow the stroke order. After two misses you'll see a hint.</p>
    <div id="pad" style="width:${size}px;height:${size}px"></div>
    <div class="row"><button id="hear" class="ghost">Hear it</button><button id="anim" class="ghost">Show me how</button><button id="retry" class="ghost">Start again</button></div><p id="wmsg" class="sub"></p>`);
  const pad = $('pad');
  pad.innerHTML = `<svg width="${size}" height="${size}" class="grid"><line x1="0" y1="0" x2="${size}" y2="${size}"/><line x1="${size}" y1="0" x2="0" y2="${size}"/><line x1="${size / 2}" y1="0" x2="${size / 2}" y2="${size}"/><line x1="0" y1="${size / 2}" x2="${size}" y2="${size / 2}"/></svg>`;
  const w = HanziWriter.create(pad, ch, {
    width: size, height: size, padding: 10, showCharacter: false, showOutline: true,
    strokeColor: '#2d1b4e', outlineColor: '#e4dcef', drawingColor: '#2d1b4e', drawingWidth: 22,
    highlightColor: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#3f8f52',
    charDataLoader: (c, ok) => ok(STROKES[c]),
  });
  let mistakes = 0;
  const quiz = () => w.quiz({
    showHintAfterMisses: 2, leniency: 1.2,
    onMistake: () => { mistakes++; $('wmsg').textContent = 'Not quite. Try that stroke again.'; },
    onCorrectStroke: (d) => { $('wmsg').textContent = `Stroke ${d.strokeNum + 1} of ${d.strokeNum + 1 + d.strokesRemaining}`; },
    onComplete: () => {
      $('wmsg').textContent = 'Beautiful!';
      report.writing = `completed with ${mistakes} mistake${mistakes === 1 ? '' : 's'}`;
      speak(CHARS[ch].say);
      setTimeout(() => { hide(); done(); }, 900);
    },
  });
  quiz();
  $('hear').onclick = () => speak(CHARS[ch].say);
  $('anim').onclick = () => { w.cancelQuiz(); w.animateCharacter({ onComplete: () => { w.hideCharacter(); quiz(); } }); };
  $('retry').onclick = () => { w.cancelQuiz(); quiz(); $('wmsg').textContent = ''; };
}

async function fillBowl() {
  const water = bowl.userData.water; water.visible = true; bowlSign.visible = true;
  await tween(1200, (t) => water.scale.set(1, Math.max(0.001, ease(t)), 1));
  hop(); burstHearts(bowl.position.clone().add(new THREE.Vector3(0, 0.8, 0)));
  reward(5, 'The bowl is full of 水!');
}

function listenStep(done) {
  $('prompt').innerHTML = `<span>Listen, then tap the food for ${esc(S.name)} on the table.</span><button id="replay">Hear it</button>`;
  $('prompt').hidden = false;
  $('replay').onclick = () => speak('菜');
  speak('菜');
  items.forEach((g) => { g.userData.glow = true; });
  let tries = 0;
  onPick = (id) => {
    if (!['cabbage', 'ball', 'cup'].includes(id)) return false;
    tries++;
    const g = items.find((x) => x.userData.id === id);
    if (id !== 'cabbage') {
      const home = g.userData.home.clone();
      tween(400, (t) => { g.position.x = home.x + Math.sin(t * Math.PI * 6) * 0.08 * (1 - t); });
      toast('That is not 菜 (cài). Listen again.'); speak('菜');
      return true;
    }
    onPick = null; items.forEach((x) => { x.userData.glow = false; x.rotation.y = 0; });
    report.listening = tries === 1 ? 'correct first try' : `correct after ${tries} tries`;
    $('prompt').hidden = true;
    const from = g.position.clone(), to = tray.position.clone().add(new THREE.Vector3(0, 0.08, 0));
    tween(900, (t) => { const e = ease(t); g.position.lerpVectors(from, to, e); g.position.y += Math.sin(t * Math.PI) * 1.5; }).then(() => { traySign.visible = true; reward(5, 'You found the 菜!'); done(); });
    return true;
  };
}

// ---------- Speaking check ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const CHI = ['吃', '持', '池', '赤', '痴', '迟', '尺'];
const CAI = ['菜', '彩', '才', '财', '蔡', '采', '材', '踩', '猜'];
function speakCard(done, note) {
  let tries = 0;
  show(`<h2>Tell ${esc(S.name)} to eat</h2><div class="big small">吃菜</div><div class="py">chī cài</div>
    <p class="sub">${note || 'Tap the microphone, then say it clearly.'}</p>
    <div class="row"><button id="hear" class="ghost">Hear it first</button><button id="mic" class="mic">Tap and speak</button></div>
    <p id="smsg" class="sub"></p>
    <div id="tips" class="hint" hidden><b>If the microphone will not listen:</b><br>1. Close other apps that use the microphone (FaceTime, calls, voice memos).<br>2. iPad Settings &gt; Apps &gt; Safari &gt; Microphone: choose Ask or Allow.<br>3. iPad Settings &gt; Apple Intelligence &amp; Siri: Siri must be on.<br>4. Try opening the game in a normal Safari tab instead of from the Home Screen.</div>
    <div id="kb" hidden><p class="sub"><b>Backup:</b> tap the box, switch the keyboard to Chinese, tap the keyboard's microphone and say 吃菜.</p>
    <input id="kbin" lang="zh-CN" autocomplete="off" placeholder="Speak with the keyboard microphone"></div>
    <button id="kbshow" class="link">Use the keyboard microphone instead</button>
    <button id="skip" class="link">Skip speaking today</button>`);
  $('kbshow').onclick = () => { $('kb').hidden = false; $('kbin').focus(); };
  $('kbin').oninput = () => {
    const a = $('kbin').value.replace(/[\s。，,.!！?？]/g, '');
    if (a.includes('吃菜') || (CHI.some((c) => a.includes(c)) && CAI.some((c) => a.includes(c)))) {
      report.speaking = 'passed with keyboard dictation' + (errors.length ? ' (mic errors: ' + errors.join(', ') + ')' : ''); report.heard = a;
      $('smsg').textContent = `I got "${a}". ${S.name} understood you!`; $('kbin').blur();
      setTimeout(() => { hide(); done(true); }, 1200);
    }
  };
  $('hear').onclick = () => speak('吃菜');
  $('skip').onclick = () => { if (report.speaking === 'not tried') report.speaking = 'skipped without trying'; else if (!/^passed/.test(report.speaking)) report.speaking += ', then skipped'; hide(); done(false); };
  if (!SR) { $('kb').hidden = false; report.speaking = 'not available in this browser'; $('smsg').textContent = 'Speech recognition is not available here. You can skip for today.'; $('mic').disabled = true; return; }
  const errors = [];
  const listen = () => {
    let rec;
    try { rec = new SR(); } catch (e) { report.speaking = 'could not start: ' + e.message; $('smsg').textContent = 'The microphone could not start.'; return; }
    rec.lang = 'zh-CN'; rec.interimResults = true; rec.maxAlternatives = 5; rec.continuous = false;
    let got = false, ended = false, anyEvent = false, passed = false, lastAlts = [];
    if (!errors.length) report.speaking = 'listening started, no reply';
    $('mic').disabled = true; $('mic').textContent = 'Listening...'; $('smsg').textContent = 'Your turn: say 吃菜 now.';
    ['onaudiostart', 'onsoundstart', 'onspeechstart'].forEach((k) => { rec[k] = () => { anyEvent = true; }; });
    const judge = (alts, final) => {
      if (passed || !alts.length) return;
      lastAlts = alts; got = true; report.heard = alts.join(' / ');
      const ok = alts.some((a) => a.includes('吃菜') || (CHI.some((c) => a.includes(c)) && CAI.some((c) => a.includes(c))));
      if (ok) {
        passed = true; tries++;
        report.speaking = `passed on try ${tries}` + (errors.length ? ' (earlier: ' + errors.join(', ') + ')' : '');
        $('smsg').textContent = `I heard "${alts[0]}". ${S.name} understood you!`;
        setTimeout(() => { hide(); done(true); }, 1200);
      } else if (final) {
        tries++;
        const half = alts.some((a) => CHI.some((c) => a.includes(c)) || CAI.some((c) => a.includes(c)));
        $('smsg').textContent = half ? `I heard "${alts[0]}". Say both words: chī cài.` : `I heard "${alts[0]}". Listen and try again.`;
        report.speaking = `not matched yet (${tries} tries)`;
      } else {
        $('smsg').textContent = `Hearing: ${alts[0]}`;
      }
    };
    // If Safari goes silent, give the button back but do not stop the session (stopping makes later ones deaf).
    const hard = setTimeout(() => {
      if (ended || passed) return;
      ended = true;
      if (!got) {
        errors.push(anyEvent ? 'mic on but no words' : 'microphone never started');
        report.speaking = 'error: ' + errors.join(', ');
        $('smsg').textContent = 'I could not make out any words. Tap again, or use the keyboard microphone below.';
        $('tips').hidden = false; $('kb').hidden = false;
      } else judge(lastAlts, true);
      $('mic').disabled = false; $('mic').textContent = 'Tap and speak';
    }, 12000);
    rec.onresult = (e) => {
      const alts = [];
      for (let i = 0; i < e.results[e.results.length - 1].length; i++) {
        alts.push(Array.from(e.results).map((r) => (r[i] || r[0]).transcript).join('').replace(/[\s。，,.!！?？]/g, ''));
      }
      judge(alts.filter(Boolean), e.results[e.results.length - 1].isFinal);
    };
    rec.onerror = (e) => {
      errors.push(e.error);
      report.speaking = 'error: ' + errors.join(', ');
      let why = 'Speech check error: ' + e.error + '. Tap to try again.';
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { why = 'The microphone or Siri is blocked. See the tips below.'; $('tips').hidden = false; }
      else if (e.error === 'no-speech' || e.error === 'aborted') why = 'I did not hear anything. Tap and try again a little louder.';
      else if (e.error === 'audio-capture') { why = 'The microphone did not pick up sound. Tap again, or see the tips below.'; $('tips').hidden = false; }
      if (!passed) $('smsg').textContent = why;
      $('kb').hidden = false;
    };
    rec.onend = () => { clearTimeout(hard); if (ended) return; ended = true; if (got && !passed) judge(lastAlts, true); $('mic').disabled = false; $('mic').textContent = got ? 'Try again' : 'Tap and speak'; };
    try { rec.start(); } catch (e) { report.speaking = 'could not start: ' + e.message; $('mic').disabled = false; }
  };
  $('mic').onclick = () => {
    $('mic').disabled = true; $('smsg').textContent = 'Listen first...';
    speakThen('吃菜', listen);
  };
}

async function eat() {
  const cab = items.find((x) => x.userData.id === 'cabbage');
  eating = true;
  await tween(300, (t) => { rabbit.position.x = 0.9 * ease(t); rabbit.rotation.y = 0.9 * ease(t); });
  await tween(1800, (t) => { const s = 1 - ease(t) * 0.95; cab.scale.set(s, s, s); });
  eating = false; cab.visible = false;
  await tween(300, (t) => { rabbit.position.x = 0.9 * (1 - ease(t)); rabbit.rotation.y = 0.9 * (1 - ease(t)); });
  hop(); burstHearts(rabbit.position.clone().add(new THREE.Vector3(0, 1.8, 0)));
}

function finish() {
  S.missionsDone++; S.level = Math.max(S.level, 2); S.coins += 10; save(); hud();
  step = STEPS.length; renderMission();
  const lines = [
    ['Game version', VERSION],
    ['3D speed', report.fps + ' frames per second (30 or more is smooth)'],
    ['Putonghua voice', report.voice],
    ['Writing 水', report.writing],
    ['Listening 菜', report.listening],
    ['Speaking 吃菜', report.speaking + (report.heard ? ' — heard: ' + report.heard : '')],
    ['Mic test', report.micTest || 'not run'],
    ['Speech engine (beta)', (report.engine || []).join('; ') || 'not tried'],
  ];
  const text = 'Phase 0 test report\n' + lines.map(([a, b]) => a + ': ' + b).join('\n') + '\nDevice: ' + navigator.userAgent;
  show(`<h2>Mission complete. Level 2!</h2><p class="sub">${esc(S.name)} had breakfast. You learned 水, 菜 and 吃. +10 coins.</p>
    <h3>Test report for Dad</h3><table>${lines.map(([a, b]) => `<tr><th>${a}</th><td>${esc(b)}</td></tr>`).join('')}</table>
    <div class="row"><button id="copy" class="ghost">Copy report</button><button id="again">Play again</button></div><p id="cmsg" class="sub"></p>`);
  $('copy').onclick = () => navigator.clipboard.writeText(text).then(() => { $('cmsg').textContent = 'Copied. Paste it into the chat with Claude.'; }, () => { $('cmsg').textContent = 'Copy was blocked. Take a screenshot instead.'; });
  $('again').onclick = () => { hide(); startMission(); };
}

async function afterSpeak(ok) {
  if (ok) reward(5, S.name + ' heard you!');
  await eat(); finish();
}
function resumeSpeak() {
  buildWorld(); onPick = null; hud();
  const w = bowl.userData.water; w.visible = true; w.scale.set(1, 1, 1); bowlSign.visible = true;
  const cab = items.find((x) => x.userData.id === 'cabbage'); cab.position.copy(tray.position).add(new THREE.Vector3(0, 0.08, 0)); traySign.visible = true;
  step = 5; renderMission();
  speakCard(afterSpeak, '<b>Microphone ready.</b> Tap it and say 吃菜.');
}
function startMission() {
  buildWorld(); step = 0; onPick = null; renderMission(); hud();
  learnCard('水', () => writeCard('水', async () => {
    step++; renderMission(); await fillBowl();
    learnCard('菜', () => listenStep(() => {
      step++; renderMission();
      learnCard('吃', () => speakCard(afterSpeak));
    }));
  }));
}

// ---------- First launch: name the rabbit, pick a style ----------
function welcome() {
  const opt = (group, obj, cur, swatch) => Object.entries(obj).map(([k, v]) => `<button class="swatch ${k === cur ? 'on' : ''}" data-g="${group}" data-k="${k}"><i style="background:#${(swatch(v)).toString(16).padStart(6, '0')}"></i>${v.name}</button>`).join('');
  show(`<h1>Your new rabbit is here!</h1><p class="sub">Give your rabbit a name and choose how your home looks. You can change these later.</p>
    <label for="nm">Rabbit's name</label><input id="nm" maxlength="16" autocomplete="off" value="${esc(S.name)}" placeholder="Type a name">
    <label>Fur</label><div class="swatches">${opt('fur', FURS, S.fur, (v) => v.c)}</div>
    <label>Home style</label><div class="swatches">${opt('style', STYLES, S.style, (v) => v.wall)}</div>
    <div class="row"><button id="mtest" class="ghost">Test microphone</button><button id="go">Start the mission</button></div><p id="wm" class="sub"></p>
    <div class="hint"><b>Beta: in-game speech engine.</b> Downloads about 100 MB once, then works without Safari's speech service.
    <div class="row"><button id="etest" class="ghost">Load speech engine</button><button id="ecopy" class="ghost">Copy results</button></div><p id="em" class="sub"></p></div>`);
  let eState = report.engineReady ? 'ready' : 'idle';
  if (eState === 'ready') $('etest').textContent = 'Record 3 seconds: say 吃菜';
  $('ecopy').onclick = () => {
    const txt = `Engine test v${VERSION}\nEngine: ${engineInfo() || 'not loaded'}${report.engineLoad ? ', loaded in ' + report.engineLoad + ' s' : ''}\n${(report.engine || []).join('\n') || 'no recordings'}\nMic test: ${report.micTest || 'not run'}\nDevice: ${navigator.userAgent}`;
    navigator.clipboard.writeText(txt).then(() => { $('em').textContent = 'Copied. Paste it into the chat with Claude.'; }, () => { $('em').textContent = 'Copy was blocked. Take a screenshot instead.'; });
  };
  $('etest').onclick = async () => {
    const b = $('etest');
    if (eState === 'busy') return;
    if (eState === 'idle') {
      eState = 'busy'; b.disabled = true; $('em').textContent = 'Downloading the speech engine...';
      const t0 = performance.now();
      try {
        await loadEngine((mb, total) => { $('em').textContent = `Downloading the speech engine: ${mb} of ${total} MB`; });
        report.engineLoad = ((performance.now() - t0) / 1000).toFixed(0); report.engineReady = true;
        eState = 'ready'; b.textContent = 'Record 3 seconds: say 吃菜'; $('em').textContent = `Ready (${engineInfo()}). Tap record, then say 吃菜.`;
      } catch (e) { eState = 'idle'; b.textContent = 'Load speech engine'; $('em').textContent = 'Could not load: ' + (e.message || e); (report.engine = report.engine || []).push('load failed: ' + (e.message || e)); }
      b.disabled = false; return;
    }
    eState = 'busy'; b.disabled = true;
    try {
      $('em').textContent = 'Recording... say 吃菜 now';
      const samples = await record(3000);
      $('em').textContent = 'Thinking...';
      const r = await transcribe(samples);
      const a = r.text.replace(/[\s。，,.!！?？]/g, '');
      const ok = a.includes('吃菜') || (CHI.some((c) => a.includes(c)) && CAI.some((c) => a.includes(c)));
      (report.engine = report.engine || []).push(`#${report.engine.length + 1} heard "${r.text}" in ${r.secs} s${ok ? ' (match)' : ''}`);
      $('em').textContent = `Heard: "${r.text}" (took ${r.secs} s)${ok ? '. That counts as 吃菜!' : ''}`;
    } catch (e) { (report.engine = report.engine || []).push('error: ' + (e.message || e)); $('em').textContent = 'Error: ' + (e.message || e); }
    eState = 'ready'; b.disabled = false; b.textContent = 'Record again: say 吃菜';
  };
  $('mtest').onclick = () => {
    if (!SR) { $('wm').textContent = 'Speech recognition is not available in this browser.'; report.micTest = 'not available'; return; }
    const n = (report.micTests = (report.micTests || 0) + 1);
    const note = (r) => { report.micTest = (report.micTest && report.micTest !== 'not run' && n > 1 ? report.micTest + '; ' : '') + '#' + n + ' ' + r; };
    $('mtest').disabled = true; $('wm').textContent = 'Listen first...';
    speakThen('你好', () => {
      let rec; try { rec = new SR(); } catch (e) { $('wm').textContent = 'Could not start: ' + e.message; $('mtest').disabled = false; return; }
      rec.lang = 'zh-CN'; rec.interimResults = true; rec.continuous = false; let done = false, h = '';
      $('wm').textContent = 'Your turn: say 你好 (nǐ hǎo)';
      const fin = (r, msg) => { if (done) return; done = true; note(r); $('wm').textContent = msg; $('mtest').disabled = false; };
      const t = setTimeout(() => fin(h ? 'worked, heard ' + h : 'no words after 12 s', h ? 'Mic test worked. I heard: ' + h : 'Mic test: no words heard.'), 12000);
      rec.onresult = (e) => { h = Array.from(e.results).map((r) => r[0].transcript).join(''); $('wm').textContent = 'Hearing: ' + h; };
      rec.onend = () => { clearTimeout(t); fin(h ? 'worked, heard ' + h : 'ended with no words', h ? 'Mic test worked. I heard: ' + h : 'Mic test: no words heard.'); };
      rec.onerror = (e) => { clearTimeout(t); fin('error: ' + e.error, 'Mic test error: ' + e.error); };
      try { rec.start(); } catch (e) { fin('could not start: ' + e.message, 'Could not start.'); }
    });
  };
  card.querySelectorAll('.swatch').forEach((b) => b.onclick = () => {
    S[b.dataset.g] = b.dataset.k;
    card.querySelectorAll(`.swatch[data-g="${b.dataset.g}"]`).forEach((x) => x.classList.toggle('on', x === b));
    buildWorld(); hud();
  });
  $('go').onclick = () => {
    const n = $('nm').value.trim();
    if (!n) { $('wm').textContent = 'Your rabbit needs a name first.'; return; }
    S.name = n; save(); pickVoice(); speak('你好'); hide(); startMission();
  };
}

$('settings').onclick = () => welcome();

resize(); buildWorld(); hud();
requestAnimationFrame(loop);
const resume = S.resume; delete S.resume; save();
if (resume && resume.report) Object.assign(report, resume.report);
if (resume && resume.mode === 'speak' && S.name) resumeSpeak();
else if (resume && resume.mode === 'mictest') { welcome(); $('wm').textContent = 'Microphone ready. Tap Test microphone again.'; }
else if (S.name) startMission(); else welcome();
}
