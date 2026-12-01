// Pronunciation check with the browser's speech recognition (Web Speech API).
import { escapeHtml } from './util.js';

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const speechSupported = !!SR;

/** Listen once; resolves with the final transcript. Call ctrl.stop() to finish early. */
export function listen(lang, onInterim) {
  const rec = new SR();
  rec.lang = lang === 'en' ? 'en-US' : 'tr-TR';
  rec.interimResults = true;
  rec.continuous = true;
  rec.maxAlternatives = 1;
  let finalText = '';
  const done = new Promise((res, rej) => {
    rec.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += ' ' + r[0].transcript; else interim += r[0].transcript;
      }
      onInterim && onInterim((finalText + ' ' + interim).trim());
    };
    rec.onerror = e => {
      if (e.error === 'no-speech' || e.error === 'aborted') res(finalText.trim());
      else rej(new Error(errorText(e.error)));
    };
    rec.onend = () => res(finalText.trim());
  });
  rec.start();
  return { done, stop: () => { try { rec.stop(); } catch {} } };
}

function errorText(code) {
  return ({
    'not-allowed': 'Mikrofon izni verilmedi.',
    'service-not-allowed': 'Tarayıcı konuşma tanıma servisine izin vermiyor.',
    'network': 'Konuşma tanıma için internet bağlantısı gerekiyor.',
    'audio-capture': 'Mikrofon bulunamadı.',
    'language-not-supported': 'Bu dil tarayıcıda desteklenmiyor.',
  })[code] || 'Konuşma tanıma hatası: ' + code;
}

function norm(s, lang) {
  const low = lang === 'tr' ? s.toLocaleLowerCase('tr-TR') : s.toLowerCase();
  return low
    .normalize('NFD').replace(/\u0302/g, '').normalize('NFC') // â î û → a i u (recognisers drop the circumflex)
    .replace(/[’']/g, "'")
    .replace(/[^\p{L}\p{N}'\s-]/gu, ' ')
    .replace(/-/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

const NUMS_EN = { 'thirty-three': ['33'], 'thirty': ['30'], 'three': ['3'], 'two': ['2'], 'eight': ['8'], 'six': ['6'] };

/** Compare target text with what was heard. Returns {score, html, heard}. */
export function compare(target, heard, lang) {
  const tw = norm(target, lang);
  let hw = norm(heard, lang);
  // let digits count for their words ("33" for "thirty-three")
  if (lang === 'en') {
    hw = hw.flatMap(w => {
      for (const [word, digits] of Object.entries(NUMS_EN)) if (digits.includes(w)) return word.split('-');
      return [w];
    });
  }
  // LCS alignment
  const n = tw.length, m = hw.length;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      L[i][j] = same(tw[i], hw[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const matched = new Array(n).fill(false);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (same(tw[i], hw[j])) { matched[i] = true; i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  }
  // rebuild target with original punctuation, marking words in order
  let k = 0;
  const html = target.split(/(\s+)/).map(tok => {
    if (/^\s+$/.test(tok)) return tok;
    const parts = norm(tok, lang);
    if (!parts.length) return escapeHtml(tok);
    const ok = parts.every(() => matched[k++]);
    return `<span class="${ok ? 'ok' : 'miss'}">${escapeHtml(tok)}</span>`;
  }).join('');
  const score = n ? Math.round(100 * matched.filter(Boolean).length / n) : 0;
  return { score, html, heard };
}

function same(a, b) {
  // strict on purpose: "tree" must not pass for "three"
  return a === b || a.replace(/'/g, '') === b.replace(/'/g, '');
}
