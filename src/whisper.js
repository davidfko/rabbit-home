// Experimental: speech recognition that runs inside the page (Whisper model),
// so it does not depend on Safari's built-in speech recognition.
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
const MODEL = 'onnx-community/whisper-base';

let asr = null, loading = null, device = '';

export function engineInfo() { return device; }

export async function loadEngine(onProgress) {
  if (asr) return asr;
  if (loading) return loading;
  loading = (async () => {
    const url = LIB;
    const T = await import(url);
    const files = {};
    const progress_callback = (p) => {
      if (p.status === 'progress' && p.total) {
        files[p.file] = [p.loaded, p.total];
        const vals = Object.values(files);
        const loaded = vals.reduce((a, [l]) => a + l, 0), total = vals.reduce((a, [, t]) => a + t, 0);
        onProgress(Math.round(loaded / 1048576), Math.round(total / 1048576));
      }
    };
    const tryMake = (dev, dtype) => T.pipeline('automatic-speech-recognition', MODEL, { device: dev, dtype, progress_callback });
    if (navigator.gpu) {
      try { asr = await tryMake('webgpu', { encoder_model: 'fp32', decoder_model_merged: 'q4' }); device = 'webgpu'; return asr; } catch (e) { device = 'webgpu failed (' + (e.message || e) + '), '; }
    }
    asr = await tryMake('wasm', 'q8'); device += 'wasm';
    return asr;
  })();
  try { return await loading; } catch (e) { loading = null; throw e; }
}

// Free the engine's memory (it reloads from the cache in a few seconds when needed again).
export async function unloadEngine() {
  const a = asr; asr = null; loading = null; device = '';
  if (a && a.dispose) { try { await a.dispose(); } catch {} }
}

// Record from the microphone for `ms` milliseconds; returns 16 kHz mono samples.
export async function record(ms) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  const rec = new MediaRecorder(stream);
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  const stopped = new Promise((res) => { rec.onstop = res; });
  rec.start();
  await new Promise((r) => setTimeout(r, ms));
  rec.stop();
  await stopped;
  stream.getTracks().forEach((t) => t.stop());
  const buf = await new Blob(chunks, { type: rec.mimeType }).arrayBuffer();
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  const decoded = await ctx.decodeAudioData(buf);
  ctx.close();
  const len = Math.ceil(decoded.duration * 16000);
  const off = new OfflineAudioContext(1, len, 16000);
  const src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination); src.start();
  const out = await off.startRendering();
  return out.getChannelData(0);
}

// Loudness check, so silence is not turned into words.
export function loudness(samples) {
  let sum = 0; for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / Math.max(1, samples.length));
}

let promptMode = 'not tried';
export function promptInfo() { return promptMode; }

// Transcribe. With `hint` (the words this task expects), the engine is steered toward them,
// which stops it guessing common phrases like 吃饭 when she says 吃菜.
export async function transcribe(samples, hint) {
  const t0 = performance.now();
  const done = (text) => ({ text: (text || '').trim(), secs: ((performance.now() - t0) / 1000).toFixed(1) });
  if (hint && !promptMode.startsWith('failed')) {
    try {
      const tk = asr.tokenizer;
      const id = (t) => (tk._tokenizer && tk._tokenizer.token_to_id ? tk._tokenizer.token_to_id(t) : undefined) ?? (tk.model && tk.model.tokens_to_ids ? tk.model.tokens_to_ids.get(t) : undefined);
      const ids = ['<|startofprev|>', '<|startoftranscript|>', '<|zh|>', '<|transcribe|>', '<|notimestamps|>'].map(id);
      if (ids.some((x) => x == null)) throw new Error('special tokens not found');
      const enc = tk.encode(' ' + hint, { add_special_tokens: false });
      const promptIds = Array.isArray(enc) ? enc : (enc.input_ids || enc.ids);
      const init = [ids[0], ...promptIds.map(Number), ids[1], ids[2], ids[3], ids[4]];
      const feats = await asr.processor(samples);
      const out = await asr.model.generate({ inputs: feats.input_features, decoder_input_ids: init, max_new_tokens: 24 });
      const seq = (out.sequences || out)[0].tolist().map(Number);
      const after = seq.lastIndexOf(ids[4]);
      let text = tk.decode(seq.slice(after + 1), { skip_special_tokens: true }).trim();
      if (text.startsWith(hint.trim())) text = text.slice(hint.trim().length); // never count the hint itself
      promptMode = 'working';
      return done(text);
    } catch (e) {
      promptMode = 'failed: ' + (e.message || e);
    }
  }
  const r = await asr(samples, { language: 'chinese', task: 'transcribe' });
  return done(r.text);
}
