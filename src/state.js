// Game data and the save file (kept only on this iPad).
export const VERSION = '1.1';

// Chapter 1: the 10 characters. hint = link to the Cantonese she already knows.
export const CHARS = {
  '水': { py: 'shuǐ', en: 'water', hint: 'Cantonese: seoi2. The same 水 you already say at home, now with a Putonghua sound.' },
  '菜': { py: 'cài', en: 'vegetables', hint: 'Cantonese: coi3, like in 白菜. In Putonghua it falls: cài.' },
  '吃': { py: 'chī', en: 'eat', hint: 'In Cantonese you say 食 (sik6). In Putonghua, "eat" is 吃, a high flat chī.' },
  '買': { py: 'mǎi', en: 'buy', hint: 'Cantonese: maai5. Putonghua dips down and up: mǎi.' },
  '錢': { py: 'qián', en: 'money', hint: 'Cantonese: cin2. Putonghua starts with a "ch"-like q and rises: qián.' },
  '球': { py: 'qiú', en: 'ball', hint: 'Cantonese: kau4. In Putonghua it rises: qiú.' },
  '玩': { py: 'wán', en: 'play', hint: 'Cantonese: waan2. Putonghua rises: wán.' },
  '你': { py: 'nǐ', en: 'you', hint: 'Cantonese: nei5. Putonghua dips: nǐ.' },
  '好': { py: 'hǎo', en: 'good', hint: 'Cantonese: hou2. Putonghua dips: hǎo. 你好 = hello.' },
  '家': { py: 'jiā', en: 'home', hint: 'Cantonese: gaa1. Putonghua is high and flat: jiā.' },
};
export const ORDER = ['水', '菜', '吃', '買', '錢', '球', '玩', '你', '好', '家'];

export const STYLES = {
  meadow: { name: 'Meadow', wall: 0xbfe3c0, wall2: 0xa9d6ab, floor: 0xe8c48f, rug: 0xf6a6b2, wood: 0xb07a4f, roof: 0x3f8f52, accent: '#3f8f52', sky: 0xd8f1ff },
  candy: { name: 'Candy', wall: 0xffd1e3, wall2: 0xffbcd6, floor: 0xc9b6ff, rug: 0x8fd3ff, wood: 0xff9ec4, roof: 0xe0407f, accent: '#e0407f', sky: 0xfff0f7 },
  cosy: { name: 'Cosy', wall: 0xf2d9b5, wall2: 0xe6c79c, floor: 0xa8714a, rug: 0xd9534f, wood: 0x6b4226, roof: 0xa0522d, accent: '#a0522d', sky: 0xfde8c8 },
};
export const FURS = { snow: { name: 'Snow', c: 0xf7f4ef }, caramel: { name: 'Caramel', c: 0xd9a066 }, cloud: { name: 'Cloud', c: 0xa9a9b8 } };

const KEY = 'rabbit-game.v1';
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } }
export const S = Object.assign({ name: '', style: 'meadow', fur: 'snow', coins: 0, level: 1, missionsDone: 0, done: {}, items: [], chars: {} }, load() || {});
// Players from Phase 0 already did breakfast.
if (S.missionsDone > 0 && !S.done.home) { S.done.home = true; ['水', '菜', '吃'].forEach((c) => { S.chars[c] = S.chars[c] || {}; }); }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }

// Local date, e.g. 2026-12-17
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function recordSkill(ch, skill) {
  const c = (S.chars[ch] = S.chars[ch] || {});
  const days = (c[skill] = c[skill] || []);
  if (!days.includes(today())) days.push(today());
  save();
}
// Mastered = all four skills passed, on two different days.
export function mastered(ch) {
  const c = S.chars[ch]; if (!c) return false;
  const sk = ['read', 'write', 'listen', 'speak'];
  if (!sk.every((k) => c[k] && c[k].length)) return false;
  const days = new Set(sk.flatMap((k) => c[k]));
  return days.size >= 2;
}

// Test report for Dad. The activity list is kept on the iPad so it survives a reload.
const LOGKEY = 'rabbit-game.log';
let saved = []; try { saved = JSON.parse(localStorage.getItem(LOGKEY)) || []; } catch {}
export const report = { fps: 0, voice: 'not checked', log: saved };
const stamp = () => new Date().toTimeString().slice(0, 5);
export const note = (msg) => {
  report.log.push(stamp() + ' ' + msg); if (report.log.length > 40) report.log.shift();
  try { localStorage.setItem(LOGKEY, JSON.stringify(report.log)); } catch {}
};
note('game opened (v' + VERSION + ')');
