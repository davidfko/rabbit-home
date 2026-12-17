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

export async function transcribe(samples) {
  const t0 = performance.now();
  const r = await asr(samples, { language: 'chinese', task: 'transcribe' });
  return { text: (r.text || '').trim(), secs: ((performance.now() - t0) / 1000).toFixed(1) };
}
