// The town: ground, paths, four places, walking the rabbit with a joystick or by tapping.
import { THREE, mat, mesh, makeSign, setRoot, setCam, snapCamera, input, onFrame, cam, camera } from './scene.js';
import { S, STYLES } from './state.js';
import { buildHouse, buildShop, buildTree, buildBench, buildFlowers, buildBall, pet } from './models.js';
import { $, isOpen } from './ui.js';

// Each place: where its door is, which way it faces, its sign.
export const PLACES = {
  home:   { name: 'Home', sign: '家', x: 0, z: -14, face: 0 },
  market: { name: 'Market', sign: '買', x: -15, z: 2, face: Math.PI / 2 },
  park:   { name: 'Park', sign: '玩', x: 15, z: 2, face: -Math.PI / 2 },
  friend: { name: "Friend's house", sign: '好', x: 0, z: 17, face: Math.PI },
  coinbooth: { name: 'Coin booth', sign: '一二三', x: -8, z: 11, face: Math.PI / 2 },
  grandma: { name: "Grandparents' house", sign: '爺奶', x: -15, z: -13, face: 0 },
  school: { name: 'School', sign: '學校', x: 15, z: -13, face: 0 },
};
const ACTION = { home: 'Go into your home', market: 'Go into the market', park: 'Go into the park', friend: "Go into your friend's house",
  coinbooth: 'Go into the coin booth', grandma: "Go into Grandma and Grandpa's house", school: 'Go into the school' };
const doorPos = (p) => new THREE.Vector3(p.x + Math.sin(p.face) * 3.6, 0, p.z + Math.cos(p.face) * 3.6);

const colliders = []; // {x, z, hw, hd} boxes and {x, z, r} circles
let town = null, marker = null;
export const walk = { target: null, joy: { x: 0, y: 0, on: false }, near: null, onEnter: null, next: null };

function buildTown() {
  const st = STYLES[S.style];
  const g = new THREE.Group();
  colliders.length = 0;
  const ground = mesh(new THREE.CircleGeometry(40, 48), mat(0x8fd16a), 0, 0, 0, false); ground.rotation.x = -Math.PI / 2; ground.userData.ground = true; g.add(ground);
  const path = mat(0xf1dfb6);
  const strip = (x, z, w, d) => { const p = mesh(new THREE.BoxGeometry(w, 0.04, d), path, x, 0.02, z, false); p.userData.ground = true; g.add(p); };
  strip(0, 1.5, 3, 31); strip(0, 2, 27, 3); strip(0, -7.6, 33, 2.6); strip(-15, -8.6, 2.6, 2.4); strip(15, -8.6, 2.6, 2.4); strip(-2.4, 11, 4.4, 2.6);
  const plaza = mesh(new THREE.CylinderGeometry(4, 4, 0.05, 32), path, 0, 0.03, 2, false); plaza.userData.ground = true; g.add(plaza);
  // fountain in the middle
  g.add(mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.6, 24), mat(0xcfd8dc), 0, 0.3, 2));
  g.add(mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.05, 24), mat(0x7fd3ff, { roughness: 0.1 }), 0, 0.6, 2, false));
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.4, 12), mat(0xcfd8dc), 0, 1, 2));
  colliders.push({ x: 0, z: 2, r: 1.7 });

  const place = (id, obj, w, d, signY = 3.1) => {
    const p = PLACES[id];
    obj.position.set(p.x, 0, p.z); obj.rotation.y = p.face; g.add(obj);
    const sign = makeSign(p.sign, 1.1); sign.position.set(0, signY, d / 2 + 1.3); obj.add(sign);
    const rot = Math.abs(Math.sin(p.face)) > 0.5;
    colliders.push({ x: p.x, z: p.z, hw: (rot ? d : w) / 2 + 0.2, hd: (rot ? w : d) / 2 + 0.2 });
  };
  place('home', buildHouse({ wall: st.wall, roof: st.roof }), 6, 5);
  place('market', buildShop({ wall: 0xfff3d6 }), 6, 5, 4.4);
  place('friend', buildHouse({ wall: 0xffe0b2, roof: 0x5b7bd5 }), 6, 5);
  place('coinbooth', buildShop({ wall: 0xfff8e1 }), 6, 5, 4.4);
  place('grandma', buildHouse({ wall: 0xf3e5f5, roof: 0x8e5a9b }), 6, 5);
  const school = buildHouse({ w: 8, wall: 0xffe9a8, roof: 0x3b6fb6 });
  school.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 3, 8), mat(0x888888), 3.4, 6.4, 0));
  school.add(mesh(new THREE.BoxGeometry(1, 0.6, 0.05), mat(0xf25f5c), 3.9, 7.6, 0));
  place('school', school, 8, 5);
  // park: an open lawn with a low fence, trees, bench, flowers, ball
  const park = new THREE.Group(); const P = PLACES.park; park.position.set(P.x, 0, P.z);
  const lawn = mesh(new THREE.CylinderGeometry(5.5, 5.5, 0.04, 40), mat(0x6cc24a), 0, 0.03, 0, false); lawn.userData.ground = true; park.add(lawn);
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * Math.PI * 2; if (Math.abs(a - Math.PI) < 0.45) continue; // gap for the entrance (west side)
    park.add(mesh(new THREE.BoxGeometry(0.15, 0.7, 0.15), mat(0xffffff), Math.cos(a) * 5.6, 0.35, Math.sin(a) * 5.6));
  }
  [[2.5, -2.5], [-1, -3.5], [3, 2.5]].forEach(([x, z]) => { const t = buildTree(1.1); t.position.set(x, 0, z); park.add(t); colliders.push({ x: P.x + x, z: P.z + z, r: 0.7 }); });
  const bench = buildBench(); bench.position.set(0.5, 0, 3.6); bench.rotation.y = Math.PI; park.add(bench);
  const fl = buildFlowers(); fl.position.set(-2.5, 0, 2.5); park.add(fl);
  const ball = buildBall(); ball.position.set(-1, 0, -0.5); park.add(ball);
  const post = mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 8), mat(0xb07a4f), -5.9, 1.3, 1.4); park.add(post);
  const sign = makeSign(P.sign, 1.1); sign.position.set(-5.9, 3.1, 1.4); park.add(sign);
  g.add(park);
  // scenery trees and bushes around the edge
  [[-7, -12], [7, -12], [-24, -6], [24, -6], [-21, 12], [21, 13], [-9, 22], [10, 21], [-27, 2], [27, 1], [7, -4], [-24, -18], [24, -18]].forEach(([x, z], i) => {
    const t = buildTree(0.9 + (i % 3) * 0.2); t.position.set(x, 0, z); g.add(t); colliders.push({ x, z, r: 0.8 });
  });
  // quest marker: a bouncing arrow
  marker = new THREE.Group();
  const cone = mesh(new THREE.ConeGeometry(0.45, 0.9, 4), mat(0xffd23f, { emissive: 0x806000 }), 0, 0, 0, false); cone.rotation.x = Math.PI; marker.add(cone);
  const ring = mesh(new THREE.TorusGeometry(1.2, 0.08, 8, 40), mat(0xffd23f, { emissive: 0x806000 }), 0, -3.4, 0, false); ring.rotation.x = Math.PI / 2; marker.add(ring);
  g.add(marker);
  return g;
}

function collide(p) {
  const R = 0.6;
  for (const c of colliders) {
    if (c.r) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + R;
      if (d < m && d > 0.0001) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; }
    } else {
      const dx = p.x - c.x, dz = p.z - c.z, ox = c.hw + R - Math.abs(dx), oz = c.hd + R - Math.abs(dz);
      if (ox > 0 && oz > 0) { if (ox < oz) p.x += Math.sign(dx) * ox; else p.z += Math.sign(dz) * oz; }
    }
  }
  const d = Math.hypot(p.x, p.z); if (d > 34) { p.x *= 34 / d; p.z *= 34 / d; }
}

function step(dt, now) {
  if (!town || !pet.obj || pet.obj.parent !== town) return;
  const r = pet.obj;
  let mx = 0, mz = 0;
  const j = walk.joy;
  if (j.on && (Math.abs(j.x) > 0.1 || Math.abs(j.y) > 0.1)) {
    walk.target = null;
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    mx = rx * j.x + fx * -j.y; mz = rz * j.x + fz * -j.y;
  } else if (walk.target) {
    const dx = walk.target.x - r.position.x, dz = walk.target.z - r.position.z, d = Math.hypot(dx, dz);
    if (d < 0.3) walk.target = null; else { mx = dx / d; mz = dz / d; }
  }
  const len = Math.hypot(mx, mz);
  pet.walking = len > 0.05 && !isOpen();
  if (pet.walking) {
    const sp = 5.5 * Math.min(1, len);
    r.position.x += mx / len * sp * dt; r.position.z += mz / len * sp * dt;
    collide(r.position);
    const want = Math.atan2(mx, mz);
    let dr = want - r.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); r.rotation.y += dr * Math.min(1, dt * 10);
  }
  // marker bounce over the next place
  const nx = walk.next && PLACES[walk.next];
  marker.visible = !!nx;
  if (nx) { const d = doorPos(nx); marker.position.set(d.x, 3.6 + Math.sin(now / 300) * 0.3, d.z); marker.rotation.y += dt * 2; }
  // arrow at the screen edge when the next place is out of view
  const arrow = $('arrow');
  if (nx) {
    const v = marker.position.clone().project(camera);
    const behind = v.z > 1;
    if (!behind && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.92) arrow.hidden = true;
    else {
      let x = behind ? -v.x : v.x, y = behind ? -v.y : v.y;
      const k = 0.85 / Math.max(Math.abs(x), Math.abs(y), 0.001); x *= k; y *= k;
      arrow.hidden = false;
      arrow.style.left = ((x + 1) / 2 * innerWidth) + 'px'; arrow.style.top = ((1 - y) / 2 * innerHeight) + 'px';
      arrow.style.transform = `translate(-50%,-50%) rotate(${Math.atan2(-y, x)}rad)`;
    }
  } else arrow.hidden = true;
  // near a door?
  let near = null;
  for (const id in PLACES) { const d = doorPos(PLACES[id]); if (Math.hypot(d.x - r.position.x, d.z - r.position.z) < 2.6) near = id; }
  if (near !== walk.near) {
    walk.near = near;
    const a = $('action');
    if (near) { a.hidden = false; a.textContent = ACTION[near]; }
    else a.hidden = true;
  }
}
onFrame.add(step);

$('action').onclick = () => { if (walk.near && walk.onEnter) { const id = walk.near; $('action').hidden = true; walk.near = null; walk.onEnter(id); } };

// Joystick
const joy = $('joy'), knob = $('knob');
let jid = null;
joy.addEventListener('pointerdown', (e) => { jid = e.pointerId; joy.setPointerCapture(jid); walk.joy.on = true; moveJoy(e); });
joy.addEventListener('pointermove', (e) => { if (e.pointerId === jid) moveJoy(e); });
const endJoy = (e) => { if (e.pointerId !== jid) return; jid = null; walk.joy = { x: 0, y: 0, on: false }; knob.style.transform = ''; };
joy.addEventListener('pointerup', endJoy); joy.addEventListener('pointercancel', endJoy);
function moveJoy(e) {
  const b = joy.getBoundingClientRect(), R = b.width / 2;
  let x = (e.clientX - b.left - R) / R, y = (e.clientY - b.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  walk.joy.x = x; walk.joy.y = y; knob.style.transform = `translate(${x * R * 0.55}px, ${y * R * 0.55}px)`;
}

// Enter the town, standing outside `from` (a place id) or at home.
export function enterTown(from) {
  town = buildTown();
  setRoot(town, 'town', STYLES[S.style].sky);
  const p = PLACES[from || 'home'], d = doorPos(p);
  pet.obj.position.set(d.x + Math.sin(p.face) * 1.2, 0, d.z + Math.cos(p.face) * 1.2);
  pet.obj.rotation.set(0, p.face, 0);
  town.add(pet.obj);
  setCam({ follow: pet.obj, dist: 11, height: 8, clamp: 0, yaw: p.face }); // look at the place she just left
  snapCamera();
  input.onTap = (id, ground) => { if (id === 'rabbit') return; if (ground) walk.target = ground.clone(); };
  joy.hidden = false;
  walk.near = undefined;
}
export function leaveTown() { $('arrow').hidden = true; joy.hidden = true; $('action').hidden = true; walk.target = null; pet.walking = false; }
