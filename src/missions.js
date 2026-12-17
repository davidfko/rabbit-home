// Chapter 1 missions, the town flow, free play, practice and the shop.
import { S, save, CHARS, ORDER, CHAPTERS, note, recordSkill, mastered, schedule, dueChars, today } from './state.js';
import { $, esc, show, hide, hud, toast, reward, steps, banner, say, learn, write, quiz, speak, preloadEngine, releaseEngine, stickerBook, reportText } from './ui.js';
import { pet, hop } from './models.js';
import { P, DECOR, enterPlace, wiggle, hopTo, flyTo, hearts, THREE, addStacks, addSigns } from './places.js';
import { PLACES, walk, enterTown, leaveTown } from './town.js';
import { tween, ease, wait, onFrame } from './scene.js';

// Chapters 2 onwards: each chapter is two missions of 5 characters in one new place.
const NUM = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 };
const PARTS = {
  coins1: { place: 'coinbooth', ch: 2, title: 'Counting coins (part 1)', chars: ['一', '二', '三', '四', '五'], writes: ['一', '二', '三', '四', '五'], words: ['一二三', '四五'], tap: 'stack' },
  coins2: { place: 'coinbooth', ch: 2, title: 'Counting coins (part 2)', chars: ['六', '七', '八', '九', '十'], writes: ['六', '七', '八', '九', '十'], words: ['六七八', '九十'], tap: 'stack' },
  family1: { place: 'grandma', ch: 3, title: 'Visiting Grandma and Grandpa (part 1)', chars: ['爸', '媽', '哥', '姐', '弟'], writes: ['爸', '媽', '哥'], words: ['爸爸媽媽', '哥哥姐姐', '弟弟'], tap: 'sign' },
  family2: { place: 'grandma', ch: 3, title: 'Visiting Grandma and Grandpa (part 2)', chars: ['妹', '爺', '奶', '人', '他'], writes: ['人', '他', '妹'], words: ['爺爺奶奶', '妹妹', '他人'], tap: 'sign' },
  school1: { place: 'school', ch: 4, title: 'First day at school (part 1)', chars: ['學', '校', '老', '師', '生'], writes: ['生', '老', '師'], words: ['學校', '老師', '學生'], tap: 'sign' },
  school2: { place: 'school', ch: 4, title: 'First day at school (part 2)', chars: ['書', '字', '寫', '讀', '課'], writes: ['字', '書', '寫'], words: ['寫字', '讀書', '上課'], tap: 'sign' },
};
export const SEQ = ['home', 'market', 'park', 'friend', 'finale', ...Object.keys(PARTS)];
const placeOf = (m) => (m === 'finale' ? 'home' : PARTS[m] ? PARTS[m].place : m);
export const nextMission = () => SEQ.find((m) => !S.done[m]) || null;
// Steering for the speech engine: the words this chapter uses.
const HINT = '吃菜。買菜。玩球。你好。家。水。錢。';
const hintFor = (m) => (PARTS[m] ? PARTS[m].words.join('。') + '。' : HINT);
const TITLES = { home: 'Breakfast time', market: 'Shopping at the market', park: 'Play time in the park', friend: 'Say hello to your friend', finale: 'Home sweet home' };
for (const k in PARTS) TITLES[k] = PARTS[k].title;
const PRIZE = { market: 'basket', park: 'ball', friend: 'photo', finale: 'star' };
export const game = { active: false, where: null };
const nm = () => esc(S.name || 'your rabbit');
const nextText = (m) => ({
  home: `Go home and make breakfast for ${nm()}`, market: `Take ${nm()} to the market (買)`, park: `Take ${nm()} to the park to play (玩)`,
  friend: `Visit your friend's house (好)`, finale: `Go back home (家)`,
  coins1: 'Chapter 2: go to the coin booth (一二三) and learn to count', coins2: 'Go back to the coin booth (一二三) to count to ten',
  family1: "Chapter 3: visit Grandma and Grandpa's house (爺奶)", family2: "Go back to Grandma and Grandpa's house (爺奶)",
  school1: 'Chapter 4: go to school (學校)', school2: 'Go back to school (學校) for the next lesson',
}[m]);
const PLACE_LABEL = { home: () => `${nm()}'s home`, market: () => 'The market', park: () => 'The park', friend: () => "Your friend's house", coinbooth: () => 'The coin booth', grandma: () => "Grandma and Grandpa's house", school: () => 'The school' };
const reviewReady = () => S.done.finale && S.reviewed !== today() && dueChars().length > 0;

// ---------- Town ----------
function townBanner() {
  const m = nextMission();
  const rv = reviewReady() ? `<br>⭐ Daily review is ready at home (${Math.min(5, dueChars().length)} characters).` : '';
  banner(m ? `<b>Next:</b> ${nextText(m)}. Follow the yellow arrow.${rv}<small>Walk: joystick or tap the ground. Turn: drag the view.</small>`
    : `<b>All chapters done for now!</b> Visit any place, or practise in Characters.${rv}<small>Walk: joystick or tap the ground. Turn: drag the view.</small>`);
}
export async function goOutside(from) {
  hide(); $('prompt').hidden = true; steps(null);
  game.where = 'town';
  note('going outside from ' + from);
  await releaseEngine(); // the town and the speech engine together use too much memory
  const m = nextMission();
  walk.next = m ? placeOf(m) : null;
  enterTown(from);
  townBanner();
  note('town ready');
}
const canEnter = (id) => { if (id === 'home' || SEQ.some((k) => S.done[k] && placeOf(k) === id)) return true; const m = nextMission(); return m && placeOf(m) === id; };
export async function goInside(id) {
  if (!canEnter(id)) { const m = nextMission(); toast(`${PLACES[id].name} is closed for now. ${m ? nextText(m).replace(/<[^>]+>/g, '') + ' first.' : ''}`); return; }
  leaveTown(); banner(null); game.where = id;
  enterPlace(id);
  const m = nextMission();
  if (m && placeOf(m) === id) await runMission(m);
  else freePlay(id);
}
walk.onEnter = goInside;

// ---------- Free play inside a place ----------
function freePlay(id) {
  const p = $('prompt');
  const mid = SEQ.filter((k) => S.done[k] && placeOf(k) === id && k !== 'finale').pop() || id;
  const rv = id === 'home' && reviewReady();
  p.innerHTML = `<span>${PLACE_LABEL[id]()}</span>${rv ? `<button id="review">⭐ Daily review</button>` : ''}
    <button id="again" class="ghost">Play again</button>${id === 'market' ? '<button id="shop" class="ghost">Shop</button>' : ''}<button id="out"${rv ? ' class="ghost"' : ''}>Go outside</button>`;
  p.hidden = false;
  if (rv) $('review').onclick = () => { p.hidden = true; review(); };
  $('again').onclick = () => { p.hidden = true; enterPlace(id); runMission(mid); };
  $('out').onclick = () => goOutside(id);
  if (id === 'market') $('shop').onclick = shop;
  if (id === 'friend') { P.card.visible = true; }
}

// ---------- Running a mission ----------
async function runMission(m) {
  game.active = true; preloadEngine();
  $('prompt').hidden = true;
  const first = !S.done[m];
  note(`mission ${m} started${first ? '' : ' (replay)'}`);
  await (MISSIONS[m] ? MISSIONS[m]() : part(m));
  game.active = false; steps(null);
  let extra = '';
  if (first) {
    S.done[m] = true;
    S.level = 1 + SEQ.filter((k) => S.done[k]).length;
    if (PRIZE[m] && !S.items.includes(PRIZE[m])) { S.items.push(PRIZE[m]); extra = ` New for your home: ${DECOR[PRIZE[m]].name}.`; }
    S.coins += 10;
  } else S.coins += 5;
  save(); hud();
  note(`mission ${m} complete`);
  if (m === 'finale' && first) return chapterDone();
  const chap = PARTS[m] && CHAPTERS[PARTS[m].ch - 1];
  if (first && chap && chap.chars.every((c) => S.chars[c]) && !S.done['chapter' + chap.n]) {
    S.done['chapter' + chap.n] = true; S.coins += 20; save(); hud(); note(`chapter ${chap.n} complete`);
    extra += ` Chapter ${chap.n} (${chap.name}) is complete: +20 bonus coins!`;
  }
  show(`<p class="tag">Mission complete</p><h1>${first ? 'Level ' + S.level + '!' : 'Well done!'}</h1>
    <p class="sub">${esc(TITLES[m])}: done. +${first ? 10 : 5} coins.${extra}</p>
    ${nextMission() ? `<p class="hint"><b>Next:</b> ${nextText(nextMission())}.</p>` : ''}
    <div class="row"><button id="stay" class="ghost">Stay here</button><button id="out">Go outside</button></div>`);
  $('out').onclick = () => goOutside(placeOf(m));
  $('stay').onclick = () => { hide(); freePlay(placeOf(m)); };
}

function chapterDone() {
  const n = ORDER.filter(mastered).length;
  show(`<p class="tag">Chapter 1 complete</p><h1>Level ${S.level}! ★</h1>
    <p class="sub">You learned 10 characters: ${ORDER.join(' ')}. A gold star is now in your home.</p>
    <p class="hint"><b>Mastered: ${n} of 10.</b> A character is mastered when you have read, written, heard and said it, on two different days. Open <b>Characters</b> to practise the missing skills tomorrow.</p>
    <div class="row"><button id="copy" class="ghost">Copy test report</button><button id="stay">Keep playing</button></div><p id="cmsg" class="sub"></p>`);
  $('copy').onclick = () => copyReport('cmsg');
  $('stay').onclick = () => { hide(); freePlay('home'); };
}
export function copyReport(el) {
  navigator.clipboard.writeText(reportText()).then(() => { $(el).textContent = 'Copied. Paste it into the chat with Claude.'; }, () => { $(el).textContent = 'Copy was blocked. Take a screenshot instead.'; });
}

// A "tap the right thing" task in the 3D scene.
const spinning = new Set();
onFrame.add((dt) => spinning.forEach((o) => { o.rotation.y += dt * 0.9; }));
function tapTask({ text, sayWord, ids, right, wrong, ch, skill, spin = true }) {
  return new Promise((done) => {
    const p = $('prompt');
    p.innerHTML = `<span>${text}</span>${sayWord ? '<button id="replay">Hear it</button>' : ''}`; p.hidden = false;
    if (sayWord) { $('replay').onclick = () => say(sayWord); say(sayWord); }
    if (spin) ids.forEach((id) => spinning.add(P.obj[id]));
    let tries = 0;
    P.onPick = (id) => {
      if (!ids.includes(id)) return;
      tries++;
      if (id !== right) { wiggle(P.obj[id]); toast(wrong(id)); if (sayWord) say(sayWord); return; }
      P.onPick = null; p.hidden = true;
      ids.forEach((i) => { spinning.delete(P.obj[i]); P.obj[i].rotation.y = 0; });
      recordSkill(ch, skill); note(`${skill} ${ch} (tap): ${tries === 1 ? 'first try' : tries + ' tries'}`);
      say(ch);
      done(tries);
    };
  });
}
const others = (ch, pool) => { const p = (pool || ORDER).filter((c) => c !== ch).sort(() => Math.random() - 0.5); return p.slice(0, 2); };
const faceTo = (x, z) => { const r = pet.obj; r.rotation.y = Math.atan2(x - r.position.x, z - r.position.z); };

// ---------- Mission 1: breakfast at home (水 菜 吃) ----------
async function breakfast() {
  const T = TITLES.home, L = ['Fill the bowl with 水', 'Find the 菜', 'Read 吃', 'Say 吃菜'], st = (i) => steps(T, L, i);
  st(0); await learn('水');
  await write('水', 'Write 水 to fill the water bowl');
  const w = P.bowl.userData.water; w.visible = true; P.bowlSign.visible = true;
  await tween(1200, (t) => w.scale.set(1, Math.max(0.001, ease(t)), 1));
  hop(); hearts(P.bowl, 0.8); reward(5, 'The bowl is full of 水!');
  st(1); await learn('菜');
  await tapTask({ text: `Listen, then tap the food for ${nm()} on the table.`, sayWord: '菜', ids: ['cabbage', 'ball', 'cup'], right: 'cabbage', ch: '菜', skill: 'listen',
    wrong: () => 'That is not 菜 (cài). Listen again.' });
  await flyTo(P.obj.cabbage, P.tray.position.clone().add(new THREE.Vector3(0, 0.08, 0)));
  P.traySign.visible = true; reward(5, 'You found the 菜!');
  st(2); await learn('吃');
  await quiz('吃', 'read', ['水', '菜']); reward(3, 'You can read 吃!');
  st(3);
  const ok = await speak('吃菜', `Tell ${S.name || 'your rabbit'} to eat: say 吃菜`, HINT);
  if (ok) reward(5, `${S.name || 'Your rabbit'} heard you!`);
  const cab = P.obj.cabbage;
  await hopTo(0.95, 1.5, 400); faceTo(P.tray.position.x, P.tray.position.z);
  pet.eating = true;
  await tween(1800, (t) => { const s = 1 - ease(t) * 0.95; cab.scale.set(s, s, s); });
  pet.eating = false; cab.visible = false;
  await hopTo(0, 1.6, 400); pet.obj.rotation.y = 0;
  hop(); hearts(pet.obj); st(4); await wait(600);
}

// ---------- Mission 2: the market (買 錢, review 菜) ----------
async function market() {
  const T = TITLES.market, L = ['Write your shopping list', 'Find the vegetables', 'Make a coin: write 錢', 'Listen to the shopkeeper', 'Say 買菜'], st = (i) => steps(T, L, i);
  st(0); await write('菜', 'Write 菜 on your shopping list'); reward(3, 'Shopping list ready!');
  st(1); await learn('買');
  await tapTask({ text: '買 means buy. Tap the shelf that sells vegetables.', ids: ['shelf-菜', 'shelf-水', 'shelf-球'], right: 'shelf-菜', ch: '菜', skill: 'read', spin: false,
    wrong: (id) => { const c = id.slice(6); return `That sign says ${c} (${CHARS[c].py}): ${CHARS[c].en}.`; } });
  hearts(P.obj['shelf-菜'], 2.6); reward(5, 'You found the vegetables!');
  st(2); await learn('錢');
  await write('錢', 'Write 錢 to make a coin');
  P.coin.visible = true; spinning.add(P.coin); hearts(P.coin, 0.4); reward(5, 'You made a 錢 coin!');
  await quiz('錢', 'read', ['買', '水']);
  st(3); await quiz('買', 'listen', ['錢', '菜']); reward(3, 'Good listening!');
  st(4);
  const ok = await speak('買菜', 'Tell the shopkeeper: 買菜 (buy vegetables)', HINT);
  if (ok) reward(5, 'The shopkeeper heard you!');
  spinning.delete(P.coin); await flyTo(P.coin, P.keeper.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 700, 0.8); P.coin.visible = false;
  hearts(P.keeper, 2.4);
  P.basket.visible = false; P.basketVeg.visible = true; hearts(P.basketVeg, 0.8);
  await hopTo(-1, 1.6, 400); hop(); st(5); await wait(800);
}

// ---------- Mission 3: the park (球 玩, review 水) ----------
async function park() {
  const T = TITLES.park, L = ['Find the 球', 'Write 球', 'Read 玩', 'Say 玩球', `Get ${S.name || 'your rabbit'} a drink`], st = (i) => steps(T, L, i);
  const names = { tree: 'tree', bench: 'bench', flowers: 'bunch of flowers' };
  st(0); await learn('球');
  await tapTask({ text: 'Listen, then tap what you heard.', sayWord: '球', ids: ['ball', 'tree', 'bench', 'flowers'], right: 'ball', ch: '球', skill: 'listen', spin: false,
    wrong: (id) => `That is a ${names[id]}. Listen again.` });
  const ball = P.obj.ball, b0 = ball.position.clone();
  await tween(600, (t) => { ball.position.y = b0.y + Math.abs(Math.sin(t * Math.PI * 2)) * 0.8; });
  reward(5, 'You found the 球!');
  st(1); await write('球', 'Write 球 on the ball'); reward(3, 'Your ball has a name!');
  st(2); await learn('玩'); await quiz('玩', 'read', ['球', '吃']); reward(3, 'You can read 玩!');
  st(3);
  const ok = await speak('玩球', `Say 玩球 to play ball with ${S.name || 'your rabbit'}`, HINT);
  if (ok) reward(5, `${S.name || 'Your rabbit'} loves to play!`);
  for (let i = 0; i < 2; i++) {
    const to = new THREE.Vector3(i ? -1.5 : 1.8, 0, i ? -0.2 : -1.0);
    await flyTo(ball, to, 900, 2.2);
    await hopTo(to.x * 0.8, to.z + 0.6, 700); hop();
    await wait(300);
  }
  hearts(pet.obj);
  st(4);
  show(`<h2>${esc(S.name || 'Your rabbit')} is thirsty after playing!</h2><p class="sub">Find the sign that says <b>water</b>.</p><div class="row"><button id="ok">OK</button></div>`);
  await new Promise((r) => { $('ok').onclick = () => { hide(); r(); }; });
  await quiz('水', 'read', ['菜', '球']);
  P.pondSign.visible = true;
  await hopTo(-1.6, -1.6, 900); faceTo(-3, -2.5);
  pet.eating = true; await wait(1500); pet.eating = false;
  hop(); hearts(pet.obj); reward(3, 'Ahh, fresh 水!');
  st(5); await wait(600);
}

// ---------- Mission 4: the friend's house (你 好) ----------
async function friend() {
  const T = TITLES.friend, L = ['Learn 你 and 好', 'Write 你好 on a card', 'Listen to your friend', 'Read 好', 'Say 你好'], st = (i) => steps(T, L, i);
  st(0); await learn('你'); await learn('好');
  st(1); await write('你', 'Write 你 on the card'); await write('好', 'Now write 好');
  P.card.visible = true; hearts(P.card, 0.4); reward(5, 'What a nice card!');
  st(2); say('你'); await quiz('你', 'listen', ['好', '玩']); reward(3, 'Good listening!');
  st(3); await quiz('好', 'read', ['你', '買']); reward(3, 'You can read 好!');
  st(4);
  const ok = await speak('你好', 'Say hello to your friend: 你好', HINT);
  if (ok) reward(5, 'Your friend heard you!');
  say('你好');
  const f = P.friend, pup = P.puppy, y0 = pup.position.y;
  await tween(800, (t) => { f.userData.head.rotation.z = Math.sin(t * Math.PI * 4) * 0.25; });
  hearts(f, 2.4);
  for (let i = 0; i < 3; i++) await tween(350, (t) => { pup.position.y = y0 + Math.sin(t * Math.PI) * 0.5; });
  hearts(pup, 1.4); hop();
  st(5); await wait(800);
}

// ---------- Mission 5: home sweet home (家) ----------
async function finale() {
  const T = TITLES.finale, L = ['Learn 家', 'Write 家 for your door', 'Listen for 家', 'Read 家', 'Say 家'], st = (i) => steps(T, L, i);
  st(0);
  show(`<h2>Welcome home!</h2><p class="sub">${esc(S.name || 'Your rabbit')} had a busy day. One last character: the word for home.</p><div class="row"><button id="ok">OK</button></div>`);
  await new Promise((r) => { $('ok').onclick = () => { hide(); r(); }; });
  await learn('家');
  st(1); await write('家', 'Write 家 for your door sign');
  P.doorSign.visible = true; hearts(P.doorSign, 0); reward(5, 'Your home has a sign!');
  st(2); await quiz('家', 'listen', ['你', '好']); reward(3, 'Good listening!');
  st(3); await quiz('家', 'read', ['好', '水']); reward(3, 'You can read 家!');
  st(4);
  const ok = await speak('家', 'Say 家 (home)', HINT);
  if (ok) reward(5, `${S.name || 'Your rabbit'} is happy to be home!`);
  hop(); hearts(pet.obj); await wait(400); hop(); hearts(pet.obj);
  st(5); await wait(800);
}
const MISSIONS = { home: breakfast, market, park, friend, finale };

// ---------- Chapters 2+: one mission = 5 characters ----------
async function part(m) {
  const d = PARTS[m], name = S.name || 'your rabbit';
  const L = ['Learn the 5 characters', 'Listen and choose', 'Read and choose', 'Say the words'], st = (i) => steps(d.title, L, i);
  if (d.tap === 'stack') addStacks(d.chars.map((c) => NUM[c])); else addSigns(d.chars);
  await hopTo(-2.8, 2.0, 500); pet.obj.rotation.y = 0.4; // step aside so the table and signs are clear
  const ids = d.chars.map((c) => (d.tap === 'stack' ? 'stack-' + NUM[c] : 'sign-' + c));
  st(0);
  for (const ch of d.chars) {
    await learn(ch);
    if (d.writes.includes(ch)) { await write(ch, `Write ${ch} (${CHARS[ch].en})`); reward(2, 'Nice writing!'); }
    const right = d.tap === 'stack' ? 'stack-' + NUM[ch] : 'sign-' + ch;
    await tapTask({
      text: d.tap === 'stack' ? `Tap the stack with ${ch} coins.` : `Tap the sign that means "${CHARS[ch].en}".`,
      ids, right, ch, skill: 'read', spin: false,
      wrong: (id) => (d.tap === 'stack' ? `That stack has ${id.split('-')[1]} coins. Count again.` : `That sign says ${id.slice(5)} (${CHARS[id.slice(5)].py}). Look again.`),
    });
    const o = P.obj[right]; hearts(o, 0.6);
    if (d.tap === 'stack') { await flyTo(o, P.jar.position.clone().add(new THREE.Vector3(0, 0.6, 0)), 700, 1); o.parent.remove(o); }
    reward(2, `You can read ${ch}!`);
  }
  st(1);
  for (const ch of d.chars) await quiz(ch, 'listen', others(ch, d.chars));
  reward(3, 'Good listening!');
  st(2);
  for (const ch of d.writes) await quiz(ch, 'read', others(ch, d.chars));
  reward(3, 'Good reading!');
  st(3);
  for (const w of d.words) {
    const ok = await speak(w, `Say ${w}`, hintFor(m));
    if (ok) reward(3, `${name} heard you!`);
  }
  if (P.friend) hearts(P.friend, 2.4);
  hop(); hearts(pet.obj); st(4); await wait(800);
}

// ---------- Daily review at home ----------
async function review() {
  const SK = ['read', 'listen', 'write', 'speak'];
  const due = dueChars().sort((a, b) => missing(b) - missing(a)).slice(0, 5);
  game.active = true; note(`daily review: ${due.join('')}`);
  steps('Daily review', due.map((c) => c), 0);
  let right = 0;
  for (let i = 0; i < due.length; i++) {
    const ch = due[i], has = (k) => S.chars[ch] && S.chars[ch][k] && S.chars[ch][k].length;
    const skill = SK.find((k) => !has(k)) || SK[(i + new Date().getDate()) % 3];
    let ok;
    if (skill === 'write') ok = (await write(ch, `Review: write ${ch} (${CHARS[ch].en})`)) <= 3;
    else if (skill === 'speak') { preloadEngine(); ok = await speak(speakWord(ch), `Review: say ${speakWord(ch)}`, HINT); }
    else ok = (await quiz(ch, skill, others(ch, ORDER.filter((c) => S.chars[c])))) === 1;
    schedule(ch, ok); if (ok) right++;
    steps('Daily review', due, i + 1);
  }
  S.reviewed = today(); S.coins += 3 * right + 5; save(); hud();
  game.active = false; steps(null);
  note(`daily review done: ${right} of ${due.length} right`);
  show(`<p class="tag">Daily review</p><h1>${right} of ${due.length}!</h1><p class="sub">+${3 * right + 5} coins. Characters you got right come back later; the others come back tomorrow.</p><div class="row"><button id="ok">OK</button></div>`);
  $('ok').onclick = () => { hide(); freePlay('home'); };
}
const missing = (ch) => ['read', 'listen', 'write', 'speak'].filter((k) => !(S.chars[ch] && S.chars[ch][k] && S.chars[ch][k].length)).length;

// ---------- Practice from the character book ----------
const SPEAK_WORD = { '水': '水', '菜': '吃菜', '吃': '吃菜', '買': '買菜', '錢': '錢', '球': '玩球', '玩': '玩球', '你': '你好', '好': '你好', '家': '家' };
const speakWord = (ch) => SPEAK_WORD[ch] || (Object.values(PARTS).flatMap((p) => p.words).find((w) => w.includes(ch))) || ch;
const SKILLS = [['read', 'Read'], ['write', 'Write'], ['listen', 'Listen'], ['speak', 'Speak']];
export function openBook() {
  if (game.active) { stickerBook(null, 'You can practise after this mission.'); return; }
  stickerBook(practice);
}
function practice(ch) {
  const c = CHARS[ch], has = (k) => S.chars[ch] && S.chars[ch][k] && S.chars[ch][k].length;
  show(`<div class="learn"><div class="big small">${ch}</div><div class="py">${c.py}</div><div class="en">${esc(c.en)}</div></div>
    <p class="sub">Pick a skill to practise. +2 coins each time.</p>
    <div class="row">${SKILLS.map(([k, l]) => `<button data-k="${k}" class="${has(k) ? 'ghost' : ''}">${has(k) ? '✓ ' : ''}${l}</button>`).join('')}</div>
    <div class="row"><button id="hear" class="ghost">Hear it</button><button id="back" class="link">Back to characters</button></div>`);
  $('hear').onclick = () => say(ch);
  $('back').onclick = () => openBook();
  document.querySelectorAll('#card [data-k]').forEach((b) => b.onclick = async () => {
    const k = b.dataset.k, seen = ORDER.filter((x) => S.chars[x]);
    game.active = true;
    if (k === 'write') await write(ch, `Practise writing ${ch}`);
    else if (k === 'speak') { const word = speakWord(ch); preloadEngine(); const ok = await speak(word, `Practise saying ${word}`, HINT); if (!ok) { game.active = false; return practice(ch); } }
    else await quiz(ch, k, others(ch, seen.length >= 3 ? seen : ORDER));
    game.active = false;
    reward(2, 'Practice done!');
    practice(ch);
  });
}

// ---------- The market shop: spend coins on things for home ----------
function shop() {
  const items = Object.entries(DECOR).filter(([, d]) => d.price);
  show(`<p class="tag">Shop</p><h2>Things for your home</h2><p class="sub">You have ${S.coins} coins. What you buy goes into your home.</p>
    <div class="shop">${items.map(([id, d]) => {
      const own = S.items.includes(id);
      return `<button class="${own ? 'ghost' : ''}" data-id="${id}" ${own || S.coins < d.price ? 'disabled' : ''}>${esc(d.name)}<small>${own ? 'In your home' : d.price + ' coins'}</small></button>`;
    }).join('')}</div>
    <div class="row"><button id="close" class="ghost">Close</button></div><p id="shmsg" class="sub"></p>`);
  $('close').onclick = hide;
  document.querySelectorAll('#card [data-id]').forEach((b) => b.onclick = () => {
    const id = b.dataset.id, d = DECOR[id];
    if (S.coins < d.price || S.items.includes(id)) return;
    S.coins -= d.price; S.items.push(id); save(); hud(); note(`bought ${id}`);
    shop(); $('shmsg').textContent = `${d.name} is waiting in your home!`;
    hearts(P.keeper, 2.4);
  });
}
