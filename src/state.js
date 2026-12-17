// Game data and the save file (kept only on this iPad).
export const VERSION = '2.1';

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
// Chapters 2 onwards: [character, pinyin, meaning, Cantonese, extra tip]
const TONE = { 1: 'is high and flat', 2: 'rises', 3: 'dips down and up', 4: 'falls' };
const toneOf = (py) => { const m = py.normalize('NFD').match(/[\u0304\u0301\u030c\u0300]/); return m ? { '\u0304': 1, '\u0301': 2, '\u030c': 3, '\u0300': 4 }[m[0]] : 0; };
[
  ['一', 'yī', 'one', 'jat1'], ['二', 'èr', 'two', 'ji6'], ['三', 'sān', 'three', 'saam1'], ['四', 'sì', 'four', 'sei3'], ['五', 'wǔ', 'five', 'ng5'],
  ['六', 'liù', 'six', 'luk6'], ['七', 'qī', 'seven', 'cat1'], ['八', 'bā', 'eight', 'baat3'], ['九', 'jiǔ', 'nine', 'gau2'], ['十', 'shí', 'ten', 'sap6'],
  ['爸', 'bà', 'dad', 'baa1', '爸爸 = dad, the same as in Cantonese.'], ['媽', 'mā', 'mum', 'maa1', '媽媽 = mum.'], ['哥', 'gē', 'older brother', 'go1', '哥哥 = older brother.'],
  ['姐', 'jiě', 'older sister', 'ze2', '姐姐 = older sister.'], ['弟', 'dì', 'younger brother', 'dai6', '弟弟 = younger brother.'],
  ['妹', 'mèi', 'younger sister', 'mui6', '妹妹 = younger sister.'], ['爺', 'yé', 'grandpa', 'je4', '爺爺 = grandpa (dad\'s dad).'],
  ['奶', 'nǎi', 'grandma', 'naai5', 'In Cantonese you say 嫲嫲 for dad\'s mum. In Putonghua it is 奶奶.'], ['人', 'rén', 'person', 'jan4'],
  ['他', 'tā', 'he, him', 'taa1', 'In Cantonese you say 佢 (keoi5). In Putonghua, "he" is 他.'],
  ['學', 'xué', 'study', 'hok6', '學校 = school, 學生 = student.'], ['校', 'xiào', 'school', 'haau6', '學校 = school.'], ['老', 'lǎo', 'old', 'lou5', '老師 = teacher.'],
  ['師', 'shī', 'teacher', 'si1', '老師 = teacher.'], ['生', 'shēng', 'student, born', 'saang1', '學生 = student.'],
  ['書', 'shū', 'book', 'syu1', '讀書 = read a book, study.'], ['字', 'zì', 'character, word', 'zi6', '寫字 = write characters.'],
  ['寫', 'xiě', 'write', 'se2', '寫字 = write characters.'], ['讀', 'dú', 'read', 'duk6', '讀書 = read a book.'], ['課', 'kè', 'lesson', 'fo3', '上課 = have a lesson.'],
].forEach(([ch, py, en, jp, tip]) => { CHARS[ch] = { py, en, hint: `Cantonese: ${jp}. Putonghua ${TONE[toneOf(py)] || ''}: ${py}.${tip ? ' ' + tip : ''}` }; });

export const CHAPTERS = [
  { n: 1, name: 'My town', chars: ['水', '菜', '吃', '買', '錢', '球', '玩', '你', '好', '家'] },
  { n: 2, name: 'Counting', chars: ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'] },
  { n: 3, name: 'Family', chars: ['爸', '媽', '哥', '姐', '弟', '妹', '爺', '奶', '人', '他'] },
  { n: 4, name: 'School', chars: ['學', '校', '老', '師', '生', '書', '字', '寫', '讀', '課'] },
];
export const ORDER = CHAPTERS.flatMap((c) => c.chars);

export const STYLES = {
  meadow: { name: 'Meadow', wall: 0xbfe3c0, wall2: 0xa9d6ab, floor: 0xe8c48f, rug: 0xf6a6b2, wood: 0xb07a4f, roof: 0x3f8f52, accent: '#3f8f52', sky: 0xd8f1ff },
  candy: { name: 'Candy', wall: 0xffd1e3, wall2: 0xffbcd6, floor: 0xc9b6ff, rug: 0x8fd3ff, wood: 0xff9ec4, roof: 0xe0407f, accent: '#e0407f', sky: 0xfff0f7 },
  cosy: { name: 'Cosy', wall: 0xf2d9b5, wall2: 0xe6c79c, floor: 0xa8714a, rug: 0xd9534f, wood: 0x6b4226, roof: 0xa0522d, accent: '#a0522d', sky: 0xfde8c8 },
};
export const FURS = { snow: { name: 'Snow', c: 0xf7f4ef }, caramel: { name: 'Caramel', c: 0xd9a066 }, cloud: { name: 'Cloud', c: 0xa9a9b8 } };

const KEY = 'rabbit-game.v1';
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } }
export const S = Object.assign({ name: '', style: 'meadow', fur: 'snow', coins: 0, level: 1, missionsDone: 0, done: {}, items: [], chars: {}, srs: {}, reviewed: '', speech: {}, play: {}, miss: {} }, load() || {});
S.srs = S.srs || {}; S.speech = S.speech || {}; S.play = S.play || {}; S.miss = S.miss || {};
export const miss = (ch) => { if (CHARS[ch]) { S.miss[ch] = (S.miss[ch] || 0) + 1; save(); } };
// Minutes played per day (counted while the game is on screen).
setInterval(() => { if (document.visibilityState === 'visible') { const d = today(); S.play[d] = (S.play[d] || 0) + 1; save(); } }, 60000);
// Players from Phase 0 already did breakfast.
for (const ch in S.chars) if (!S.srs[ch]) S.srs[ch] = { box: 0, due: '' };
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
// Daily review: each character comes back after 1, 2, 4, 7, 14, 30 days while she keeps getting it right.
const GAPS = [1, 2, 4, 7, 14, 30];
const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function schedule(ch, right) {
  const r = S.srs[ch] || { box: 0 };
  r.box = right ? Math.min(GAPS.length - 1, r.box + 1) : 0;
  r.due = addDays(GAPS[r.box]); S.srs[ch] = r; save();
}
export const introduce = (ch) => { if (!S.srs[ch]) { S.srs[ch] = { box: 0, due: addDays(1) }; save(); } };
export const dueChars = () => ORDER.filter((ch) => S.chars[ch] && (!S.srs[ch] || S.srs[ch].due <= today()));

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
