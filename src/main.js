// Rabbit Home, Phase 1: start-up, the settings card and the top buttons.
import { startLoop, onFrame, snapCamera, input, cam, camera } from './scene.js';
import { S, save, STYLES, FURS, report, CHARS } from './state.js';
import { buildRabbit, pet, animatePet } from './models.js';
import { $, esc, show, hide, hud, isOpen, toast, say, pickVoice, preloadEngine, progressPage } from './ui.js';
import { engineInfo } from './whisper.js';
import { game, goInside, goOutside, nextMission, openBook, copyReport } from './missions.js';
import { enterPlace, P } from './places.js';
import { enterTown, walk } from './town.js';

onFrame.add(animatePet);
pet.obj = buildRabbit();

// Swap in a newly coloured rabbit, keeping where it stands.
function rebuildRabbit() {
  const old = pet.obj, parent = old.parent;
  pet.obj = buildRabbit();
  pet.obj.position.copy(old.position); pet.obj.rotation.copy(old.rotation);
  if (parent) { parent.remove(old); parent.add(pet.obj); }
}

// Name, fur and home style. Shown at first launch and from the "Rabbit and home" button.
function settings(first) {
  const opt = (group, obj, cur, swatch) => Object.entries(obj).map(([k, v]) => `<button class="swatch ${k === cur ? 'on' : ''}" data-g="${group}" data-k="${k}"><i style="background:#${swatch(v).toString(16).padStart(6, '0')}"></i>${v.name}</button>`).join('');
  const style0 = S.style;
  show(`<h1>${first ? 'Your new rabbit is here!' : 'Rabbit and home'}</h1><p class="sub">${first ? 'Give your rabbit a name and choose how your home looks. You can change these later.' : 'Change the name, fur or home style.'}</p>
    <label for="nm">Rabbit's name</label><input id="nm" maxlength="16" autocomplete="off" value="${esc(S.name)}" placeholder="Type a name">
    <label>Fur</label><div class="swatches">${opt('fur', FURS, S.fur, (v) => v.c)}</div>
    <label>Home style</label><div class="swatches">${opt('style', STYLES, S.style, (v) => v.wall)}</div>
    <div class="row"><button id="go">${first ? 'Start playing' : 'Done'}</button></div><p id="wm" class="sub"></p>
    ${first ? '' : `<div class="hint"><b>For Dad:</b> speech engine ${report.engineReady ? 'ready (' + engineInfo() + ')' : 'not loaded yet'}.
      <div class="row"><button id="prog" class="ghost">Progress page</button><button id="copy" class="ghost">Copy test report</button></div><p id="cmsg" class="sub"></p></div>`}`);
  if (!first) { $('copy').onclick = () => copyReport('cmsg'); $('prog').onclick = () => progressPage(() => settings(false)); }
  document.querySelectorAll('#card .swatch').forEach((b) => b.onclick = () => {
    S[b.dataset.g] = b.dataset.k;
    document.querySelectorAll(`#card .swatch[data-g="${b.dataset.g}"]`).forEach((x) => x.classList.toggle('on', x === b));
    if (b.dataset.g === 'fur') rebuildRabbit();
    hud();
  });
  $('go').onclick = () => {
    const n = $('nm').value.trim();
    if (!n) { $('wm').textContent = 'Your rabbit needs a name first.'; return; }
    S.name = n; save(); hide(); hud();
    if (first) { pickVoice(); say('你好'); preloadEngine(); goInside('home'); return; }
    if (S.style !== style0) {
      if (game.where === 'town') { const p = pet.obj.position.clone(), r = pet.obj.rotation.y; enterTown(); pet.obj.position.copy(p); pet.obj.rotation.y = r; snapCamera(); }
      else if (game.where === 'home') goInside('home');
    }
  };
}

$('settings').onclick = () => {
  if (game.active || isOpen()) { toast('You can change this after the mission.'); return; }
  settings(false);
};
$('chars').onclick = () => {
  if (isOpen() && !document.querySelector('#card .book')) { toast('Finish this step first.'); return; }
  openBook();
};

hud();
startLoop();
if (!S.name) { enterPlace('home'); settings(true); }
else if (nextMission() === 'home') goInside('home');
else goOutside('home');
// Start the speech engine download early (about 100 MB, cached after the first time).


// Hook for automated checks only (add ?test to the address).
if (/[?&]test\b/.test(location.search)) window.__t = { CHARS, P, pet, walk, S, input, cam, camera, game, goInside, goOutside };
