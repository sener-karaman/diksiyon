// List of recordings ("takes") for one exercise or for everything.
import { h, icon, fmtTime, fmtDate, download, extFor, stamp, toWav } from './util.js';
import { listRecordings, deleteRecording } from './store.js';

export function takeRow(rec, { showTitle = false } = {}) {
  let audio = null;
  const playBtn = h('button', { class: 'icon-btn', title: 'Dinle', 'aria-label': 'Dinle' }, icon('play'));
  const holder = h('div', {}, showTitle ? h('div', { style: { fontWeight: 700 } }, rec.title) : null,
    h('span', { class: 'meta' }, fmtDate(rec.created) + ' · ' + fmtTime(rec.duration) + (rec.wpm ? ` · ${rec.wpm} kel/dk` : '')));
  playBtn.onclick = () => {
    if (!audio) {
      audio = h('audio', { controls: true, src: URL.createObjectURL(rec.blob) });
      holder.append(audio);
      audio.play().catch(() => {});
      playBtn.replaceChildren(icon('pause'));
      audio.onended = () => playBtn.replaceChildren(icon('play'));
      audio.onplay = () => playBtn.replaceChildren(icon('pause'));
      audio.onpause = () => playBtn.replaceChildren(icon('play'));
      return;
    }
    if (audio.paused) audio.play(); else audio.pause();
  };
  const row = h('div', { class: 'take' }, playBtn, holder,
    h('div', { class: 'acts' },
      h('button', { class: 'icon-btn', title: 'İndir', 'aria-label': 'İndir', onclick: () => download(rec.blob, `diksiyon_${rec.key}_${stamp(new Date(rec.created))}.${extFor(rec.mime)}`) }, icon('download')),
      h('button', { class: 'icon-btn', title: 'WAV olarak indir', 'aria-label': 'WAV olarak indir', onclick: async () => download(await toWav(rec.blob), `diksiyon_${rec.key}_${stamp(new Date(rec.created))}.wav`) }, h('small', { style: { fontWeight: 800, fontSize: '10px' } }, 'WAV')),
      h('button', { class: 'icon-btn', title: 'Sil', 'aria-label': 'Sil', onclick: async () => { if (confirm('Bu kayıt silinsin mi?')) { await deleteRecording(rec.id); row.remove(); } } }, icon('trash'))));
  return row;
}

export async function renderTakes(container, key) {
  const list = await listRecordings(key);
  container.replaceChildren(...(list.length ? list.map(r => takeRow(r)) : [h('p', { class: 'muted', style: { margin: 0, fontSize: '14px' } }, 'Henüz kayıt yok.')]));
}
