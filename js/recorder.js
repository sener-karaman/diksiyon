// Recorder panel: live level + pitch contour, recording, playback, pronunciation check.
import { h, icon, toast, fmtTime, fmtDate, download, extFor, stamp, toWav } from './util.js';
import { Mic, micSupported, noteName } from './audio.js';
import { Scope } from './scope.js';
import { addRecording, deleteRecording, addWpm, addCheck } from './store.js';
import { speechSupported, listen, compare } from './speech.js';

function pitchStats(points) {
  const hz = points.map(p => p[1]).filter(v => v > 0).sort((a, b) => a - b);
  if (hz.length < 8) return null;
  const q = f => hz[Math.min(hz.length - 1, Math.floor(f * hz.length))];
  const med = q(0.5), lo = q(0.05), hi = q(0.95);
  return { med: Math.round(med), range: +(12 * Math.log2(hi / lo)).toFixed(1) };
}

export class RecorderPanel {
  constructor(host, ctx) {
    this.host = host;
    this.ctx = Object.assign({ mode: 'record', lang: 'tr' }, ctx);
    this.mic = null;
    this.take = null;
    this.timer = 0;
    this.render();
  }

  render() {
    const c = this.ctx;
    this.el = h('div', { class: 'rec-panel' });
    if (!c.embedded) {
      this.el.append(h('div', { class: 'sheet-head' },
        h('h3', {}, c.title || 'Kayıt', c.subtitle ? h('small', {}, c.subtitle) : null),
        h('button', { class: 'icon-btn', title: 'Kapat', 'aria-label': 'Kapat', onclick: () => closeSheet() }, icon('close'))));
    }
    this.targetEl = c.target ? h('div', { class: 'rec-target' }, c.target) : null;
    if (this.targetEl) this.el.append(this.targetEl);

    if (c.mode === 'check') return this.renderCheck();

    if (!micSupported()) {
      this.el.append(h('p', { class: 'empty' }, 'Bu tarayıcı ses kaydını desteklemiyor. Güncel bir Chrome, Edge, Firefox ya da Safari deneyin. Uygulama HTTPS üzerinden (ör. GitHub Pages) açılmalıdır.'));
      this.host.append(this.el);
      return;
    }
    this.video = h('video', { class: 'cam', autoplay: true, muted: true, playsinline: true, hidden: true });
    this.canvas = h('canvas');
    this.readout = h('div', { class: 'readout' }, h('span', {}, 'Perde ', h('b', {}, '—')), h('span', {}, 'Nota ', h('b', {}, '—')));
    this.meter = h('i');
    this.stage = h('div', { class: 'rec-stage' }, this.video,
      h('div', {}, h('div', { class: 'scope' }, this.canvas, this.readout), h('div', { class: 'meter', style: { marginTop: '8px' } }, this.meter),
        h('div', { class: 'legend' }, h('span', {}, h('i', { style: { background: 'var(--accent)' } }), 'Ses perdesi (tonlama)'),
          h('span', {}, h('i', { style: { background: 'var(--amber)' } }), 'Ses gücü'))));
    this.el.append(this.stage);
    this.scope = new Scope(this.canvas);

    this.btn = h('button', { class: 'rec-btn', 'aria-label': 'Kaydı başlat', title: 'Kaydı başlat / durdur', onclick: () => this.toggle() }, h('i'));
    this.time = h('div', { class: 'timer' }, '0.0 sn');
    this.liveBtn = h('button', { class: 'pill', onclick: () => this.toggleLive() }, icon('mic'), 'Canlı izle');
    this.camBtn = h('button', { class: 'pill', onclick: () => this.toggleCam() }, icon('camera'), 'Ayna');
    this.el.append(h('div', { class: 'rec-controls' }, this.btn, this.time, this.liveBtn, this.camBtn));
    this.result = h('div', { class: 'rec-result' });
    this.el.append(this.result);
    if (c.camera) this.toggleCam();
    this.host.append(this.el);
  }

  async ensureMic() {
    if (this.mic) return this.mic;
    try {
      this.mic = await Mic.open();
    } catch (e) {
      toast(e && e.name === 'NotAllowedError' ? 'Mikrofon izni verilmedi.' : 'Mikrofon açılamadı.');
      throw e;
    }
    this.mic.onFrame = f => {
      this.meter.style.width = Math.max(0, Math.min(100, (f.db + 60) * 1.7)) + '%';
      const [p, n] = this.readout.querySelectorAll('b');
      p.textContent = f.hz ? Math.round(f.hz) + ' Hz' : '—';
      n.textContent = f.hz ? noteName(f.hz) : '—';
      if (this.take || this.live) this.scope.push(f);
      if (this.take) this.time.textContent = fmtTime((performance.now() - this.takeStart) / 1000);
    };
    return this.mic;
  }

  async toggleLive() {
    if (this.take) return;
    if (this.live) { this.live = false; this.liveBtn.classList.remove('primary'); this.releaseMicIfIdle(); return; }
    await this.ensureMic();
    this.scope.reset();
    this.live = true;
    this.liveBtn.classList.add('primary');
  }

  async toggleCam() {
    if (this.camStream) {
      this.camStream.getTracks().forEach(t => t.stop());
      this.camStream = null;
      this.video.hidden = true;
      this.stage.classList.remove('with-cam');
      this.camBtn.classList.remove('primary');
      return;
    }
    try {
      this.camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } } });
      this.video.srcObject = this.camStream;
      this.video.hidden = false;
      this.stage.classList.add('with-cam');
      this.camBtn.classList.add('primary');
    } catch {
      toast('Kamera açılamadı.');
    }
  }

  async toggle() {
    if (this.take) return this.stop();
    try { await this.ensureMic(); } catch { return; }
    this.live = false;
    this.liveBtn.classList.remove('primary');
    this.scope.reset();
    this.result.replaceChildren();
    this.take = this.mic.record();
    this.takeStart = performance.now();
    this.btn.classList.add('on');
    this.btn.setAttribute('aria-label', 'Kaydı durdur');
  }

  async stop() {
    const take = this.take;
    this.take = null;
    this.btn.classList.remove('on');
    this.btn.setAttribute('aria-label', 'Kaydı başlat');
    const { blob, duration } = await take.stop();
    this.scope.freeze();
    if (duration < 0.4 || !blob.size) { toast('Kayıt çok kısa.'); return; }
    const c = this.ctx;
    const pitch = this.scope.export();
    const rec = { key: c.key || 'studyo', lang: c.lang, title: c.title || 'Serbest kayıt', duration, mime: blob.type, blob, pitch };
    if (c.words) rec.wpm = Math.round(c.words / (duration / 60));
    await addRecording(rec);
    if (rec.wpm) addWpm(rec.key, rec.wpm);
    this.showResult(rec);
    c.onSaved && c.onSaved(rec);
  }

  showResult(rec) {
    const url = URL.createObjectURL(rec.blob);
    const st = pitchStats(rec.pitch || []);
    const stats = [h('div', { class: 'stat' }, h('b', {}, fmtTime(rec.duration)), 'süre')];
    if (rec.wpm) stats.push(h('div', { class: 'stat' }, h('b', {}, rec.wpm), 'kelime / dakika'));
    if (st) {
      stats.push(h('div', { class: 'stat' }, h('b', {}, st.med + ' Hz'), 'ortalama perde'));
      stats.push(h('div', { class: 'stat', title: '5. ve 95. yüzdelik arasındaki perde aralığı' }, h('b', {}, st.range + ' yarım ton'),
        st.range < 4 ? 'tonlama dar: daha canlı okuyun' : st.range > 14 ? 'tonlama çok geniş' : 'tonlama aralığı'));
    }
    this.result.replaceChildren(
      h('audio', { controls: true, src: url }),
      h('div', { class: 'stat-row' }, stats),
      h('div', { class: 'stat-row' },
        h('button', { class: 'pill', onclick: () => download(rec.blob, `diksiyon_${rec.key}_${stamp()}.${extFor(rec.mime)}`) }, icon('download'), 'İndir'),
        h('button', { class: 'pill', onclick: async () => download(await toWav(rec.blob), `diksiyon_${rec.key}_${stamp()}.wav`) }, icon('download'), 'WAV'),
        h('button', { class: 'pill', onclick: async () => { await deleteRecording(rec.id); this.result.replaceChildren(h('p', { class: 'muted' }, 'Kayıt silindi.')); } }, icon('trash'), 'Sil'),
        h('span', { class: 'muted', style: { alignSelf: 'center', fontSize: '13px' } }, 'Kaydedildi · ' + fmtDate(rec.created))));
  }

  // ---------------- pronunciation check
  renderCheck() {
    const c = this.ctx;
    if (!speechSupported) {
      this.el.append(h('p', { class: 'empty' }, 'Bu tarayıcı konuşma tanımayı desteklemiyor. Telaffuz kontrolü için Chrome, Edge ya da Safari kullanın.'));
      this.host.append(this.el);
      return;
    }
    this.heard = h('p', { class: 'muted', style: { minHeight: '24px' } }, 'Düğmeye basın, metni bir kez okuyun, sonra durdurun.');
    this.btn = h('button', { class: 'rec-btn', 'aria-label': 'Dinlemeyi başlat', onclick: () => this.toggleCheck() }, h('i'));
    this.scoreEl = h('div', { class: 'stat-row' });
    this.el.append(h('div', { class: 'rec-controls' }, this.btn, h('div', {}, h('b', {}, 'Telaffuz kontrolü'),
      h('div', { class: 'muted', style: { fontSize: '13px' } }, c.lang === 'en' ? 'İngilizce (ABD) konuşma tanıma' : 'Türkçe konuşma tanıma'))), this.heard, this.scoreEl,
      h('p', { class: 'muted', style: { fontSize: '12.5px' } }, 'Not: Konuşma tanıma tarayıcının servisiyle yapılır; Chrome\'da ses Google sunucularında işlenir. Kırmızı kelimeler tanınamayanlardır: büyük olasılıkla o kelimedeki sesi düzeltmeniz gerekir.'));
    this.host.append(this.el);
  }

  async toggleCheck() {
    if (this.listening) { this.listening.stop(); return; }
    const c = this.ctx;
    this.btn.classList.add('on');
    this.targetEl.innerHTML = '';
    this.targetEl.textContent = c.target;
    this.scoreEl.replaceChildren();
    this.listening = listen(c.lang, t => { this.heard.textContent = '“' + t + '”'; });
    try {
      const heard = await this.listening.done;
      if (!heard) { this.heard.textContent = 'Hiçbir şey duyulmadı. Tekrar deneyin.'; return; }
      const r = compare(c.target, heard, c.lang);
      this.targetEl.innerHTML = r.html;
      this.heard.textContent = 'Duyulan: “' + heard + '”';
      this.scoreEl.replaceChildren(h('div', { class: 'stat' }, h('b', {}, '%' + r.score), r.score >= 90 ? 'harika!' : r.score >= 70 ? 'iyi, kırmızıları çalışın' : 'yavaşlayın ve tekrar deneyin'));
      addCheck(c.key, r.score);
    } catch (e) {
      this.heard.textContent = e.message;
    } finally {
      this.listening = null;
      this.btn.classList.remove('on');
    }
  }

  releaseMicIfIdle() {
    if (!this.take && !this.live && this.mic) { this.mic.close(); this.mic = null; this.meter.style.width = '0'; }
  }

  async destroy() {
    if (this.take) await this.stop().catch(() => {});
    if (this.listening) this.listening.stop();
    if (this.mic) this.mic.close();
    if (this.camStream) this.camStream.getTracks().forEach(t => t.stop());
    if (this.scope) this.scope.destroy();
    this.el.remove();
  }
}

// ------------------------------------------------------------------ bottom sheet
let current = null;
export async function openSheet(ctx) {
  await closeSheet();
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-label': ctx.title || 'Kayıt' });
  document.body.append(sheet);
  current = { sheet, panel: new RecorderPanel(sheet, ctx) };
  return current.panel;
}
export async function closeSheet() {
  if (!current) return;
  const c = current;
  current = null;
  await c.panel.destroy();
  c.sheet.remove();
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
