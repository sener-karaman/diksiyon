// Cached loaders for the book fragments and sound data.
const cache = new Map();

function get(url, type) {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then(r => {
      if (!r.ok) throw new Error(url + ' yüklenemedi');
      return type === 'json' ? r.json() : r.text();
    }).catch(e => { cache.delete(url); throw e; }));
  }
  return cache.get(url);
}

export const loadBook = lang => get(`books/${lang}.html`, 'text');
export const loadSounds = lang => get(`data/sounds-${lang}.json`, 'json');
export const loadSvg = () => get('assets/img/vocal-tract.svg', 'text');

export const BOOK_META = {
  tr: { name: 'Türkçe Diksiyon', pdf: 'downloads/Diksiyon-Turkce.pdf', docx: 'downloads/Diksiyon-Turkce.docx' },
  en: { name: 'İngilizce Diksiyon ve Telaffuz', pdf: 'downloads/Diksiyon-Ingilizce.pdf', docx: 'downloads/Diksiyon-Ingilizce.docx' },
};

// 8-week programmes (mirrors Ek 1 in each book)
export const PROGRAM = {
  tr: [
    ['Duruş, gevşeme, karın nefesi', 'tr-durus', 'Omuzları kaldırmadan karın nefesi almak'],
    ['Nefes kontrolü, ses ısınması', 'tr-nefes', '"Sss" ile 20 saniyeye ulaşmak'],
    ['Dudak ve dil kasları, ünlüler', 'tr-kaslar', 'Sekiz ünlüyü aynada doğru şekille çıkarmak'],
    ['Ünsüzler: dudak ve dil ucu', 'tr-unsuzler', 's, z, r, l seslerini kelime sonlarında da net söylemek'],
    ['Damak, gırtlak; akıcılık', 'tr-akicilik', 'ğ ve h\'yi doğru okumak; pa-ta-ka hızını artırmak'],
    ['Vurgu', 'tr-vurgu', 'Yer adları, zarflar ve olumsuz eklerde vurguyu doğru koymak'],
    ['Tonlama, durak, hız', 'tr-tonlama', 'Bir metni işaretleyip işaretlerine sadık okumak'],
    ['Metin okuma ve sunum', 'tr-okuma', 'Bir sunum açılışını kâğıda bakmadan etkili sunmak'],
  ],
  en: [
    ['Isınma, th ve w', 'en-isinma', 'think, this, we, very kelimelerini doğru ağız şekliyle söylemek'],
    ['Uzun–kısa ünlüler', 'en-unluler', 'sheep–ship, pool–pull çiftlerini kontrolden geçirmek'],
    ['e, æ, ʌ, ɑː ve yazım tuzakları', 'en-unluler', 'bus, love, come, money\'yi yazıya kanmadan okumak'],
    ['Diftonglar, ɜː ve schwa', 'en-unluler', 'go, home, name, work kelimelerinde kaymayı doğru yapmak'],
    ['r, l, ŋ ve kelime sonları', 'en-unsuzler', 'Kelime sonlarında ötümlü ünsüzleri korumak'],
    ['Ünsüz kümeleri ve ekler', 'en-unsuzler', 'school, street, worked, wanted\'ı ünlü eklemeden söylemek'],
    ['Vurgu, ritim, zayıf biçimler', 'en-vurgu', 'Kendini tanıtma metnini doğru ritimle söylemek'],
    ['Bağlantılı konuşma ve tonlama', 'en-baglanti', 'Kafe diyaloğunu doğal tonlamayla canlandırmak'],
  ],
};
