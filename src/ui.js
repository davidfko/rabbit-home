// Cards, buttons and the learning activities (learn, write, quiz, speak).
import HanziWriter from 'hanzi-writer';
import { pinyin } from 'pinyin-pro';
import { S, save, report, note, CHARS, ORDER, CHAPTERS, STYLES, VERSION, recordSkill, mastered, introduce, miss, today } from './state.js';
import { renderer } from './scene.js';
import { unloadEngine, loadEngine, record, transcribe, engineInfo, loudness, promptInfo } from './whisper.js';

import { STROKES } from './strokes.js';

export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const overlay = $('overlay'), card = $('card');
export function show(html) { card.innerHTML = html; overlay.hidden = false; card.scrollTop = 0; }
export function hide() { overlay.hidden = true; card.innerHTML = ''; }
export const isOpen = () => !overlay.hidden;
export function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); }
export function hud() {
  $('petname').textContent = S.name || 'Your rabbit';
  $('level').textContent = 'Level ' + S.level;
  $('coins').textContent = S.coins + ' coins';
  $('ver').textContent = 'v' + VERSION;
  document.documentElement.style.setProperty('--accent', STYLES[S.style].accent);
}
export function reward(coins, msg) { S.coins += coins; save(); hud(); toast(msg + '  +' + coins + ' coins'); }

// Small task list shown during a mission.
export function steps(title, list, now) {
  const m = $('mission');
  if (!title) { m.hidden = true; return; }
  m.hidden = false;
  m.innerHTML = `<b>${esc(title)}</b><ol>${list.map((s, i) => `<li class="${i < now ? 'done' : i === now ? 'now' : ''}">${s}</li>`).join('')}</ol>`;
}
export function banner(html) { const b = $('banner'); if (!html) { b.hidden = true; return; } b.hidden = false; b.innerHTML = html; }

// ---------- Putonghua voice ----------
let voice = null;
export function pickVoice() {
  if (!('speechSynthesis' in window)) { report.voice = 'not available'; return; }
  const vs = speechSynthesis.getVoices();
  voice = vs.find((v) => /zh[-_]CN/i.test(v.lang)) || vs.find((v) => /zh[-_]TW/i.test(v.lang)) || vs.find((v) => /^zh/i.test(v.lang)) || null;
  report.voice = voice ? voice.name + ' (' + voice.lang + ')' : (vs.length ? 'no Chinese voice found' : 'voices still loading');
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
export function say(text) {
  if (!('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice ? voice.lang : 'zh-CN'; if (voice) u.voice = voice; u.rate = 0.75;
    speechSynthesis.speak(u);
  } catch {}
}

// ---------- Learn a new character ----------
export function learn(ch) {
  return new Promise((done) => {
    const c = CHARS[ch];
    show(`<div class="learn"><p class="tag">New character</p><div class="big">${ch}</div><div class="py">${c.py}</div><div class="en">${c.en}</div>
      <p class="hint">${esc(c.hint)}</p>
      <div class="row"><button id="hear" class="ghost">Hear it again</button><button id="next">Got it</button></div></div>`);
    say(ch);
    S.chars[ch] = S.chars[ch] || {}; introduce(ch); save();
    $('hear').onclick = () => say(ch);
    $('next').onclick = () => { hide(); done(); };
  });
}

// ---------- Write with stroke-order checking ----------
export function write(ch, title) {
  return new Promise((done) => {
    const size = Math.min(320, innerWidth - 80);
    show(`<h2>${esc(title)}</h2><p class="sub">Use your Apple Pencil and follow the stroke order. After two misses you'll see a hint.</p>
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
        recordSkill(ch, 'write'); note(`write ${ch}: ${mistakes} mistakes`); if (mistakes > 3) miss(ch);
        say(ch);
        setTimeout(() => { hide(); done(mistakes); }, 900);
      },
    });
    quiz();
    $('hear').onclick = () => say(ch);
    $('anim').onclick = () => { w.cancelQuiz(); w.animateCharacter({ onComplete: () => { w.hideCharacter(); quiz(); } }); };
    $('retry').onclick = () => { w.cancelQuiz(); quiz(); $('wmsg').textContent = ''; };
  });
}

// ---------- Quiz: read (meaning to character) or listen (sound to character) ----------
export function quiz(ch, mode, others) {
  return new Promise((done) => {
    const opts = [ch, ...others].sort(() => Math.random() - 0.5);
    const c = CHARS[ch];
    const q = mode === 'read' ? `Which one means <b>"${esc(c.en)}"</b>?` : 'Listen. Which character did you hear?';
    show(`<p class="tag">${mode === 'read' ? 'Reading' : 'Listening'}</p><h2>${q}</h2>
      ${mode === 'listen' ? '<div class="row"><button id="hear" class="ghost">Hear it again</button></div>' : ''}
      <div class="choices">${opts.map((o) => `<button class="choice" data-c="${o}">${o}</button>`).join('')}</div><p id="qmsg" class="sub"></p>`);
    if (mode === 'listen') { say(ch); $('hear').onclick = () => say(ch); }
    let tries = 0;
    card.querySelectorAll('.choice').forEach((b) => b.onclick = () => {
      tries++;
      if (b.dataset.c === ch) {
        b.classList.add('right');
        $('qmsg').textContent = `Yes! ${ch} (${c.py}) means "${c.en}".`;
        recordSkill(ch, mode); note(`${mode} ${ch}: ${tries === 1 ? 'first try' : tries + ' tries'}`);
        say(ch);
        setTimeout(() => { hide(); done(tries); }, 1100);
      } else {
        b.classList.add('wrong'); b.disabled = true; miss(ch);
        $('qmsg').textContent = `That one is ${b.dataset.c} (${CHARS[b.dataset.c] ? CHARS[b.dataset.c].py : ''}). Try again.`;
        if (mode === 'listen') say(ch);
      }
    });
  });
}

// ---------- Speak a word, checked by the in-game speech engine ----------
const clean = (t) => t.replace(/[\s。，,.!！?？、]/g, '');
const sylls = (t) => pinyin(clean(t), { toneType: 'none', type: 'array' }).map((x) => x.toLowerCase());
export function soundsLike(text, word) {
  const a = sylls(text), target = sylls(word);
  for (let i = 0; i + target.length <= a.length; i++) if (target.every((t, j) => a[i + j] === t)) return true;
  return false;
}
let engineStarted = false;
export function preloadEngine() {
  if (engineStarted) return; engineStarted = true;
  const t0 = performance.now();
  loadEngine((mb, total) => { report.engineProgress = `${mb} of ${total} MB`; const el = $('smsg'); if (el && el.dataset.loading) el.textContent = `Getting the speech engine ready: ${mb} of ${total} MB`; })
    .then(() => { report.engineReady = true; report.engineLoad = ((performance.now() - t0) / 1000).toFixed(0); })
    .catch((e) => { engineStarted = false; report.engineError = e.message || String(e); });
}
export async function releaseEngine() {
  if (!engineStarted && !report.engineReady) return;
  engineStarted = false; report.engineReady = false;
  await unloadEngine(); note('speech engine released');
}
export function speak(word, title, hint) {
  return new Promise((done) => {
    let tries = 0;
    const log = [];
    const py = pinyin(word);
    show(`<p class="tag">Speaking</p><h2>${esc(title)}</h2><div class="big small">${word}</div><div class="py">${py}</div>
      <p class="sub">Tap the button, then say it clearly within 3 seconds.</p>
      <div class="row"><button id="hear" class="ghost">Hear it first</button><button id="mic" class="mic">Tap and speak</button></div>
      <p id="smsg" class="sub"></p>
      <div id="tips" class="hint" hidden><b>If the microphone will not work:</b><br>1. Close other apps that use the microphone (FaceTime, calls, voice memos).<br>2. iPad Settings &gt; Apps &gt; Safari &gt; Microphone: choose Ask or Allow.<br>3. Use Wi-Fi the first time, so the speech engine can download.</div>
      <div id="kb" hidden><p class="sub"><b>Backup:</b> tap the box, switch the keyboard to Chinese, tap the keyboard's microphone and say ${word}.</p>
      <input id="kbin" lang="zh-CN" autocomplete="off" placeholder="Speak with the keyboard microphone"></div>
      <button id="kbshow" class="link">Use the keyboard microphone instead</button>
      <button id="skip" class="link">Skip speaking today</button>`);
    const stat = (S.speech[word] = S.speech[word] || { tries: 0, passed: 0 });
    const finish = (ok) => { [...word].forEach((c) => { if (ok && CHARS[c]) recordSkill(c, 'speak'); }); hide(); done(ok); };
    const pass = (how, text) => {
      stat.tries += tries; stat.passed++; save();
      note(`speak ${word}: passed ${how} on try ${tries}` + (log.length ? ' (' + log.join('; ') + ')' : ''));
      $('smsg').textContent = `I heard "${text}" (${pinyin(clean(text))}). Well said!`;
      setTimeout(() => finish(true), 1500);
    };
    $('hear').onclick = () => say(word);
    $('skip').onclick = () => { stat.tries += tries; [...word].forEach(miss); save(); note(`speak ${word}: ` + (log.length ? log.join('; ') + ', then ' : '') + 'skipped'); finish(false); };
    $('kbshow').onclick = () => { $('kb').hidden = false; $('kbin').focus(); };
    $('kbin').oninput = () => { const a = $('kbin').value; if (soundsLike(a, word)) { tries++; $('kbin').blur(); pass('with keyboard dictation', a); } };
    preloadEngine();
    $('mic').onclick = async () => {
      const b = $('mic'), m = $('smsg');
      b.disabled = true;
      try { speechSynthesis.cancel(); } catch {}
      try {
        if (!report.engineReady) {
          m.dataset.loading = '1'; m.textContent = 'Getting the speech engine ready' + (report.engineProgress ? ': ' + report.engineProgress : '...');
          await loadEngine(() => {}); delete m.dataset.loading;
          report.engineReady = true;
          m.textContent = `Ready! Tap again and say ${word}.`; b.disabled = false; b.textContent = 'Tap and speak';
          return;
        }
        let left = 3; b.textContent = 'Listening... 3'; m.textContent = `Say ${word} now`;
        const tick = setInterval(() => { left--; if (left > 0) b.textContent = 'Listening... ' + left; }, 1000);
        const samples = await record(3000);
        clearInterval(tick);
        tries++;
        if (loudness(samples) < 0.004) {
          log.push(`#${tries} too quiet`);
          m.textContent = 'I did not hear anything. Hold the iPad closer and speak a little louder.';
        } else {
          b.textContent = 'Thinking...'; m.textContent = '';
          const r = await transcribe(samples, hint);
          if (soundsLike(r.text, word)) { pass('with speech engine', r.text); return; }
          log.push(`#${tries} heard "${r.text}" in ${r.secs} s`);
          m.textContent = r.text ? `I heard "${r.text}" (${pinyin(clean(r.text))}). Try again: ${py}.` : 'I could not make out any words. Try again.';
        }
        if (tries >= 3) $('kb').hidden = false;
      } catch (e) {
        log.push('error: ' + (e.name || '') + ' ' + (e.message || e));
        m.textContent = /NotAllowed|Permission/i.test(String(e.name) + e.message) ? 'The microphone is blocked. See the tips below.' : 'Something went wrong: ' + (e.message || e) + '. See the tips below.';
        $('tips').hidden = false; $('kb').hidden = false;
      }
      b.disabled = false; b.textContent = 'Tap and speak';
    };
  });
}

// ---------- Character sticker book ----------
// onPick(ch) is called when a seen character is tapped (to practise it).
export function stickerBook(onPick, note2) {
  const dot = (ch, k, label) => `<span class="dot ${S.chars[ch] && S.chars[ch][k] && S.chars[ch][k].length ? 'on' : ''}">${label[0]}</span>`;
  const n = ORDER.filter(mastered).length;
  show(`<h2>My characters</h2><p class="sub">R read, W write, L listen, S speak. A star means mastered: all four, on two different days. Mastered: ${n} of ${ORDER.filter((c) => S.chars[c]).length} learned.</p>
    ${onPick ? '<p class="sub"><b>Tap a character to practise it.</b></p>' : note2 ? `<p class="sub"><b>${esc(note2)}</b></p>` : ''}
    ${CHAPTERS.filter((c) => c.n === 1 || c.chars.some((ch) => S.chars[ch])).map((c) => `<h3>Chapter ${c.n}: ${c.name}</h3><div class="book">${c.chars.map((ch) => {
      const seen = !!S.chars[ch];
      return `<button class="sticker ${seen ? '' : 'locked'} ${mastered(ch) ? 'star' : ''}" data-c="${ch}" ${seen && onPick ? '' : 'disabled'}><span class="sc">${seen ? ch : '?'}</span><span class="sp">${seen ? CHARS[ch].py : ''}</span>
        <span class="dots">${seen ? dot(ch, 'read', 'Read') + dot(ch, 'write', 'Write') + dot(ch, 'listen', 'Listen') + dot(ch, 'speak', 'Speak') : ''}</span></button>`;
    }).join('')}</div>`).join('')}<div class="row"><button id="close">Close</button></div>`);
  $('close').onclick = hide;
  if (onPick) card.querySelectorAll('.sticker:not([disabled])').forEach((b) => b.onclick = () => onPick(b.dataset.c));
}

// ---------- Test report for Dad ----------
export function reportText() {
  return [`Rabbit Home test report v${VERSION}`,
    `3D speed: ${report.fps} frames per second`,
    `Putonghua voice: ${report.voice}`,
    `Speech engine: ${report.engineLoad ? 'loaded in ' + report.engineLoad + ' s (' + engineInfo() + ')' : report.engineError ? 'load error: ' + report.engineError : 'not loaded'}; steering: ${promptInfo()}`,
    `Graphics memory: ${renderer.info.memory.geometries} shapes, ${renderer.info.memory.textures} pictures`,
    `Speaking (passes / tries): ${Object.entries(S.speech).map(([w, v]) => `${w} ${v.passed}/${v.tries}`).join(', ') || 'none yet'}`,
    `Places done: ${Object.keys(S.done).filter((k) => S.done[k]).join(', ') || 'none'}`,
    'Activity:', ...report.log.map((l) => '- ' + l),
    `Device: ${navigator.userAgent}`].join('\n');
}

// ---------- Progress page for Dad ----------
export function progressPage(onBack) {
  const learned = ORDER.filter((c) => S.chars[c]), done = ORDER.filter(mastered);
  const days = []; for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; days.push([d.toLocaleDateString('en-AU', { weekday: 'short' }), S.play[k] || 0]); }
  const max = Math.max(30, ...days.map(([, m]) => m));
  const weak = learned.filter((c) => S.miss[c]).sort((a, b) => S.miss[b] - S.miss[a]).slice(0, 6);
  const sp = Object.values(S.speech), tries = sp.reduce((a, v) => a + v.tries, 0), passed = sp.reduce((a, v) => a + v.passed, 0);
  const hardWords = Object.entries(S.speech).filter(([, v]) => v.tries > v.passed).sort((a, b) => (a[1].passed / a[1].tries) - (b[1].passed / b[1].tries)).slice(0, 4);
  show(`<p class="tag">For Dad</p><h2>${esc(S.name || 'Rabbit')}'s progress</h2>
    <div class="stats"><div><b>${learned.length}</b><span>characters learned (goal 300)</span></div><div><b>${done.length}</b><span>mastered</span></div><div><b>${days.reduce((a, [, m]) => a + m, 0)}</b><span>minutes this week</span></div></div>
    <h3>Minutes played, last 7 days</h3>
    <div class="bars">${days.map(([d, m]) => `<div><i style="height:${Math.round(m / max * 70)}px"></i><b>${m}</b><span>${d}</span></div>`).join('')}</div>
    <h3>Chapters</h3><table>${CHAPTERS.map((c) => `<tr><th>${c.n}. ${c.name}</th><td>${c.chars.filter((x) => S.chars[x]).length} learned, ${c.chars.filter(mastered).length} mastered</td></tr>`).join('')}</table>
    <h3>Needs practice</h3><p class="sub">${weak.length ? weak.map((c) => `<span class="han">${c}</span> (${S.miss[c]} misses)`).join(', ') : 'Nothing yet.'}</p>
    <h3>Speaking</h3><p class="sub">${tries ? `Passed ${passed} words in ${tries} tries (${Math.round(passed / tries * 100)}%).` : 'No speaking yet.'}${hardWords.length ? ' Hardest: ' + hardWords.map(([w, v]) => `${w} ${v.passed}/${v.tries}`).join(', ') + '.' : ''}</p>
    <p class="sub">Mastered = read, written, heard and said, on two different days.</p>
    <div class="row"><button id="pback" class="ghost">Back</button></div>`);
  $('pback').onclick = onBack;
}
