// Original low-poly models built from simple shapes.
import { THREE, mat, mesh, pickable } from './scene.js';
import { S, FURS } from './state.js';

export function buildRabbit() {
  const fur = mat(FURS[S.fur].c, { roughness: 1 });
  const pink = mat(0xffa3b5), dark = mat(0x222222, { roughness: 0.3 });
  const r = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.7, 28, 20), fur, 0, 0.62, 0); body.scale.set(1, 0.85, 1.15); r.add(body);
  const head = new THREE.Group(); head.position.set(0, 1.25, 0.55); r.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.5, 28, 20), fur));
  r.userData.ears = [];
  [-1, 1].forEach((s) => {
    const ear = new THREE.Group(); ear.position.set(0.2 * s, 0.35, -0.05); ear.rotation.z = -0.18 * s; ear.rotation.x = -0.15;
    const outer = mesh(new THREE.CapsuleGeometry(0.13, 0.65, 6, 12), fur, 0, 0.45, 0); outer.scale.z = 0.55; ear.add(outer);
    const inner = mesh(new THREE.CapsuleGeometry(0.08, 0.5, 6, 12), pink, 0, 0.45, 0.05, false); inner.scale.z = 0.3; ear.add(inner);
    head.add(ear); r.userData.ears.push(ear);
    head.add(mesh(new THREE.SphereGeometry(0.075, 12, 10), dark, 0.2 * s, 0.08, 0.43, false));
    head.add(mesh(new THREE.SphereGeometry(0.025, 8, 6), mat(0xffffff), 0.2 * s + 0.025, 0.11, 0.5, false));
    head.add(mesh(new THREE.SphereGeometry(0.09, 12, 10), mat(0xffc2cf), 0.28 * s, -0.1, 0.36, false));
    const paw = mesh(new THREE.SphereGeometry(0.2, 14, 10), fur, 0.3 * s, 0.12, 0.55); paw.scale.set(1, 0.6, 1.5); r.add(paw);
    const leg = mesh(new THREE.SphereGeometry(0.22, 14, 10), fur, 0.5 * s, 0.25, -0.35); leg.scale.set(0.8, 0.8, 1.6); r.add(leg);
  });
  head.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), pink, 0, -0.02, 0.5, false));
  r.add(mesh(new THREE.SphereGeometry(0.22, 14, 10), mat(0xffffff, { roughness: 1 }), 0, 0.6, -0.85));
  r.userData.head = head;
  r.userData.keep = true;
  return pickable(r, 'rabbit');
}

// Rabbit idle and walking animation state.
export const pet = { obj: null, hopUntil: 0, eating: false, walking: false, nextHop: 3000 };
export function hop() { pet.hopUntil = performance.now() + 600; }
export function animatePet(dt, now) {
  const r = pet.obj; if (!r) return;
  const h = pet.hopUntil - now;
  let y = h > 0 ? Math.sin((1 - h / 600) * Math.PI) * 0.6 : 0;
  if (pet.walking) y = Math.abs(Math.sin(now / 110)) * 0.25;
  r.position.y = y;
  const breathe = 1 + Math.sin(now / 400) * 0.02; r.scale.set(1, breathe, 1);
  r.userData.ears.forEach((e, i) => { e.rotation.x = -0.15 + Math.sin(now / 700 + i) * 0.08 - (pet.walking ? 0.25 : 0); });
  r.userData.head.rotation.x = pet.eating ? 0.35 + Math.sin(now / 90) * 0.12 : Math.sin(now / 1500) * 0.05;
  if (now > pet.nextHop && !pet.eating && !pet.walking) { hop(); pet.nextHop = now + 4000 + Math.random() * 4000; }
}

// Other animals: shopkeeper cat, friend fox, friend's puppy.
export function buildAnimal({ color, belly = 0xffffff, ears = 'cat', size = 1, apron = null }) {
  const g = new THREE.Group();
  const c = mat(color, { roughness: 1 }), dark = mat(0x222222, { roughness: 0.3 });
  const body = mesh(new THREE.SphereGeometry(0.6, 24, 18), c, 0, 0.7, 0); body.scale.set(1, 1.15, 0.9); g.add(body);
  g.add(mesh(new THREE.SphereGeometry(0.4, 20, 14), mat(belly), 0, 0.65, 0.3, false)).children;
  if (apron) { const a = mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.5, 24, 1, true), mat(apron, { side: THREE.DoubleSide }), 0, 0.55, 0); g.add(a); }
  const head = new THREE.Group(); head.position.set(0, 1.55, 0.05); g.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.48, 24, 18), c));
  [-1, 1].forEach((s) => {
    if (ears === 'cat' || ears === 'fox') {
      const e = mesh(new THREE.ConeGeometry(0.16, ears === 'fox' ? 0.45 : 0.32, 4), c, 0.28 * s, 0.42, 0); e.rotation.z = -0.3 * s; head.add(e);
    } else {
      const e = mesh(new THREE.SphereGeometry(0.17, 12, 10), c, 0.42 * s, 0.05, -0.05); e.scale.set(0.6, 1.4, 0.8); e.rotation.z = 0.4 * s; head.add(e);
    }
    head.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), dark, 0.18 * s, 0.08, 0.42, false));
    head.add(mesh(new THREE.SphereGeometry(0.08, 10, 8), mat(0xffc2cf), 0.27 * s, -0.08, 0.36, false));
  });
  const snout = mesh(new THREE.SphereGeometry(0.18, 14, 10), mat(belly), 0, -0.1, 0.4, false); snout.scale.set(1, 0.7, 0.8); head.add(snout);
  head.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), dark, 0, -0.04, 0.55, false));
  g.scale.setScalar(size);
  g.userData.head = head;
  return g;
}

// ---------- Props ----------
export function buildBowl() {
  const g = new THREE.Group();
  const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(0.35 + 0.25 * Math.sin(t * Math.PI / 2), t * 0.35)); }
  g.add(mesh(new THREE.LatheGeometry(pts, 32), mat(0x5aa9e6, { side: THREE.DoubleSide, roughness: 0.4 })));
  g.add(mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 32), mat(0x5aa9e6), 0, 0.01, 0));
  const water = mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.22, 32), mat(0x7fd3ff, { transparent: true, opacity: 0.85, roughness: 0.1 }), 0, 0.12, 0, false);
  water.scale.set(1, 0.001, 1); water.visible = false; g.add(water);
  g.userData.water = water;
  return g;
}
export function buildCabbage() {
  const g = new THREE.Group();
  const greens = [0x7ccf63, 0x9be07f, 0x5fb34b];
  g.add(mesh(new THREE.SphereGeometry(0.32, 18, 14), mat(0xc8f0a8), 0, 0.3, 0));
  for (let i = 0; i < 7; i++) { const l = mesh(new THREE.SphereGeometry(0.3, 14, 10), mat(greens[i % 3]), Math.cos(i * 0.9) * 0.18, 0.25 + (i % 2) * 0.08, Math.sin(i * 0.9) * 0.18); l.scale.set(1, 0.75, 0.45); l.rotation.y = i * 0.9; g.add(l); }
  return g;
}
export function buildBall(color = 0xf25f5c) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(0.3, 24, 16), mat(color, { roughness: 0.5 }), 0, 0.3, 0));
  const band = mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 32), mat(0xffe066), 0, 0.3, 0); band.rotation.x = Math.PI / 2; g.add(band);
  return g;
}
export function buildCup() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.42, 24), mat(0xffffff, { roughness: 0.3 }), 0, 0.21, 0));
  g.add(mesh(new THREE.TorusGeometry(0.12, 0.035, 8, 20), mat(0xffffff), 0.27, 0.24, 0));
  return g;
}
export function buildBottle() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.5, 16), mat(0x7fd3ff, { transparent: true, opacity: 0.8, roughness: 0.1 }), 0, 0.25, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 12), mat(0x2b7bd6), 0, 0.55, 0));
  return g;
}
export function buildCoin() {
  const c = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 32), mat(0xf2c14e, { metalness: 0.6, roughness: 0.3 }), 0, 0.03, 0);
  return c;
}
export function buildTray() { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.6, 0.55, 0.08, 32), mat(0xffd27f), 0, 0.04, 0)); return g; }
export function buildTree(scale = 1) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.6, 10), mat(0x8b5a3c), 0, 0.8, 0));
  [[0, 2.1, 0, 1.0], [0.5, 1.8, 0.2, 0.7], [-0.45, 1.85, -0.1, 0.75], [0, 2.7, 0, 0.7]].forEach(([x, y, z, r]) => g.add(mesh(new THREE.IcosahedronGeometry(r, 1), mat(0x4caf50, { flatShading: true }), x, y, z)));
  g.scale.setScalar(scale);
  return g;
}
export function buildBench() {
  const g = new THREE.Group(), w = mat(0xb07a4f);
  g.add(mesh(new THREE.BoxGeometry(2, 0.12, 0.6), w, 0, 0.5, 0));
  g.add(mesh(new THREE.BoxGeometry(2, 0.5, 0.1), w, 0, 0.85, -0.28));
  [-0.85, 0.85].forEach((x) => g.add(mesh(new THREE.BoxGeometry(0.1, 0.5, 0.5), mat(0x555555), x, 0.25, 0)));
  return g;
}
export function buildFlowers() {
  const g = new THREE.Group();
  [0xff6b9a, 0xffd23f, 0xb388ff, 0xff8c42].forEach((c, i) => {
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6), mat(0x4caf50), i * 0.25 - 0.4, 0.2, (i % 2) * 0.2));
    g.add(mesh(new THREE.SphereGeometry(0.12, 10, 8), mat(c), i * 0.25 - 0.4, 0.42, (i % 2) * 0.2));
  });
  return g;
}
export function buildStar() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.18 : 0.42, a = i / 10 * Math.PI * 2 + Math.PI / 2; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? shape.lineTo(x, y) : shape.moveTo(x, y); }
  return mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }), mat(0xffd23f, { metalness: 0.5, roughness: 0.3 }));
}

// A simple house: walls, pyramid roof, door, windows. Door faces +z.
export function buildHouse({ w = 6, d = 5, h = 3.4, wall, roof, door = 0x6b4226 }) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(w, h, d), mat(wall), 0, h / 2, 0));
  const rf = mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.4, 2.2, 4), mat(roof, { flatShading: true }), 0, h + 1.1, 0);
  rf.rotation.y = Math.PI / 4; rf.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d)); g.add(rf);
  g.add(mesh(new THREE.BoxGeometry(1.3, 2.1, 0.12), mat(door), 0, 1.05, d / 2 + 0.02));
  g.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(0xf2c14e), 0.4, 1.05, d / 2 + 0.1, false));
  [-1, 1].forEach((s) => g.add(mesh(new THREE.BoxGeometry(1.1, 0.9, 0.08), mat(0xd8f1ff, { roughness: 0.2 }), s * (w / 2 - 1.2), 2, d / 2 + 0.02, false)));
  return g;
}
export function buildShop({ w = 6, d = 5, h = 3.4, wall }) {
  const g = buildHouse({ w, d, h, wall, roof: 0xf25f5c });
  for (let i = 0; i < 6; i++) {
    const a = mesh(new THREE.BoxGeometry(w / 6, 0.12, 1.4), mat(i % 2 ? 0xffffff : 0xf25f5c), -w / 2 + w / 12 + i * w / 6, h - 0.2, d / 2 + 0.6);
    a.rotation.x = 0.35; g.add(a);
  }
  [-1.9, 1.9].forEach((x, i) => {
    const crate = mesh(new THREE.BoxGeometry(1, 0.6, 0.7), mat(0xc08552), x, 0.3, d / 2 + 0.8); g.add(crate);
    const veg = i ? buildCabbage() : buildBall(0xff8c42); veg.position.set(x, 0.55, d / 2 + 0.8); veg.scale.setScalar(0.8); g.add(veg);
  });
  return g;
}
