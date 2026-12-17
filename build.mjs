import { build } from 'esbuild';
import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: ['safari16'], loader: { '.json': 'json' }, write: false, charset: 'utf8' });
let js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync('src/index.html', 'utf8').replace('/*BUNDLE*/', () => js);

fs.writeFileSync('index.html', html);
console.log('size', (html.length / 1024).toFixed(0), 'KB');
