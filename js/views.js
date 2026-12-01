// Studio, recordings and progress views.
import { h, icon, toast, download, dayKey, fmtTime } from './util.js';
import { RecorderPanel } from './recorder.js';
import { listRecordings, progress, streak, exportProgress, importProgress, setting, save, onChange } from './store.js';
import { takeRow } from './takes.js';
import { loadBook, PROGRAM, BOOK_META } from './data.js';
import { lineChart } from './chart.js';

// ------------------------------------------------------------------ studio
let studioPanel = null;
export function unmountStudio() { if (studioPanel) { studioPanel.destroy(); studioPanel = null; } }

export function mountStudio(root, lang) {
  unmountStudio();
  const panelHost = h('div', { class: 'card' });
  const text = h('textarea', { placeholder: 'Okumak istediğiniz metni buraya yapıştırın. Kayıttan sonra okuma hızınız (kelime/dakika) hesaplanır.' });
  const words = () => text.value.split(/\s+/).filter(w => /\p{L}/u.test(w)).length;
  const count = h('span', { class: 'muted', style: { fontSize: '13px' } }, '0 kelime');
  text.addEventListener('input', () => { count.textContent = words() + ' kelime'; if (studioPanel) studioPanel.ctx.words = words() || null; });
  const list = h('div', { class: 'ex-takes' });
  const raw = h('input', { type: 'checkbox', checked: setting('raw') !== false, onchange: e => { setting('raw', e.target.checked); toast('Bir sonraki kayıtta uygulanacak.'); } });

  root.replaceChildren(
    h('div', { class: 'view-head' }, h('div', {}, h('h1', {}, 'Stüdyo'),
      h('p', {}, 'Serbestçe kaydedin; ses perdenizi (tonlama eğrisi) ve ses gücünüzü canlı izleyin. "Ayna" ile kameranızı açıp ağız hareketlerinizi görebilirsiniz.'))),
    h('div', { class: 'studio' },
      panelHost,
      h('div', { class: 'grid' },
        h('div', { class: 'card' }, h('h3', { style: { marginTop: 0 } }, 'Okuma metni (isteğe bağlı)'), text, count),
        h('div', { class: 'card' }, h('h3', { style: { marginTop: 0 } }, 'Ayarlar'),
          h('label', { class: 'check-row' }, raw, 'Ham ses: tarayıcının gürültü azaltma ve otomatik ses düzeyi ayarı kapalı (önerilen)'),
          h('p', { class: 'muted', style: { fontSize: '13.5px' } }, 'İpucu: Kulaklık mikrofonları yerine telefonun ya da bilgisayarın kendi mikrofonunu, ağzınızdan yaklaşık bir karış uzakta kullanın.')),
        h('div', { class: 'card' }, h('h3', { style: { marginTop: 0 } }, 'Stüdyo kayıtları'), list))));
  studioPanel = new RecorderPanel(panelHost, { embedded: true, key: 'studyo', title: 'Stüdyo kaydı', lang, onSaved: () => refresh() });
  const refresh = async () => {
    const recs = await listRecordings('studyo');
    list.replaceChildren(...(recs.length ? recs.map(r => takeRow(r)) : [h('p', { class: 'muted', style: { margin: 0 } }, 'Henüz stüdyo kaydı yok.')]));
  };
  refresh();
}

// ------------------------------------------------------------------ recordings
export async function mountRecordings(root) {
  root.replaceChildren(h('div', { class: 'loading' }, 'Yükleniyor…'));
  const recs = await listRecordings();
  const total = recs.reduce((s, r) => s + (r.duration || 0), 0);
  let est = '';
  if (navigator.storage && navigator.storage.estimate) {
    try { const e = await navigator.storage.estimate(); est = `${(e.usage / 1048576).toFixed(1)} MB kullanılıyor`; } catch {}
  }
  const persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted().catch(() => false) : false;
  const filter = { lang: 'all' };
  const listEl = h('div');
  const draw = () => {
    const groups = new Map();
    for (const r of recs) {
      if (filter.lang !== 'all' && r.lang !== filter.lang) continue;
      if (!groups.has(r.key)) groups.set(r.key, []);
      groups.get(r.key).push(r);
    }
    if (!groups.size) { listEl.replaceChildren(h('p', { class: 'empty' }, 'Henüz kayıt yok. Kitaptaki bir alıştırmada "Kaydet"e basın ya da Stüdyo\'yu kullanın.')); return; }
    listEl.replaceChildren(...[...groups.entries()].map(([key, items]) => h('div', { class: 'rec-group card' },
      h('h3', {}, items[0].title, h('small', {}, `${items.length} kayıt · ${items[0].lang === 'en' ? 'İngilizce' : 'Türkçe'}`),
        key.startsWith('studyo') ? null : h('a', { class: 'pill', style: { marginLeft: 'auto' }, href: `#/kitap/${items[0].lang}/${key}` }, icon('book'), 'Alıştırmaya git')),
      h('div', { class: 'ex-takes' }, items.map(r => takeRow(r))))));
  };
  const seg = h('div', { class: 'seg' }, [['all', 'Tümü'], ['tr', 'Türkçe'], ['en', 'İngilizce']].map(([v, l]) => h('button', { 'aria-pressed': String(v === 'all'), onclick: e => {
    filter.lang = v; seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); draw();
  } }, l)));
  root.replaceChildren(
    h('div', { class: 'view-head' }, h('div', {}, h('h1', {}, 'Kayıtlarım'),
      h('p', {}, `${recs.length} kayıt · toplam ${fmtTime(total)}${est ? ' · ' + est : ''}. Kayıtlar yalnızca bu cihazda, bu tarayıcıda saklanır.`)), seg),
    persisted ? '' : h('div', { class: 'card', style: { marginBottom: '14px', background: 'var(--warn-soft)' } },
      h('b', {}, 'Kayıtlarınızı korumak için: '), 'Tarayıcı, yer darlığında site verilerini silebilir. Önemli kayıtları indirin. ',
      h('button', { class: 'pill', onclick: async () => {
        const ok = navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false;
        toast(ok ? 'Kalıcı depolama açıldı.' : 'Tarayıcı kalıcı depolamaya izin vermedi. Uygulamayı ana ekrana eklemek yardımcı olabilir.');
      } }, 'Kalıcı depolama iste')),
    listEl);
  draw();
}

// ------------------------------------------------------------------ progress
export async function mountProgress(root) {
  const p = progress();
  const days = Object.keys(p.activity).sort();
  const totalSec = Object.values(p.activity).reduce((s, a) => s + (a.sec || 0), 0);
  const recCount = (await listRecordings()).length;
  const doneCount = Object.keys(p.done).length;

  // chapter progress from the books
  const chapterRows = async lang => {
    const html = await loadBook(lang).catch(() => '');
    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    return [...doc.querySelectorAll('section.level1')].map(s => {
      const ids = [...s.querySelectorAll('div.exercise, div.reading, div.twister, div.sound')].map(b => b.id).filter(Boolean);
      const done = ids.filter(id => p.done[id]).length;
      return { id: s.id, title: s.querySelector('h1')?.dataset.title || '', num: s.dataset.chap, done, total: ids.length };
    }).filter(r => r.total);
  };
  const [trRows, enRows] = await Promise.all([chapterRows('tr'), chapterRows('en')]);
  const rowsEl = (rows, lang) => h('div', {}, rows.map(r => h('div', { class: 'chap-row' },
    h('a', { href: `#/kitap/${lang}/${r.id}`, style: { color: 'var(--ink)', textDecoration: 'none' } }, (r.num ? r.num + '. ' : '') + r.title),
    h('div', { class: 'bar' }, h('i', { style: { width: (100 * r.done / r.total) + '%' } })),
    h('span', {}, `${r.done}/${r.total}`))));

  // heat map: last 105 days
  const heat = h('div', { class: 'heat', title: 'Son 15 hafta' });
  const d = new Date(); d.setDate(d.getDate() - 104);
  for (let i = 0; i < 105; i++) {
    const a = p.activity[dayKey(d)];
    const score = a ? (a.recs || 0) + (a.ex || 0) + (a.breath || 0) : 0;
    heat.append(h('i', { class: score >= 6 ? 'l3' : score >= 3 ? 'l2' : score > 0 ? 'l1' : '', title: dayKey(d) + (score ? ` · ${score} etkinlik` : '') }));
    d.setDate(d.getDate() + 1);
  }

  // programme
  const lang = setting('lang') || 'tr';
  const start = p.settings.programStart;
  const week = start ? Math.min(8, Math.floor((Date.now() - start) / (7 * 864e5)) + 1) : 0;
  const prog = PROGRAM[lang];
  const programCard = h('div', { class: 'card' },
    h('h3', { style: { marginTop: 0 } }, '8 haftalık program · ' + BOOK_META[lang].name),
    h('div', { class: 'week' }, prog.map((_, i) => h('div', { class: i + 1 === week ? 'now' : i + 1 < week ? 'past' : '' }, i + 1))),
    week ? [h('p', {}, h('b', {}, `${week}. hafta: ${prog[week - 1][0]}`), h('br'), h('span', { class: 'muted' }, 'Haftanın hedefi: ' + prog[week - 1][2])),
      h('div', { class: 'stat-row' }, h('a', { class: 'pill primary', href: `#/kitap/${lang}/${prog[week - 1][1]}` }, icon('book'), 'Bu haftanın bölümüne git'),
        h('button', { class: 'pill', onclick: () => { if (confirm('Program başlangıcı bugüne alınsın mı?')) { p.settings.programStart = Date.now(); save(); mountProgress(root); } } }, 'Yeniden başlat'))]
      : [h('p', { class: 'muted' }, 'Programı başlattığınızda uygulama her hafta neye odaklanacağınızı gösterir.'),
        h('button', { class: 'pill primary', onclick: () => { p.settings.programStart = Date.now(); save(); mountProgress(root); } }, icon('play'), 'Programı bugün başlat')]);

  // measurements
  const mdays = {};
  for (const m of p.measures) { const k = dayKey(new Date(m.t)); (mdays[k] = mdays[k] || {})[m.type] = Math.max(mdays[k]?.[m.type] || 0, m.value); }
  const mk = Object.keys(mdays).sort();
  const wk = p.wpm.slice(-30);

  const fileIn = h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    try { importProgress(await f.text()); toast('Yedek içe aktarıldı.'); mountProgress(root); } catch (err) { toast(err.message); }
  } });

  root.replaceChildren(
    h('div', { class: 'view-head' }, h('div', {}, h('h1', {}, 'İlerleme'), h('p', {}, 'Düzenli çalışma, uzun çalışmadan daha etkilidir: her gün 20 dakika hedefleyin.'))),
    h('div', { class: 'kpis' },
      h('div', { class: 'kpi' }, h('b', {}, streak()), h('span', {}, 'gün üst üste')),
      h('div', { class: 'kpi' }, h('b', {}, days.length), h('span', {}, 'çalışılan gün')),
      h('div', { class: 'kpi' }, h('b', {}, doneCount), h('span', {}, 'tamamlanan alıştırma')),
      h('div', { class: 'kpi' }, h('b', {}, recCount), h('span', {}, 'kayıt')),
      h('div', { class: 'kpi' }, h('b', {}, Math.round(totalSec / 60)), h('span', {}, 'dakika kayıt'))),
    h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))' } },
      programCard,
      h('div', { class: 'card' }, h('h3', { style: { marginTop: 0 } }, 'Çalışma takvimi'), heat,
        h('p', { class: 'muted', style: { fontSize: '13px' } }, 'Her kare bir gün; renk koyulaştıkça o gün daha çok çalışmışsınız.')),
      h('div', { class: 'card' }, h('h3', { style: { marginTop: 0 } }, 'Türkçe kitap'), rowsEl(trRows, 'tr')),
      h('div', { class: 'card' }, h('h3', { style: { marginTop: 0 } }, 'İngilizce kitap'), rowsEl(enRows, 'en')),
      h('div', { class: 'card chart' }, h('h3', { style: { marginTop: 0 } }, 'Nefes ölçümleri (günün en iyisi)'),
        mk.length ? lineChart(mk.map(k => k.slice(5)), [
          { name: 'aaa', color: 'var(--accent)', values: mk.map(k => mdays[k].a ?? null) },
          { name: 'sss', color: 'var(--ok)', values: mk.map(k => mdays[k].s ?? null) },
          { name: 'zzz', color: 'var(--amber)', values: mk.map(k => mdays[k].z ?? null) }], 'sn')
          : h('p', { class: 'muted' }, 'Nefes → Süre ölçer ile ölçüm yapın.')),
      h('div', { class: 'card chart' }, h('h3', { style: { marginTop: 0 } }, 'Okuma hızı (kelime/dakika)'),
        wk.length ? lineChart(wk.map(w => new Date(w.t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'numeric' })), [{ name: 'okuma hızı', color: 'var(--rec)', values: wk.map(w => w.value) }], 'k/dk')
          : h('p', { class: 'muted' }, 'Kitaptaki okuma metinlerinde "Oku ve kaydet"i kullanın.')),
      h('div', { class: 'card' }, h('h3', { style: { marginTop: 0 } }, 'Yedekleme'),
        h('p', { class: 'muted', style: { fontSize: '14px' } }, 'İlerlemeniz (tamamlanan alıştırmalar, ölçümler, takvim) bu tarayıcıda saklanır ve uygulama güncellemelerinde silinmez. Başka bir cihaza taşımak için yedek alın. Ses kayıtları yedeğe dahil değildir; onları "Kayıtlarım"dan indirin.'),
        h('div', { class: 'stat-row' },
          h('button', { class: 'pill', onclick: () => download(exportProgress(), `diksiyon-ilerleme-${dayKey()}.json`) }, icon('download'), 'Yedeği indir'),
          h('button', { class: 'pill', onclick: () => fileIn.click() }, icon('file'), 'Yedeği yükle'), fileIn))));
}
