// Interactive sound map: vocal-tract section + vowel chart + sound cards.
import { h, icon, speak } from './util.js';
import { loadSounds, loadSvg } from './data.js';
import { openSheet } from './recorder.js';

const TR_SLUG = { 'ç': 'c2', 'ş': 's2', 'ğ': 'g2', 'ı': 'i2', 'ö': 'o2', 'ü': 'u2' };
const trSlug = s => [...s].map(c => TR_SLUG[c] || c).join('');

// vowel chart coordinates (x: front→back, y: high→low) in a 300×230 box
const VPOS = {
  tr: { i: [52, 40], 'ü': [86, 40], 'ı': [222, 40], u: [256, 40], e: [92, 112], 'ö': [126, 112], o: [250, 112], a: [178, 200] },
  en: { 'iː': [50, 38], 'ɪ': [84, 64], e: [92, 114], 'æ': [112, 182], 'ə': [164, 124], 'ɜːr': [180, 96], 'ʌ': [192, 166], 'ɑː': [250, 204], 'ɔː': [248, 142], 'ʊ': [218, 64], 'uː': [256, 38] },
};
const DIPH = { 'eɪ': [[92, 114], [84, 64]], 'aɪ': [[150, 204], [84, 64]], 'ɔɪ': [[248, 142], [84, 64]], 'aʊ': [[150, 204], [218, 64]], 'oʊ': [[246, 112], [218, 64]] };

function anchorFor(lang, id, data) {
  if (lang === 'tr') return 'snd-tr-' + trSlug(id);
  let v = 0, c = 0;
  for (const [gi, g] of data.groups.entries()) {
    for (const m of g.members) {
      if (gi < 3) v++; else c++;
      if (m === id) return gi < 3 ? `snd-en-v${String(v).padStart(2, '0')}` : `snd-en-c${String(c).padStart(2, '0')}`;
    }
  }
  return '';
}

function vowelChart(lang) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 300 236');
  svg.classList.add('vchart');
  const el = (tag, attrs, text) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text) e.textContent = text; svg.append(e); return e; };
  el('path', { d: 'M30 24 L280 24 L280 220 L120 220 Z', fill: '#f8f3ea', stroke: '#cfc6b5', 'stroke-width': 1.5 });
  el('line', { x1: 75, y1: 96, x2: 280, y2: 96, stroke: '#e2dacb' });
  el('line', { x1: 98, y1: 160, x2: 280, y2: 160, stroke: '#e2dacb' });
  el('text', { x: 30, y: 16, style: 'font:600 10px system-ui;fill:#8a8f9c' }, 'ÖN (dil önde)');
  el('text', { x: 280, y: 16, 'text-anchor': 'end', style: 'font:600 10px system-ui;fill:#8a8f9c' }, 'ARKA (dil geride)');
  el('text', { x: 8, y: 34, style: 'font:600 10px system-ui;fill:#8a8f9c' }, 'dar');
  el('text', { x: 72, y: 232, style: 'font:600 10px system-ui;fill:#8a8f9c' }, 'geniş');
  if (lang === 'en') {
    for (const [id, [a, b]] of Object.entries(DIPH)) {
      const g = el('g', { 'data-v': id, class: 'diph', opacity: 0 });
      const ln = document.createElementNS(ns, 'path');
      ln.setAttribute('d', `M${a[0]} ${a[1]} L${b[0]} ${b[1]}`);
      ln.setAttribute('stroke', '#d0442f'); ln.setAttribute('stroke-width', '3'); ln.setAttribute('marker-end', 'url(#arr)');
      g.append(ln);
    }
    const defs = el('defs', {});
    defs.innerHTML = '<marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#d0442f"/></marker>';
  }
  for (const [id, [x, y]] of Object.entries(VPOS[lang])) {
    const g = el('g', { 'data-v': id, class: 'vpt' });
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 15); c.setAttribute('fill', '#fff'); c.setAttribute('stroke', '#cfc6b5');
    const t = document.createElementNS(ns, 'text');
    t.setAttribute('x', x); t.setAttribute('y', y + 5); t.setAttribute('text-anchor', 'middle'); t.textContent = id.replace('ːr', 'ː');
    g.append(c, t);
  }
  return svg;
}

export async function mountMap(root, lang, soundId) {
  root.replaceChildren(h('div', { class: 'loading' }, 'Yükleniyor…'));
  const [data, svgText] = await Promise.all([loadSounds(lang), loadSvg()]);
  const fig = h('div', { class: 'map-figure', html: svgText });
  const vchart = vowelChart(lang);
  fig.append(h('div', { style: { borderTop: '1px solid #eee', marginTop: '8px', paddingTop: '6px' } }, vchart));
  const card = h('div', { class: 'card sound-card' }, h('p', { class: 'muted', style: { margin: 0 } }, 'Bir sese dokunun: çıkış noktası soldaki kesitte, ünlüler ise ünlü haritasında görünür.'));
  const all = new Map([...data.vowels, ...data.consonants].map(s => [s.id, s]));

  const groups = lang === 'tr'
    ? [{ title: 'Ünlüler', members: data.vowels.map(v => v.id) }, ...data.groups]
    : data.groups;
  const letters = h('div', { class: 'letters' }, groups.flatMap(g => [h('h3', {}, g.title),
    h('div', { class: 'letter-grid' }, g.members.map(id => h('button', { class: 'letter', 'data-id': id, title: id, onclick: () => select(id, true) }, lang === 'tr' ? (all.get(id).symbol || id).split(' ')[1] || id : id)))]));

  root.replaceChildren(
    h('div', { class: 'view-head' }, h('div', {}, h('h1', {}, lang === 'tr' ? 'Türkçe ses haritası' : 'İngilizce ses haritası'),
      h('p', {}, 'Her sesin ağızda nerede ve nasıl oluştuğunu görün, örnekleri dinleyin, kendi sesinizi kaydedin.'))),
    h('div', { class: 'map' }, fig, h('div', {}, letters, card)));

  function highlight(s) {
    const svg = fig.querySelector('svg.vt');
    svg.querySelectorAll('.place-g').forEach(g => g.classList.remove('on'));
    svg.querySelectorAll('.air').forEach(a => a.classList.remove('on'));
    vchart.querySelectorAll('.vpt circle').forEach(c => { c.setAttribute('fill', '#fff'); c.setAttribute('stroke', '#cfc6b5'); });
    vchart.querySelectorAll('.vpt text').forEach(t => t.setAttribute('style', ''));
    vchart.querySelectorAll('.diph').forEach(d => d.setAttribute('opacity', 0));
    const isVowel = data.vowels.includes(s);
    if (isVowel) {
      svg.querySelector('#air-oral')?.classList.add('on');
      const g = vchart.querySelector(`.vpt[data-v="${CSS.escape(s.id)}"]`);
      if (g) { g.querySelector('circle').setAttribute('fill', '#1f5f8b'); g.querySelector('circle').setAttribute('stroke', '#1f5f8b'); g.querySelector('text').setAttribute('style', 'fill:#fff'); }
      const d = vchart.querySelector(`.diph[data-v="${CSS.escape(s.id)}"]`);
      if (d) d.setAttribute('opacity', 1);
    } else {
      for (const p of s.place || []) svg.querySelector('#pl-' + p)?.classList.add('on');
      svg.querySelector(s.nasal ? '#air-nasal' : '#air-oral')?.classList.add('on');
    }
  }

  function select(id, push) {
    const s = all.get(id);
    if (!s) return;
    letters.querySelectorAll('.letter').forEach(b => b.classList.toggle('on', b.dataset.id === id));
    highlight(s);
    if (push) history.replaceState(null, '', `#/harita/${lang}/${encodeURIComponent(id)}`);
    card.replaceChildren(...(lang === 'tr' ? trCard(s, data) : enCard(s, data)));
    if (window.innerWidth < 900) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function recBtn(s, target) {
    return h('button', { class: 'pill rec', onclick: () => openSheet({ key: anchorFor(lang, s.id, data), title: (lang === 'tr' ? s.symbol : '[' + s.ipa + '] ' + s.keyword), subtitle: 'Ses haritası', lang, target }) }, icon('record'), 'Kaydet');
  }
  function bookBtn(s) {
    return h('a', { class: 'pill', href: `#/kitap/${lang}/${anchorFor(lang, s.id, data)}` }, icon('book'), 'Kitapta aç');
  }
  const word = (w, meaning) => h('button', { class: 'word', onclick: () => speak(w, lang) }, icon('speaker'), w, meaning ? h('small', {}, meaning) : null);

  function trCard(s, d) {
    const isV = d.vowels.includes(s);
    const tags = isV ? [h('span', { class: 'tag acc' }, s.features)]
      : [h('span', { class: 'tag acc' }, s.place.map(p => d.places[p]).join(' / ')), h('span', { class: 'tag' }, s.manner),
        h('span', { class: 'tag' }, s.voiced ? 'Ötümlü' : 'Ötümsüz'), s.pair ? h('span', { class: 'tag' }, 'Çifti: ' + s.pair) : null];
    return [
      h('h2', {}, s.symbol, h('span', { class: 'muted', style: { fontSize: '22px', marginLeft: '10px' } }, '[' + s.ipa + ']')),
      h('div', { class: 'tags' }, tags),
      isV ? h('table', { class: 'mini' }, h('tr', {}, h('th', {}, 'Çene'), h('td', {}, s.jaw)), h('tr', {}, h('th', {}, 'Dudaklar'), h('td', {}, s.lips)), h('tr', {}, h('th', {}, 'Dil'), h('td', {}, s.tongue)))
        : h('p', {}, h('b', {}, 'Nasıl söylenir? '), s.how),
      h('p', { style: { margin: '10px 0 4px' } }, h('b', {}, 'Örnekler')),
      h('div', { class: 'word-list' }, s.examples.map(w => word(w))),
      s.sentence ? h('p', {}, h('b', {}, 'Cümle: '), h('i', {}, s.sentence), ' ', h('button', { class: 'icon-btn', title: 'Dinle', onclick: () => speak(s.sentence, 'tr'), style: { display: 'inline-grid', verticalAlign: 'middle' } }, icon('speaker'))) : null,
      h('p', {}, h('b', {}, 'Sık yapılan hata: '), s.mistakes),
      h('p', {}, h('b', {}, 'Hece: '), s.drill),
      h('div', { class: 'stat-row' }, recBtn(s, s.sentence || s.drill), bookBtn(s)),
    ];
  }

  function enCard(s, d) {
    const isV = d.vowels.includes(s);
    const tags = isV ? [h('span', { class: 'tag acc' }, 'Yazılışı: ' + s.spellings)]
      : [h('span', { class: 'tag acc' }, s.place.map(p => d.places[p]).join(' + ')), h('span', { class: 'tag' }, s.manner), h('span', { class: 'tag' }, s.voiced ? 'Ötümlü' : 'Ötümsüz')];
    const diff = '●'.repeat(s.difficulty || 1) + '○'.repeat(3 - (s.difficulty || 1));
    return [
      h('h2', {}, '[' + s.ipa + ']', h('span', { class: 'muted', style: { fontSize: '22px', marginLeft: '10px' } }, s.keyword)),
      h('div', { class: 'tags' }, tags, h('span', { class: 'tag', title: 'Türkçe konuşanlar için zorluk' }, 'Zorluk ' + diff)),
      h('p', {}, h('b', {}, 'Türkçe ipucu: '), s.hint),
      h('p', {}, h('b', {}, 'Nasıl söylenir? '), s.how),
      h('p', { style: { margin: '10px 0 4px' } }, h('b', {}, 'Örnekler')),
      h('div', { class: 'word-list' }, s.examples.map(([w, m]) => word(w, m))),
      h('p', { style: { margin: '10px 0 4px' } }, h('b', {}, 'Karşılaştırın')),
      h('div', { class: 'word-list' }, s.pairs.map(([a, b]) => h('button', { class: 'word', onclick: () => speak(`${a.split(' [')[0]}. ${b.split(' [')[0]}.`, 'en') }, icon('speaker'), a, h('small', {}, '–'), b))),
      h('p', {}, h('b', {}, 'Cümle: '), h('i', {}, s.sentence[0]), ' ', h('button', { class: 'icon-btn', title: 'Dinle', onclick: () => speak(s.sentence[0], 'en'), style: { display: 'inline-grid', verticalAlign: 'middle' } }, icon('speaker')), h('br'), h('span', { class: 'muted' }, s.sentence[1])),
      h('p', {}, h('b', {}, 'Sık yapılan hata: '), s.mistake),
      h('div', { class: 'stat-row' }, recBtn(s, s.sentence[0]), bookBtn(s)),
    ];
  }

  if (soundId && all.has(soundId)) select(soundId, false);
}
