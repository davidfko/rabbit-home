# Rabbit Home

An original 3D pet game for learning Traditional Chinese characters and Putonghua on iPad.
Phase 0: name a rabbit, choose its home, and play one breakfast mission (write 水, find 菜, say 吃菜).

Play: open the GitHub Pages link in Safari on the iPad, then Share > Add to Home Screen.

## How it is built
- `src/main.js` is the game; `src/index.html` is the page around it.
- `npm install && npm run build` bundles everything into one file, `index.html`, which GitHub Pages serves.
- Libraries: three.js (3D), Hanzi Writer (stroke-order checking, character data under the Arphic Public License).
- Progress is saved only on the device (browser storage). Nothing is uploaded.
