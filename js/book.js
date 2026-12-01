// Book reader: table of contents, exercise toolbars, progress per chapter.
import { h, icon, speak } from './util.js';
import { loadBook, loadSounds, BOOK_META } from './data.js';
import { progress, save, toggleDone, isDone, countsByKey, onChange } from './store.js';
import { openSheet } from './recorder.js';
import { renderTakes } from './takes.js';
import { speechSupported } from './speech.js';

const BLOCKS = 'div.exercise, div.reading, div.twister, div.sound';

export async function mountBook(root, lang, anchor) {
  root.replaceChildren(h('div', { class: 'loading' }, 'Kitap yükleniyor…'));
  let html;
  try { html = await loadBook(lang); }
  catch { root.replaceChildren(h('p', { class: 'empty' }, 'Kitap yüklenemedi. İnternet bağlantınızı kontrol edip sayfayı yenileyin.')); return; }
  const meta = BOOK_META[lang];
  const content = h('article', { class: 'book', lang: lang === 'en' ? 'tr' : 'tr', html });
  const toc = h('nav', { class: 'toc', 'aria-label': 'İçindekiler' });
  const scrim = h('div', { class: 'scrim', hidden: true, onclick: () => closeToc() });
  const openToc = () => { toc.classList.add('open'); scrim.hidden = false; };
  const closeToc = () => { toc.classList.remove('open'); scrim.hidden = true; };

  const p = progress();
  const last = p.lastPos[lang];
  const tools = h('div', { class: 'book-tools' },
    h('button', { class: 'pill toc-toggle', onclick: openToc }, icon('menu'), 'İçindekiler'),
    last && !anchor ? h('button', { class: 'pill primary', onclick: () => goTo(last) }, icon('arrow'), 'Kaldığın yerden devam et') : null,
    h('a', { class: 'pill', href: meta.pdf, download: true }, icon('file'), 'PDF indir'),
    h('a', { class: 'pill', href: meta.docx, download: true }, icon('file'), 'Word indir'));

  root.replaceChildren(h('div', { class: 'book-layout' }, toc, h('div', {}, tools, content)), scrim);

  const sounds = await loadSounds(lang).catch(() => null);
  enhance(content, lang, sounds);
  buildToc(toc, content, closeToc);
  trackPosition(content, toc, lang);

  function goTo(id) {
    const el = document.getElementById(id);
    if (el) { el.scrollIntoView({ behavior: 'instant' in window ? 'instant' : 'auto', block: 'start' }); }
  }
  if (anchor) requestAnimationFrame(() => goTo(anchor));
  else window.scrollTo(0, 0);
}

function chapterOf(el) {
  const s = el.closest('section.level1');
  return s ? (s.querySelector('h1')?.dataset.title || '') : '';
}

function blockText(el) {
  const bq = [...el.querySelectorAll(':scope > blockquote')];
  if (!bq.length) return null;
  return bq.map(b => b.innerText.trim()).join('\n\n');
}

function enhance(content, lang, sounds) {
  const soundById = new Map();
  if (sounds) for (const s of [...sounds.vowels, ...sounds.consonants]) soundById.set(s.id, s);

  for (const el of content.querySelectorAll(BLOCKS)) {
    const id = el.id;
    if (!id) continue;
    const type = el.classList[0];
    const tool = el.dataset.tool;
    const h4 = el.querySelector(':scope > h4');
    const twisterText = type === 'twister' ? (el.querySelector(':scope > p')?.innerText.trim() || '') : null;
    const title = type === 'twister' ? (lang === 'en' ? 'Tongue twister' : 'Tekerleme') + (el.dataset.focus ? ' · ' + el.dataset.focus : '') : (h4 ? h4.textContent.trim() : 'Alıştırma');
    const subtitle = chapterOf(el);
    const bar = h('div', { class: 'ex-tools' });
    const takes = h('div', { class: 'ex-takes', hidden: true });
    const countPill = h('button', { class: 'pill', 'data-count-for': id, onclick: async () => {
      takes.hidden = !takes.hidden;
      if (!takes.hidden) await renderTakes(takes, id);
    } }, icon('list'), 'Kayıtlarım');

    const target = twisterText || (type === 'reading' || type === 'exercise' ? blockText(el) : null);
    bar.append(h('button', { class: 'pill rec', onclick: () => openSheet({
      key: id, title, subtitle, lang, target: type === 'reading' ? null : target,
      words: type === 'reading' ? +el.dataset.words || null : null, camera: tool === 'mirror',
      onSaved: () => { refreshCount(id); if (!takes.hidden) renderTakes(takes, id); },
    }) }, icon('record'), type === 'reading' ? 'Oku ve kaydet' : 'Kaydet'));

    if (type === 'twister' && speechSupported) {
      bar.append(h('button', { class: 'pill', onclick: () => openSheet({ mode: 'check', key: id, title: 'Telaffuz kontrolü', subtitle, lang, target: twisterText }) }, icon('target'), 'Telaffuz kontrolü'));
    }
    if (type === 'twister' || (type === 'sound')) {
      const sayText = type === 'twister' ? twisterText : (() => {
        const s = soundById.get(el.dataset.sound);
        if (!s) return null;
        const ex = s.examples.map(e => Array.isArray(e) ? e[0] : e);
        return ex.join(', ');
      })();
      if (sayText) bar.append(h('button', { class: 'pill', title: 'Tarayıcının sesiyle örnek okuma', onclick: () => speak(sayText, lang) }, icon('speaker'), 'Dinle'));
    }
    if (type === 'sound') bar.append(h('a', { class: 'pill', href: `#/harita/${lang}/${encodeURIComponent(el.dataset.sound)}` }, icon('map'), 'Haritada göster'));
    if (tool === 'breath') bar.append(h('a', { class: 'pill', href: '#/nefes/ritim' }, icon('wind'), 'Nefes antrenörü'));
    if (tool === 'mpt') bar.append(h('a', { class: 'pill', href: '#/nefes/sure' }, icon('wind'), 'Süre ölçer'));
    if (tool === 'pitch') bar.append(h('a', { class: 'pill', href: '#/studyo' }, icon('mic'), 'Stüdyo'));
    if (type === 'reading') bar.append(h('span', { class: 'muted', style: { alignSelf: 'center', fontSize: '13px' } }, `${el.dataset.words} kelime · hız ölçülür`));

    bar.append(countPill);
    const doneBtn = h('button', { class: 'pill' + (isDone(id) ? ' done' : ''), onclick: () => {
      const on = toggleDone(id);
      doneBtn.classList.toggle('done', on);
      doneBtn.lastChild.textContent = on ? 'Tamamlandı' : 'Tamamladım';
    } }, icon('check'), isDone(id) ? 'Tamamlandı' : 'Tamamladım');
    bar.append(doneBtn);
    el.append(bar, takes);
  }
  refreshCounts();
}

async function refreshCounts() {
  const m = await countsByKey();
  for (const b of document.querySelectorAll('[data-count-for]')) {
    const n = m.get(b.dataset.countFor) || 0;
    b.lastChild.textContent = n ? `Kayıtlarım (${n})` : 'Kayıtlarım';
  }
}
async function refreshCount(id) { refreshCounts(); }
onChange(w => { if (w === 'recordings') refreshCounts(); });

function buildToc(toc, content, closeToc) {
  const list = h('ol');
  for (const s1 of content.querySelectorAll('section.level1')) {
    const h1 = s1.querySelector('h1');
    const num = s1.dataset.chap;
    const blocks = s1.querySelectorAll(BLOCKS);
    const done = [...blocks].filter(b => isDone(b.id)).length;
    const a1 = h('a', { class: 't1', href: '#', 'data-target': s1.id }, num ? h('small', {}, num) : null, h1.dataset.title || h1.textContent);
    const li = h('li', {}, a1, blocks.length ? h('span', { class: 'prog', title: `${done}/${blocks.length} alıştırma` }, h('i', { style: { width: (100 * done / blocks.length) + '%' } })) : null);
    list.append(li);
    for (const s2 of s1.querySelectorAll(':scope > section.level2')) {
      list.append(h('li', {}, h('a', { class: 't2', href: '#', 'data-target': s2.id }, s2.querySelector('h2').textContent)));
    }
  }
  toc.replaceChildren(h('h2', {}, 'İçindekiler'), list);
  toc.addEventListener('click', e => {
    const a = e.target.closest('a[data-target]');
    if (!a) return;
    e.preventDefault();
    document.getElementById(a.dataset.target)?.scrollIntoView({ block: 'start' });
    closeToc();
  });
}

function trackPosition(content, toc, lang) {
  const links = new Map([...toc.querySelectorAll('a[data-target]')].map(a => [a.dataset.target, a]));
  let t;
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const id = e.target.id;
      toc.querySelectorAll('a.cur').forEach(a => a.classList.remove('cur'));
      const a = links.get(id);
      if (a) { a.classList.add('cur'); if (toc.scrollHeight > toc.clientHeight) a.scrollIntoView({ block: 'nearest' }); }
      clearTimeout(t);
      t = setTimeout(() => { progress().lastPos[lang] = id; save(); }, 800);
    }
  }, { rootMargin: '-80px 0px -70% 0px' });
  content.querySelectorAll('section.level1, section.level2').forEach(s => io.observe(s));
}
