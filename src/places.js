// The insides of the four places: home, market, park and the friend's house.
import { THREE, mat, mesh, makeSign, makePlate, pickable, setRoot, setCam, snapCamera, input, cam, tween, ease, burstHearts } from './scene.js';
import { S, STYLES } from './state.js';
import { pet, hop, buildAnimal, buildBowl, buildCabbage, buildBall, buildCup, buildBottle, buildCoin, buildTray, buildTree, buildBench, buildFlowers, buildStar } from './models.js';

// Handles to things in the current place, used by the missions.
export const P = { id: null, obj: {}, onPick: null };

// ---------- Decorations she can earn or buy ----------
export const DECOR = {
  basket: { name: 'Vegetable basket', how: 'market' },
  ball: { name: 'Red ball', how: 'park' },
  photo: { name: 'Photo with your friend', how: 'friend' },
  star: { name: 'Chapter 1 star', how: 'finale' },
  plant: { name: 'Big plant', price: 30 },
  carrot: { name: 'Carrot cushion', price: 45 },
  lamp: { name: 'Star lamp', price: 60 },
  bed: { name: 'Rabbit bed', price: 90 },
};
function buildPlant() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.6, 20), mat(0xd98c5f), 0, 0.3, 0));
  for (let i = 0; i < 6; i++) { const l = mesh(new THREE.SphereGeometry(0.28, 12, 10), mat(0x4caf50), Math.cos(i) * 0.25, 0.8 + (i % 3) * 0.2, Math.sin(i) * 0.25); l.scale.set(1, 1.4, 0.6); g.add(l); }
  return g;
}
function buildBasket(full = true) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.5, 0.4, 0.45, 20, 1, true), mat(0xc08552, { side: THREE.DoubleSide }), 0, 0.23, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 20), mat(0xa86f3f), 0, 0.02, 0));
  const handle = mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 24, Math.PI), mat(0xa86f3f), 0, 0.45, 0); g.add(handle);
  if (full) [[-0.15, 0], [0.18, 0.08], [0, -0.18]].forEach(([x, z]) => { const c = buildCabbage(); c.scale.setScalar(0.6); c.position.set(x, 0.25, z); g.add(c); });
  return g;
}
function buildLamp() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.35, 0.08, 16), mat(0x6b4226), 0, 0.04, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 8), mat(0x6b4226), 0, 0.8, 0));
  const s = buildStar(); s.material = mat(0xfff2a8, { emissive: 0xffd23f, emissiveIntensity: 0.8 }); s.position.set(0, 1.75, -0.06); g.add(s);
  return g;
}
function buildCarrot() {
  const g = new THREE.Group();
  const c = mesh(new THREE.ConeGeometry(0.35, 1.3, 16), mat(0xff8c42), 0, 0.3, 0); c.rotation.z = Math.PI / 2; g.add(c);
  [-0.2, 0, 0.2].forEach((a) => { const l = mesh(new THREE.ConeGeometry(0.08, 0.5, 6), mat(0x4caf50), 0.75, 0.35 + a * 0.5, a, false); l.rotation.z = -Math.PI / 2 + a; g.add(l); });
  return g;
}
function buildBed() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.9, 0.95, 0.35, 28), mat(0x8fb8ff), 0, 0.18, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 28), mat(0xfff4fa), 0, 0.37, 0, false));
  return g;
}
function buildFrame(text) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(1.3, 1.0, 0.08), mat(0xf2c14e), 0, 0, 0, false));
  const c = document.createElement('canvas'); c.width = 260; c.height = 200; const x = c.getContext('2d');
  x.fillStyle = '#d8f1ff'; x.fillRect(0, 0, 260, 200); x.fillStyle = '#8fd16a'; x.fillRect(0, 140, 260, 60);
  x.font = '64px "PingFang TC","Heiti TC",sans-serif'; x.fillStyle = '#2d1b4e'; x.textAlign = 'center'; x.fillText(text, 130, 90);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  g.add(mesh(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshBasicMaterial({ map: t }), 0, 0, 0.05, false));
  return g;
}
const DECOR_SPOTS = {
  basket: [-3.4, 0, 0.6], ball: [3.4, 0, 0.5], plant: [-4, 0, -4], lamp: [4.2, 0, -1.3], carrot: [-3.2, 0, 2.6], bed: [3.0, 0, 2.6],
};
function placeDecor(g) {
  S.items.forEach((id) => {
    let o;
    if (id === 'photo') { o = buildFrame('你好'); o.position.set(-1.6, 2.9, -4.82); }
    else if (id === 'star') { o = buildStar(); o.position.set(0, 4.3, -4.8); }
    else {
      o = { basket: buildBasket, ball: () => buildBall(), plant: buildPlant, lamp: buildLamp, carrot: buildCarrot, bed: buildBed }[id];
      if (!o) return; o = o(); const p = DECOR_SPOTS[id]; o.position.set(p[0], p[1], p[2]);
    }
    g.add(o);
  });
}

// ---------- Room shell ----------
function room({ wall, wall2, floor, wood, sky }) {
  const g = new THREE.Group();
  const fl = mesh(new THREE.BoxGeometry(10, 0.3, 10), mat(floor), 0, -0.15, 0, false); fl.userData.ground = true; g.add(fl);
  g.add(mesh(new THREE.BoxGeometry(10, 5, 0.3), mat(wall), 0, 2.5, -5, false));
  g.add(mesh(new THREE.BoxGeometry(0.3, 5, 10), mat(wall2), -5, 2.5, 0, false));
  g.add(mesh(new THREE.BoxGeometry(0.3, 5, 10), mat(wall2), 5, 2.5, 0, false));
  g.add(mesh(new THREE.BoxGeometry(10, 0.3, 0.1), mat(wood), 0, 0.15, -4.8, false));
  const win = new THREE.Group();
  win.add(mesh(new THREE.BoxGeometry(2.6, 2, 0.1), mat(wood), 0, 0, 0, false));
  win.add(mesh(new THREE.PlaneGeometry(2.3, 1.7), new THREE.MeshBasicMaterial({ color: sky }), 0, 0, 0.06, false));
  win.add(mesh(new THREE.BoxGeometry(0.08, 1.7, 0.05), mat(wood), 0, 0, 0.1, false));
  win.add(mesh(new THREE.BoxGeometry(2.3, 0.08, 0.05), mat(wood), 0, 0, 0.1, false));
  win.position.set(1.6, 2.8, -4.82); g.add(win);
  return g;
}
function table(wood, w = 3.2) {
  const t = new THREE.Group();
  t.add(mesh(new THREE.BoxGeometry(w, 0.15, 1.2), mat(wood), 0, 1.1, 0));
  [[-w / 2 + 0.2, -0.45], [w / 2 - 0.2, -0.45], [-w / 2 + 0.2, 0.45], [w / 2 - 0.2, 0.45]].forEach(([x, z]) => t.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 10), mat(wood), x, 0.55, z)));
  return t;
}
const sign = (g, text, x, y, z, visible = true) => { const s = makeSign(text); s.position.set(x, y, z); s.visible = visible; g.add(s); return s; };
const pick = (g, obj, id) => { pickable(obj, id); g.add(obj); P.obj[id] = obj; obj.userData.home = obj.position.clone(); return obj; };

// ---------- Home ----------
function buildHome() {
  const st = STYLES[S.style];
  const g = room(st);
  g.add(mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.04, 48), mat(st.rug), 0.2, 0.02, 0.6, false));
  const shelf = new THREE.Group();
  shelf.add(mesh(new THREE.BoxGeometry(2, 0.12, 0.6), mat(st.wood), 0, 0, 0));
  [0xe86f6f, 0x6fa8e8, 0xf2c14e, 0x8bd17c].forEach((c, i) => shelf.add(mesh(new THREE.BoxGeometry(0.18, 0.6 - i * 0.06, 0.45), mat(c), -0.7 + i * 0.22, 0.33 - i * 0.03, 0)));
  shelf.position.set(-4.5, 2.2, -2); shelf.rotation.y = Math.PI / 2; g.add(shelf);
  const t = table(st.wood); t.position.set(2.6, 0, -3.2); g.add(t);
  P.bowl = buildBowl(); P.bowl.position.set(-1.8, 0, 1.2); g.add(P.bowl);
  P.tray = buildTray(); P.tray.position.set(1.7, 0, 1.4); g.add(P.tray);
  P.bowlSign = sign(g, '水', -1.8, 1.3, 1.2, false);
  P.traySign = sign(g, '吃', 1.7, 1.3, 1.4, false);
  [['cabbage', buildCabbage(), 1.6], ['ball', buildBall(0x5aa9e6), 2.6], ['cup', buildCup(), 3.6]].forEach(([id, o, x]) => { o.position.set(x, 1.18, -3.2); pick(g, o, id); });
  // a door sign for 家 (filled in at the end of the chapter)
  P.doorSign = sign(g, '家', -3.4, 4.0, -4.6, !!S.done.finale);
  placeDecor(g);
  return g;
}

// ---------- Market ----------
function buildMarket() {
  const g = room({ wall: 0xfff3d6, wall2: 0xffe9b8, floor: 0xd7c4a3, wood: 0xb07a4f, sky: 0xd8f1ff });
  const goods = { '菜': () => buildCabbage(), '水': () => buildBottle(), '球': () => buildBall(0xff8c42) };
  [['菜', -3], ['水', 0], ['球', 3]].forEach(([ch, x]) => {
    const s = new THREE.Group();
    s.add(mesh(new THREE.BoxGeometry(2.4, 2.4, 0.8), mat(0xd9a066), 0, 1.2, -0.1));
    [0.55, 1.45].forEach((y) => {
      s.add(mesh(new THREE.BoxGeometry(2.3, 0.08, 0.7), mat(0xf6e3c4), 0, y, 0.25, false));
      for (let i = 0; i < 3; i++) { const o = goods[ch](); o.scale.setScalar(0.85); o.position.set(-0.7 + i * 0.7, y + 0.04, 0.3); s.add(o); }
    });
    s.position.set(x, 0, -4.3);
    pick(g, s, 'shelf-' + ch);
    sign(g, ch, x, 3.1, -4.1);
  });
  const counter = new THREE.Group();
  counter.add(mesh(new THREE.BoxGeometry(1.1, 1.1, 2.6), mat(0xf25f5c), 0, 0.55, 0));
  counter.add(mesh(new THREE.BoxGeometry(1.3, 0.1, 2.8), mat(0xffffff), 0, 1.15, 0));
  counter.position.set(3.4, 0, 1); g.add(counter);
  const cat = buildAnimal({ color: 0xf2a65a, belly: 0xfff3e0, ears: 'cat', apron: 0x5aa9e6 });
  cat.position.set(4.3, 0.35, 0.6); cat.rotation.y = -1.1; g.add(cat); P.keeper = cat;
  P.coin = buildCoin(); P.coin.position.set(3.3, 1.22, 1.6); P.coin.visible = false; g.add(P.coin);
  P.basket = buildBasket(false); P.basket.position.set(-1.6, 0, 1.6); g.add(P.basket);
  P.basketVeg = buildBasket(true); P.basketVeg.position.copy(P.basket.position); P.basketVeg.visible = false; g.add(P.basketVeg);
  return g;
}

// ---------- Park ----------
function buildPark() {
  const g = new THREE.Group();
  const grass = mesh(new THREE.CircleGeometry(16, 40), mat(0x8fd16a), 0, 0, 0, false); grass.rotation.x = -Math.PI / 2; grass.userData.ground = true; g.add(grass);
  [[-6, -6], [6, -7], [-9, 0], [9, -1], [-3, -9], [3, -10], [-8, 6], [8, 6]].forEach(([x, z], i) => { const t = buildTree(1 + (i % 3) * 0.15); t.position.set(x, 0, z); g.add(t); });
  const pond = mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.05, 32), mat(0x7fd3ff, { roughness: 0.1 }), -3, 0.03, -2.5, false); pond.scale.z = 0.7; g.add(pond);
  P.pond = pond;
  const tree = buildTree(1.1); tree.position.set(3.4, 0, -2.6); pick(g, tree, 'tree');
  const bench = buildBench(); bench.position.set(-3.2, 0, 1.6); bench.rotation.y = 0.5; pick(g, bench, 'bench');
  const fl = buildFlowers(); fl.position.set(0.4, 0, -3.4); fl.scale.setScalar(1.6); pick(g, fl, 'flowers');
  const ball = buildBall(); ball.position.set(2.2, 0, 1.2); pick(g, ball, 'ball');
  P.pondSign = sign(g, '水', -3, 1.4, -2.5, false);
  return g;
}

// ---------- Friend's house ----------
function buildFriend() {
  const g = room({ wall: 0xd6e4ff, wall2: 0xc2d4fb, floor: 0xe8c48f, wood: 0x8d6e63, sky: 0xd8f1ff });
  g.add(mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.04, 48), mat(0xffe082), 0, 0.02, 0.4, false));
  const sofa = new THREE.Group();
  sofa.add(mesh(new THREE.BoxGeometry(3.2, 0.6, 1.2), mat(0x5b7bd5), 0, 0.5, 0));
  sofa.add(mesh(new THREE.BoxGeometry(3.2, 1.0, 0.3), mat(0x5b7bd5), 0, 1.0, -0.5));
  [-1.7, 1.7].forEach((x) => sofa.add(mesh(new THREE.BoxGeometry(0.3, 0.9, 1.2), mat(0x4a68c0), x, 0.6, 0)));
  sofa.position.set(-1.2, 0, -4); g.add(sofa);
  const t = table(0x8d6e63, 1.6); t.scale.set(1, 0.6, 1); t.position.set(2.8, 0, -2.4); g.add(t);
  const fox = buildAnimal({ color: 0xff8a50, belly: 0xffffff, ears: 'fox' });
  fox.position.set(1.4, 0, -1.6); fox.rotation.y = -0.4; g.add(fox); P.friend = fox;
  const pup = buildAnimal({ color: 0xc8a27a, belly: 0xfff3e0, ears: 'dog', size: 0.6 });
  pup.position.set(-2.4, 0, -0.6); pup.rotation.y = 0.6; g.add(pup); P.puppy = pup;
  P.card = buildFrame('你好'); P.card.scale.setScalar(0.5); P.card.rotation.x = -1.2; P.card.position.set(2.8, 0.75, -2.4); P.card.visible = false; g.add(P.card);
  return g;
}

// ---------- Coin booth (chapter 2: counting) ----------
function buildCoinbooth() {
  const g = room({ wall: 0xfff8e1, wall2: 0xffecb3, floor: 0xd7c4a3, wood: 0xb07a4f, sky: 0xd8f1ff });
  const t = table(0xb07a4f, 6.4); t.scale.z = 1.4; t.position.set(0, 0, -1.9); g.add(t);
  const keeper = buildAnimal({ color: 0xc8a27a, belly: 0xfff3e0, ears: 'dog', apron: 0xf2c14e });
  keeper.position.set(-1.2, 0, -3.6); keeper.rotation.y = 0; keeper.rotation.y = 0.5; g.add(keeper); P.keeper = keeper;
  const jar = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.8, 20, 1, true), mat(0xbfe9ff, { transparent: true, opacity: 0.5, side: THREE.DoubleSide }), 2.4, 0, 1.4);
  jar.position.y = 0.4; g.add(jar); P.jar = jar;
  return g;
}
// Stacks of coins on the table, one per number; tap id 'stack-N'.
export function addStacks(nums) {
  const g = P.root, order = [...nums].sort(() => Math.random() - 0.5);
  order.forEach((n, i) => {
    const s = new THREE.Group();
    // coins laid flat in rows of 3, so she can count them
    for (let k = 0; k < n; k++) { const c = buildCoin(); c.scale.set(0.5, 1, 0.5); c.position.set(((k % 3) - 1) * 0.33, 0, Math.floor(k / 3) * 0.33 - 0.4); s.add(c); }
    s.add(mesh(new THREE.BoxGeometry(1.05, 0.03, 1.45), mat(0xffffff), 0, -0.01, 0.05, false));
    s.position.set(-2.4 + i * 1.2, 1.2, -1.9);
    pick(g, s, 'stack-' + n);
  });
}

// ---------- Grandparents' house (chapter 3: family) ----------
function buildGrandma() {
  const g = room({ wall: 0xf3e5f5, wall2: 0xe1bee7, floor: 0xa8714a, wood: 0x6b4226, sky: 0xd8f1ff });
  g.add(mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.04, 48), mat(0xd9534f), 0, 0.02, 0.4, false));
  const gp = buildAnimal({ color: 0xbdbdbd, belly: 0xffffff, ears: 'dog' }); gp.position.set(-2.6, 0, -2.6); gp.rotation.y = 0.5; g.add(gp);
  const gm = buildAnimal({ color: 0xeeeeee, belly: 0xffffff, ears: 'cat', apron: 0x8e5a9b }); gm.position.set(2.6, 0, -2.6); gm.rotation.y = -0.5; g.add(gm);
  P.friend = gm; P.puppy = gp;
  const pl = buildPlant(); pl.position.set(-4, 0, -4); g.add(pl);
  return g;
}
// ---------- School (chapter 4) ----------
function buildSchool() {
  const g = room({ wall: 0xfff3c4, wall2: 0xffe9a8, floor: 0xc9a27a, wood: 0x8d6e63, sky: 0xd8f1ff });
  g.add(mesh(new THREE.BoxGeometry(7, 2.2, 0.1), mat(0x2f5d4a), 0, 3.0, -4.8, false));
  g.add(mesh(new THREE.BoxGeometry(7.2, 0.12, 0.2), mat(0x8d6e63), 0, 1.85, -4.75, false));
  [[-2.4, -0.6], [0, -0.6], [2.4, -0.6], [-2.4, 2.0], [2.4, 2.0]].forEach(([x, z]) => { const d = table(0xd9a066, 1.6); d.scale.set(1, 0.6, 0.7); d.position.set(x, 0, z); g.add(d); });
  const teacher = buildAnimal({ color: 0x8d6e63, belly: 0xffe0b2, ears: 'cat', apron: 0x3b6fb6 });
  teacher.position.set(-4, 0, -3.4); teacher.rotation.y = 0.6; g.add(teacher); P.friend = teacher;
  return g;
}
// Character signs on the back wall (or blackboard); tap id 'sign-字'.
export function addSigns(chars, y = P.id === 'grandma' ? 4.2 : 3.0) {
  const g = P.root, order = [...chars].sort(() => Math.random() - 0.5);
  order.forEach((ch, i) => { const s = makePlate(ch, 0.9); s.position.set(-2.6 + i * 1.3, y, -4.7); pick(g, s, 'sign-' + ch); });
}

const BUILD = { home: buildHome, market: buildMarket, park: buildPark, friend: buildFriend, coinbooth: buildCoinbooth, grandma: buildGrandma, school: buildSchool };
const SKY = { home: () => STYLES[S.style].sky, park: () => 0xbfe6ff };

// Build a place and put the rabbit in it.
export function enterPlace(id) {
  for (const k of Object.keys(P)) delete P[k];
  P.id = id; P.obj = {}; P.onPick = null;
  const g = BUILD[id]();
  P.root = g;
  setRoot(g, id, (SKY[id] || (() => 0xd8f1ff))());
  pet.obj.position.set(0, 0, 1.6); pet.obj.rotation.set(0, 0, 0); pet.walking = false;
  g.add(pet.obj);
  cam.target.set(0, 1, -0.5);
  setCam({ follow: null, yaw: 0, dist: 10, height: 4.2, clamp: 0.7 });
  snapCamera();
  input.onTap = (pid) => {
    if (pid === 'rabbit') { hop(); return; }
    if (pid && P.onPick) P.onPick(pid);
  };
  return g;
}

// ---------- Little animations the missions use ----------
export function wiggle(o) {
  const h = o.userData.home || o.position.clone();
  return tween(400, (t) => { o.position.x = h.x + Math.sin(t * Math.PI * 6) * 0.08 * (1 - t); });
}
export async function hopTo(x, z, ms = 700) {
  const r = pet.obj, fx = r.position.x, fz = r.position.z;
  r.rotation.y = Math.atan2(x - fx, z - fz);
  pet.walking = true;
  await tween(ms, (t) => { const e = ease(t); r.position.x = fx + (x - fx) * e; r.position.z = fz + (z - fz) * e; });
  pet.walking = false;
}
export async function flyTo(o, to, ms = 900, arc = 1.5) {
  const from = o.position.clone();
  await tween(ms, (t) => { o.position.lerpVectors(from, to, ease(t)); o.position.y += Math.sin(t * Math.PI) * arc; });
}
export function hearts(o, y = 1.8) { burstHearts(o.position.clone().add(new THREE.Vector3(0, y, 0))); }
export { THREE };
