// Canvas display: scrolling pitch contour (intonation) + loudness envelope.
const LO = 60, HI = 480;

export class Scope {
  constructor(canvas, { window = 8 } = {}) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.win = window;        // seconds visible while live
    this.track = [];          // {t, hz, db}
    this.t0 = null;
    this.frozen = false;
    this._resize = this._resize.bind(this);
    this._ro = new ResizeObserver(this._resize);
    this._ro.observe(canvas);
    this._resize();
  }

  _resize() {
    const r = this.c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.c.width = Math.max(10, r.width * dpr);
    this.c.height = Math.max(10, r.height * dpr);
    this.dpr = dpr;
    this.draw();
  }

  reset() { this.track = []; this.t0 = null; this.frozen = false; this.draw(); }

  push(f) {
    if (this.frozen) return;
    if (this.t0 == null) this.t0 = f.t;
    this.track.push({ t: f.t - this.t0, hz: f.hz, db: f.db });
    if (this.track.length > 60 * 60 * 3) this.track.shift();
    this.draw();
  }

  freeze() { this.frozen = true; this.draw(); }

  /** compact copy of the contour to store with a recording */
  export(maxPoints = 600) {
    const tr = this.track;
    if (!tr.length) return [];
    const step = Math.max(1, Math.ceil(tr.length / maxPoints));
    const out = [];
    for (let i = 0; i < tr.length; i += step) out.push([+tr[i].t.toFixed(2), Math.round(tr[i].hz), Math.round(tr[i].db)]);
    return out;
  }

  load(points) { this.track = (points || []).map(([t, hz, db]) => ({ t, hz, db })); this.frozen = true; this.draw(); }

  draw() {
    const { g, c } = this;
    const W = c.width, H = c.height, dpr = this.dpr || 1;
    const css = getComputedStyle(document.documentElement);
    const line = css.getPropertyValue('--line').trim() || '#ddd';
    const muted = css.getPropertyValue('--muted').trim() || '#888';
    const accent = css.getPropertyValue('--accent').trim() || '#1f5f8b';
    const amber = css.getPropertyValue('--amber').trim() || '#e9b44c';
    g.clearRect(0, 0, W, H);
    const top = 26 * dpr, envH = H * 0.24, pitchH = H - envH - top - 6 * dpr;
    const yHz = hz => top + pitchH * (1 - (Math.log(hz / LO) / Math.log(HI / LO)));
    // grid
    g.font = `${11 * dpr}px system-ui, sans-serif`;
    g.fillStyle = muted; g.strokeStyle = line; g.lineWidth = 1;
    for (const f of (H / dpr < 170 ? [100, 200, 400] : [100, 150, 200, 300, 400])) {
      const y = Math.round(yHz(f)) + 0.5;
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      g.fillText(f + ' Hz', W - 46 * dpr, y - 3 * dpr);
    }
    const tr = this.track;
    if (!tr.length) return;
    const tEnd = tr[tr.length - 1].t;
    let t0, t1;
    if (this.frozen) { t0 = 0; t1 = Math.max(tEnd, 1); }
    else { t1 = Math.max(tEnd, this.win); t0 = t1 - this.win; }
    const x = t => ((t - t0) / (t1 - t0)) * W;
    // loudness envelope
    g.fillStyle = amber;
    g.globalAlpha = 0.55;
    const bw = Math.max(1, W / Math.max(60, (t1 - t0) * 30));
    for (const p of tr) {
      if (p.t < t0) continue;
      const v = Math.max(0, Math.min(1, (p.db + 60) / 60));
      const hgt = v * envH;
      g.fillRect(x(p.t), H - hgt, bw, hgt);
    }
    g.globalAlpha = 1;
    // pitch contour
    g.strokeStyle = accent; g.lineWidth = 3 * dpr; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath();
    let prev = null;
    for (const p of tr) {
      if (p.t < t0) continue;
      if (!p.hz) { prev = null; continue; }
      const px = x(p.t), py = yHz(Math.min(HI, Math.max(LO, p.hz)));
      if (prev && p.t - prev.t < 0.12) g.lineTo(px, py); else g.moveTo(px, py);
      prev = p;
    }
    g.stroke();
  }

  destroy() { this._ro.disconnect(); }
}
