// Microphone, level metering, pitch tracking and recording.
import { setting } from './store.js';

const AC = window.AudioContext || window.webkitAudioContext;

export function micSupported() {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder && AC);
}

export function pickMime() {
  const c = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/aac'];
  for (const m of c) if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) return m;
  return '';
}

/**
 * Mic: opens the microphone and exposes a per-frame analysis callback.
 *   const mic = await Mic.open(); mic.onFrame = ({rms, db, hz}) => ...; mic.close();
 */
export class Mic {
  static async open() {
    const raw = setting('raw') !== false;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: !raw, noiseSuppression: !raw, autoGainControl: !raw, channelCount: 1 },
    });
    return new Mic(stream);
  }

  constructor(stream) {
    this.stream = stream;
    this.ctx = new AC();
    this.src = this.ctx.createMediaStreamSource(stream);
    this.an = this.ctx.createAnalyser();
    this.an.fftSize = 2048;
    this.an.smoothingTimeConstant = 0;
    this.src.connect(this.an);
    this.buf = new Float32Array(this.an.fftSize);
    this.onFrame = null;
    this._raf = 0;
    this._k = 0;
    this.lastHz = 0;
    this.ctx.resume && this.ctx.resume();
    this._loop = this._loop.bind(this);
    this._raf = requestAnimationFrame(this._loop);
  }

  _loop() {
    this._raf = requestAnimationFrame(this._loop);
    this.an.getFloatTimeDomainData(this.buf);
    let s = 0;
    for (let i = 0; i < this.buf.length; i++) s += this.buf[i] * this.buf[i];
    const rms = Math.sqrt(s / this.buf.length);
    const db = rms > 0 ? 20 * Math.log10(rms) : -100;
    // pitch every second frame (cheap enough for phones)
    if ((this._k++ & 1) === 0) this.lastHz = detectPitch(this.buf, this.ctx.sampleRate, rms);
    if (this.onFrame) this.onFrame({ rms, db, hz: this.lastHz, t: this.ctx.currentTime });
  }

  record() {
    const mime = pickMime();
    const mr = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
    const chunks = [];
    mr.ondataavailable = e => e.data && e.data.size && chunks.push(e.data);
    const started = performance.now();
    mr.start(250);
    return {
      mime: mr.mimeType || mime,
      stop: () => new Promise(res => {
        mr.onstop = () => res({ blob: new Blob(chunks, { type: mr.mimeType || mime || 'audio/webm' }), duration: (performance.now() - started) / 1000 });
        if (mr.state !== 'inactive') mr.stop(); else mr.onstop();
      }),
    };
  }

  close() {
    cancelAnimationFrame(this._raf);
    this.onFrame = null;
    try { this.src.disconnect(); } catch {}
    this.stream.getTracks().forEach(t => t.stop());
    this.ctx.close && this.ctx.close();
  }
}

/**
 * Pitch detection with a simplified YIN on a 2× decimated frame.
 * Returns frequency in Hz (70–500) or 0 when unvoiced/silent.
 */
export function detectPitch(buf, sr, rms) {
  if (rms < 0.012) return 0;
  const half = Math.floor(buf.length / 2);
  const x = new Float32Array(half);
  for (let i = 0; i < half; i++) x[i] = (buf[2 * i] + buf[2 * i + 1]) * 0.5;
  const fs = sr / 2;
  const minLag = Math.floor(fs / 500), maxLag = Math.min(Math.floor(fs / 70), half - 32);
  const W = half - maxLag;
  if (W < 64) return 0;
  const d = new Float32Array(maxLag + 1);
  for (let tau = 1; tau <= maxLag; tau++) {
    let s = 0;
    for (let i = 0; i < W; i++) { const v = x[i] - x[i + tau]; s += v * v; }
    d[tau] = s;
  }
  let run = 0;
  d[0] = 1;
  for (let tau = 1; tau <= maxLag; tau++) { run += d[tau]; d[tau] = run ? d[tau] * tau / run : 1; }
  let tau = -1;
  for (let t = minLag; t <= maxLag; t++) {
    if (d[t] < 0.15) { while (t + 1 <= maxLag && d[t + 1] < d[t]) t++; tau = t; break; }
  }
  if (tau < 0) return 0;
  let better = tau;
  if (tau > 1 && tau < maxLag) {
    const a = d[tau - 1], b = d[tau], c = d[tau + 1];
    const den = a + c - 2 * b;
    if (den) better = tau + (a - c) / (2 * den);
  }
  const hz = fs / better;
  return hz >= 65 && hz <= 520 ? hz : 0;
}

const NOTES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
export function noteName(hz) {
  if (!hz) return '';
  const n = Math.round(12 * Math.log2(hz / 440)) + 57;
  return NOTES[((n % 12) + 12) % 12] + Math.floor(n / 12);
}

// Soft beep for the breath trainer
let beepCtx;
export function beep(freq = 660, dur = 0.12, vol = 0.12) {
  try {
    beepCtx = beepCtx || new AC();
    const o = beepCtx.createOscillator(), g = beepCtx.createGain();
    o.frequency.value = freq; o.type = 'sine';
    g.gain.setValueAtTime(0, beepCtx.currentTime);
    g.gain.linearRampToValueAtTime(vol, beepCtx.currentTime + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, beepCtx.currentTime + dur);
    o.connect(g).connect(beepCtx.destination);
    o.start(); o.stop(beepCtx.currentTime + dur + 0.02);
  } catch {}
}
