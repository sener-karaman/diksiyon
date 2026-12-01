// Diksiyon Atölyesi — router and shell.
import { h, icon } from './util.js';
import { setting } from './store.js';
import { mountBook } from './book.js';
import { mountBreath, unmountBreath } from './breath.js';
import { mountMap } from './soundmap.js';
import { mountStudio, unmountStudio, mountRecordings, mountProgress } from './views.js';
import { closeSheet } from './recorder.js';

const TABS = [
  ['kitap', 'Kitap', 'book'],
  ['studyo', 'Stüdyo', 'mic'],
  ['nefes', 'Nefes', 'wind'],
  ['harita', 'Ses Haritası', 'map', 'Harita'],
  ['kayitlar', 'Kayıtlar', 'list'],
  ['ilerleme', 'İlerleme', 'chart'],
];

const tabsEl = document.querySelector('.tabs');
for (const [id, label, ic, short] of TABS) {
  tabsEl.append(h('a', { href: '#/' + id, 'data-view': id }, icon(ic), h('span', { class: short ? 'lbl-long' : '' }, label), short ? h('span', { class: 'lbl-short' }, short) : null));
}
const view = document.getElementById('view');
const langBtns = document.querySelectorAll('.lang-switch button');

function lang() { return setting('lang') === 'en' ? 'en' : 'tr'; }
function paintLang() { langBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang()))); }
langBtns.forEach(b => b.addEventListener('click', () => {
  setting('lang', b.dataset.lang);
  paintLang();
  const [, name] = location.hash.split('/');
  if (name === 'kitap' || name === 'harita' || !name) location.hash = `#/${name || 'kitap'}/${b.dataset.lang}`;
  else route();
}));

let lastKey = '';
async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  let [name, a, b] = parts;
  name = TABS.some(t => t[0] === name) ? name : 'kitap';
  if ((name === 'kitap' || name === 'harita') && (a === 'tr' || a === 'en') && a !== lang()) { setting('lang', a); }
  paintLang();
  tabsEl.querySelectorAll('a').forEach(x => x.classList.toggle('on', x.dataset.view === name));

  // same book, only a new anchor → just scroll
  const key = name + '/' + (name === 'kitap' || name === 'harita' ? lang() : '') + (name === 'nefes' ? a : '');
  if (key === lastKey && name === 'kitap') {
    if (b) document.getElementById(b)?.scrollIntoView({ block: 'start' });
    return;
  }
  lastKey = key;
  await closeSheet();
  unmountBreath();
  unmountStudio();
  window.scrollTo(0, 0);
  document.title = TABS.find(t => t[0] === name)[1] + ' · Diksiyon Atölyesi';
  switch (name) {
    case 'kitap': return mountBook(view, lang(), (a === 'tr' || a === 'en') ? b : null);
    case 'studyo': return mountStudio(view, lang());
    case 'nefes': return mountBreath(view, a === 'sure' ? 'sure' : 'ritim');
    case 'harita': return mountMap(view, lang(), (a === 'tr' || a === 'en') ? b : null);
    case 'kayitlar': return mountRecordings(view);
    case 'ilerleme': return mountProgress(view);
  }
}

window.addEventListener('hashchange', route);
route();

// offline support
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
// make the voice list available early for text-to-speech
if ('speechSynthesis' in window) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); }
