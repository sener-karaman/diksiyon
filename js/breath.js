// Breath trainer (paced breathing) and sustained-sound timer (MPT, s/z ratio).
import { h, icon, toast, dayKey } from './util.js';
import { Mic, micSupported, beep } from './audio.js';
import { progress, addMeasure, logActivity, setting } from './store.js';
import { lineChart } from './chart.js';

const PATTERNS = [
  { id: '448', name: '4 · 4 · 8', phases: [['Nefes al', 4, 'in'], ['Tut', 4, 'hold'], ['Ver (sss)', 8, 'out']] },
  { id: '4412', name: '4 · 4 · 12', phases: [['Nefes al', 4, 'in'], ['Tut', 4, 'hold'], ['Ver (sss)', 12, 'out']] },
  { id: '4416', name: '4 · 4 · 16', phases: [['Nefes al', 4, 'in'], ['Tut', 4, 'hold'], ['Ver (sss)', 16, 'out']] },
  { id: '46', name: 'Sakin 4 · 6', phases: [['Nefes al', 4, 'in'], ['Ver', 6, 'out']] },
];

let cleanup = [];
export function unmountBreath() { cleanup.forEach(f => f()); cleanup = []; }

export function mountBreath(root, mode = 'ritim') {
  unmountBreath();
  const seg = h('div', { class: 'seg', role: 'tablist' },
    h('button', { 'aria-pressed': String(mode === 'ritim'), onclick: () => (location.hash = '#/nefes/ritim') }, 'Nefes ritmi'),
    h('button', { 'aria-pressed': String(mode === 'sure'), onclick: () => (location.hash = '#/nefes/sure') }, 'Süre ölçer · s/z'));
  const body = h('div');
  root.replaceChildren(
    h('div', { class: 'view-head' }, h('div', {}, h('h1', {}, 'Nefes'),
      h('p', {}, mode === 'ritim' ? 'Karın nefesiyle, sayarak nefes alıp verin. Omuzlarınız kıpırdamasın.' : 'Bir sesi tek nefeste ne kadar sürdürebildiğinizi ölçün. Uygulama sesinizin başladığı ve bittiği anı kendisi algılar.')), seg),
    body);
  if (mode === 'sure') mountTimer(body); else mountPacer(body);
}

// ------------------------------------------------------------------ paced breathing
function mountPacer(root) {
  let pattern = PATTERNS[0], rounds = 8, running = false, timer = 0;
  const orb = h('div', { class: 'orb' });
  const label = h('div', { class: 'orb-label' }, h('b', {}, 'Hazır'), h('span', {}, ''));
  const roundEl = h('div', { class: 'muted', style: { textAlign: 'center' } }, '');
  const startBtn = h('button', { class: 'pill primary', style: { fontSize: '16px', padding: '10px 22px' }, onclick: () => (running ? stop() : start()) }, icon('play'), 'Başlat');
  const patSeg = h('div', { class: 'seg' }, PATTERNS.map(p => h('button', { 'aria-pressed': String(p === pattern), onclick: e => {
    if (running) return;
    pattern = p; patSeg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
  } }, p.name)));
  const roundsInp = h('input', { type: 'number', min: 1, max: 40, value: rounds, style: { width: '70px', padding: '6px', borderRadius: '8px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--ink)' }, onchange: e => (rounds = Math.max(1, Math.min(40, +e.target.value || 8))) });
  const beepChk = h('input', { type: 'checkbox', checked: setting('beep') !== false, onchange: e => setting('beep', e.target.checked) });

  root.append(h('div', { class: 'breath' },
    h('div', { class: 'card' }, h('div', { class: 'orb-wrap' }, orb, label), roundEl,
      h('div', { style: { display: 'flex', justifyContent: 'center', marginTop: '12px' } }, startBtn)),
    h('div', { class: 'card' },
      h('h3', { style: { marginTop: 0 } }, 'Ayarlar'),
      h('p', { class: 'muted' }, 'Kalıp'), patSeg,
      h('p', { class: 'check-row', style: { marginTop: '16px' } }, 'Tur sayısı ', roundsInp),
      h('label', { class: 'check-row' }, beepChk, 'Geçişlerde kısa ses'),
      h('div', { class: 'note', style: { marginTop: '16px', padding: '12px 14px', borderRadius: '12px', background: 'var(--accent-soft)', fontSize: '14.5px' } },
        h('b', {}, 'Nasıl? '), '"Nefes al" sırasında burundan, karnınızı ve alt kaburgalarınızı genişleterek alın. "Tut" sırasında boğazınızı kapatmadan bekleyin. "Ver" sırasında dişleriniz aralıkken ince ve eşit bir "sss" ile verin. Rahatladıkça 4·4·12 ve 4·4·16\'ya geçin.'))));

  function setOrb(scale, secs) {
    orb.style.transitionDuration = secs + 's';
    orb.style.transform = `scale(${scale})`;
  }
  function start() {
    running = true;
    startBtn.replaceChildren(icon('stop'), 'Durdur');
    let r = 0, phase = 0, left = 0;
    const next = () => {
      if (!running) return;
      if (phase >= pattern.phases.length) { phase = 0; r++; }
      if (r >= rounds) { finish(); return; }
      const [name, secs, kind] = pattern.phases[phase];
      label.firstChild.textContent = name;
      roundEl.textContent = `Tur ${r + 1} / ${rounds}`;
      if (setting('beep') !== false) beep(kind === 'in' ? 620 : kind === 'hold' ? 520 : 440);
      setOrb(kind === 'in' ? 2.1 : kind === 'hold' ? 2.1 : 1, kind === 'hold' ? 0.2 : secs);
      left = secs;
      label.lastChild.textContent = left;
      const tick = () => {
        if (!running) return;
        left--;
        if (left <= 0) { phase++; next(); return; }
        label.lastChild.textContent = left;
        timer = setTimeout(tick, 1000);
      };
      timer = setTimeout(tick, 1000);
    };
    next();
  }
  function finish() {
    stop();
    label.firstChild.textContent = 'Bitti!';
    roundEl.textContent = `${rounds} tur tamamlandı.`;
    logActivity({ breath: 1 });
    toast('Nefes çalışması kaydedildi.');
  }
  function stop() {
    running = false;
    clearTimeout(timer);
    startBtn.replaceChildren(icon('play'), 'Başlat');
    setOrb(1, 0.6);
    label.firstChild.textContent = 'Hazır';
    label.lastChild.textContent = '';
  }
  cleanup.push(() => { running = false; clearTimeout(timer); });
}

// ------------------------------------------------------------------ sustained-sound timer
const SOUNDS = [
  { type: 'a', label: '"aaa"', help: 'Rahat bir perde ve şiddette "aaaa" deyin. Azami ses süreniz.' },
  { type: 's', label: '"sss"', help: 'İnce ve eşit bir "ssss". Nefes kontrolü.' },
  { type: 'z', label: '"zzz"', help: 'Eşit bir "zzzz". s/z oranı için.' },
];

function mountTimer(root) {
  if (!micSupported()) { root.append(h('p', { class: 'empty' }, 'Bu tarayıcı mikrofonu desteklemiyor.')); return; }
  let snd = SOUNDS[0], mic = null, state = 'idle';
  const num = h('div', { class: 'big-num' }, '0.0', h('small', {}, ' sn'));
  const status = h('p', { class: 'muted', style: { minHeight: '24px' } }, 'Başlat\'a basın.');
  const lvl = h('i'), thrMark = h('b');
  const thr = h('div', { class: 'thr', title: 'Ses seviyesi; kırmızı çizgi algılama eşiği' }, lvl, thrMark);
  const startBtn = h('button', { class: 'pill primary', style: { fontSize: '16px', padding: '10px 22px' }, onclick: () => (state === 'idle' ? begin() : end(true)) }, icon('play'), 'Başlat');
  const help = h('p', {}, snd.help);
  const seg = h('div', { class: 'seg' }, SOUNDS.map(s => h('button', { 'aria-pressed': String(s === snd), onclick: e => {
    if (state !== 'idle') return;
    snd = s; help.textContent = s.help;
    seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
  } }, s.label)));
  const results = h('div');
  const chartBox = h('div', { class: 'chart' });

  root.append(h('div', { class: 'breath' },
    h('div', { class: 'card' }, seg, help, num, thr, status, startBtn,
      h('p', { class: 'muted', style: { fontSize: '13px', marginTop: '14px' } }, 'Önce 1 saniye sessiz kalın: uygulama ortam gürültüsünü ölçer. Sonra derin nefes alıp sesi başlatın. Ses kesilince süre otomatik durur. Her sesi 2–3 kez deneyin; en iyi süre esas alınır.')),
    h('div', { class: 'card' }, h('h3', { style: { marginTop: 0 } }, 'Bugünkü sonuçlar'), results, h('h3', {}, 'Geçmiş'), chartBox)));
  renderResults();

  async function begin() {
    try { mic = await Mic.open(); } catch { toast('Mikrofon açılamadı.'); return; }
    state = 'calib';
    startBtn.replaceChildren(icon('stop'), 'Durdur');
    status.textContent = 'Sessiz kalın… ortam ölçülüyor';
    num.firstChild.textContent = '0.0';
    let noise = [], ema = 0, onAt = 0, lastLoud = 0, threshold = 0.02;
    const t0 = performance.now();
    mic.onFrame = f => {
      ema = ema ? ema * 0.7 + f.rms * 0.3 : f.rms;
      const now = performance.now();
      const pct = v => Math.max(0, Math.min(100, (20 * Math.log10(Math.max(v, 1e-5)) + 70) * 1.43));
      lvl.style.width = pct(ema) + '%';
      if (state === 'calib') {
        noise.push(ema);
        if (now - t0 > 1000) {
          noise.sort((a, b) => a - b);
          const floor = noise[Math.floor(noise.length * 0.9)] || 0.003;
          threshold = Math.max(0.01, floor * 3.2);
          thrMark.style.left = pct(threshold) + '%';
          state = 'wait';
          status.textContent = 'Hazır! Nefes alın ve ' + snd.label + ' sesini başlatın.';
        }
      } else if (state === 'wait') {
        if (ema > threshold) { state = 'on'; onAt = now; lastLoud = now; status.textContent = 'Devam… sesi eşit tutun'; }
      } else if (state === 'on') {
        if (ema > threshold * 0.8) lastLoud = now;
        num.firstChild.textContent = ((now - onAt) / 1000).toFixed(1);
        if (now - lastLoud > 350) {
          const secs = (lastLoud - onAt) / 1000;
          num.firstChild.textContent = secs.toFixed(1);
          end(false, secs);
        }
      }
    };
  }

  function end(cancelled, secs) {
    if (mic) { mic.close(); mic = null; }
    const was = state;
    state = 'idle';
    startBtn.replaceChildren(icon('play'), 'Başlat');
    lvl.style.width = '0';
    if (cancelled || was !== 'on' || !secs) { status.textContent = cancelled ? 'Durduruldu.' : 'Başlat\'a basın.'; return; }
    if (secs < 1) { status.textContent = 'Çok kısa algılandı, tekrar deneyin.'; return; }
    addMeasure(snd.type, secs);
    status.textContent = `${snd.label}: ${secs.toFixed(1)} saniye kaydedildi.`;
    renderResults();
  }

  function renderResults() {
    const p = progress(), today = dayKey();
    const best = type => {
      const v = p.measures.filter(m => m.type === type && dayKey(new Date(m.t)) === today).map(m => m.value);
      return v.length ? Math.max(...v) : null;
    };
    const a = best('a'), s = best('s'), z = best('z');
    const stat = (v, l) => h('div', { class: 'stat' }, h('b', {}, v == null ? '—' : v.toFixed(1) + ' sn'), l);
    const items = [stat(a, 'aaa (azami ses süresi)'), stat(s, 'sss'), stat(z, 'zzz')];
    let note = null;
    if (s && z) {
      const r = s / z;
      items.push(h('div', { class: 'stat' }, h('b', {}, r.toFixed(2)), 's/z oranı'));
      note = h('p', { class: 'muted', style: { fontSize: '13.5px' } }, r <= 1.2
        ? 's/z oranınız 1\'e yakın: s ve z seslerini benzer sürelerde sürdürebiliyorsunuz.'
        : r <= 1.4 ? 'Oran 1\'in biraz üzerinde. z sesini nefes desteğiyle uzatmaya çalışın ve birkaç gün sonra tekrar ölçün.'
          : 'Oran 1,4\'ün üzerinde. Bir kez yüksek çıkması önemli değildir; birkaç gün üst üste yüksek çıkıyorsa ya da sesinizde süregiden bir sorun varsa bir KBB uzmanına danışın. Bu ölçüm tanı koymaz.');
    }
    results.replaceChildren(h('div', { class: 'stat-row' }, items), note || '');
    // history: best per day per type
    const days = {};
    for (const m of p.measures) {
      const d = dayKey(new Date(m.t));
      days[d] = days[d] || {};
      days[d][m.type] = Math.max(days[d][m.type] || 0, m.value);
    }
    const keys = Object.keys(days).sort();
    chartBox.replaceChildren(keys.length
      ? lineChart(keys.map(k => k.slice(5)), [
        { name: 'aaa', color: 'var(--accent)', values: keys.map(k => days[k].a ?? null) },
        { name: 'sss', color: 'var(--ok)', values: keys.map(k => days[k].s ?? null) },
        { name: 'zzz', color: 'var(--amber)', values: keys.map(k => days[k].z ?? null) },
      ], 'sn')
      : h('p', { class: 'muted' }, 'Ölçüm yaptıkça burada günlük en iyi süreleriniz görünecek.'));
  }
  cleanup.push(() => { if (mic) mic.close(); mic = null; });
}
