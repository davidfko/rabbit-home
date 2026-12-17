# Rabbit Home

An original 3D pet game for learning Traditional Chinese characters and Putonghua on iPad.

Phase 1 (v1.0): walk your rabbit around a small town with a home, a market, a park and a friend's house.
Chapter 1 teaches 10 characters (水 菜 吃 買 錢 球 玩 你 好 家) through missions that check reading,
writing (stroke order), listening and speaking. Coins, levels, a character book with practice, and a shop
for home decorations.

Play: open the GitHub Pages link in Safari on the iPad, then Share > Add to Home Screen.

## How it is built
- `src/main.js` starts the game. `src/town.js` is the town and walking, `src/places.js` the four places,
  `src/missions.js` the chapter 1 missions, `src/ui.js` the cards (learn, write, quiz, speak),
  `src/whisper.js` the in-page speech engine, `src/state.js` the save data, `src/scene.js` and `src/models.js` the 3D.
- `npm install && npm run build` bundles everything into one file, `index.html`, which GitHub Pages serves.
- Libraries: three.js (3D), Hanzi Writer (stroke-order checking, character data under the Arphic Public License),
  pinyin-pro (comparing what was said by sound), Transformers.js with the Whisper base model (speech, loaded from a CDN).
- Progress is saved only on the device (browser storage). Speech is processed on the iPad. Nothing is uploaded.
- Add `?test` to the address to expose a hook used by automated checks.
