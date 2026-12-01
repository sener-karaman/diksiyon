#!/usr/bin/env python3
"""Build the Diksiyon Atölyesi books from Markdown.

    python3 src/build/build.py            # everything
    python3 src/build/build.py --html     # only the app fragments (books/*.html)

Outputs
  books/tr.html, books/en.html                 HTML fragments loaded by the app
  downloads/Diksiyon-Turkce.pdf / .docx        Turkish book
  downloads/Diksiyon-Ingilizce.pdf / .docx     English book

Requires: pandoc (>= 3), Python packages weasyprint, python-docx, beautifulsoup4.
"""
import json
import re
import subprocess
import sys
import tempfile
from datetime import date
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "src" / "books"
BUILD = ROOT / "src" / "build"
LUA = BUILD / "diksiyon.lua"

BOOKS = {
    "tr": {
        "title": "Türkçe Diksiyon",
        "subtitle": "Nefes, ses, boğumlanma ve etkili okuma için alıştırma kitabı",
        "kicker": "Diksiyon Atölyesi · Kitap 1",
        "file": "Diksiyon-Turkce",
        "lang": "tr",
    },
    "en": {
        "title": "İngilizce Diksiyon ve Telaffuz",
        "subtitle": "Türkçe konuşanlar için sesler, vurgu, ritim ve tonlama alıştırmaları",
        "kicker": "Diksiyon Atölyesi · Kitap 2",
        "file": "Diksiyon-Ingilizce",
        "lang": "tr",
    },
}

TR_SLUG = str.maketrans({"ç": "c2", "ş": "s2", "ğ": "g2", "ı": "i2", "ö": "o2", "ü": "u2"})


def tr_slug(s):
    return s.translate(TR_SLUG)


# ---------------------------------------------------------------- sounds → markdown
def gen_tr_vowels(d):
    out = ["## Sekiz ünlü, tek tek", ""]
    for v in d["vowels"]:
        sid = tr_slug(v["id"])
        out += [
            f'::: {{.sound #snd-tr-{sid} sound="{v["id"]}" cat="vowel"}}',
            f'#### {v["symbol"]} · [{v["ipa"]}]',
            "",
            f'*{v["features"]}*',
            "",
            "| Çene | Dudaklar | Dil |",
            "|---|---|---|",
            f'| {v["jaw"]} | {v["lips"]} | {v["tongue"]} |',
            "",
            f'**Örnekler:** {" · ".join(v["examples"])}',
            "",
            f'**Sık yapılan hata:** {v["mistakes"]}',
            "",
            f'**Hece:** {v["drill"]}',
            ":::",
            "",
        ]
    return "\n".join(out)


def gen_tr_consonants(d):
    places = d["places"]
    by_id = {c["id"]: c for c in d["consonants"]}
    out = []
    for g in d["groups"]:
        out += [f'### {g["title"]}: {", ".join(g["members"])}', ""]
        for cid in g["members"]:
            c = by_id[cid]
            place = " / ".join(places[p] for p in c["place"])
            if c.get("voiced") is True:
                voice = "Ötümlü" + (f' (çifti: **{c["pair"]}**)' if c.get("pair") else "")
            elif c.get("voiced") is False:
                voice = "Ötümsüz" + (f' (çifti: **{c["pair"]}**)' if c.get("pair") else "")
            else:
                voice = "—"
            out += [
                f'::: {{.sound #snd-tr-{tr_slug(cid)} sound="{cid}" cat="consonant" place="{c["place"][0]}"}}',
                f'#### {c["symbol"]} · [{c["ipa"]}]',
                "",
                "| Çıkış noktası | Çıkış biçimi | Ötümlülük |",
                "|---|---|---|",
                f"| {place} | {c['manner']} | {voice} |",
                "",
                f'**Nasıl söylenir?** {c["how"]}',
                "",
                f'**Örnek kelimeler:** {" · ".join(c["examples"])}',
                "",
                f'**Cümle:** *{c["sentence"]}*',
                "",
                f'**Sık yapılan hata:** {c["mistakes"]}',
                "",
                f'**Hece:** {c["drill"]}',
                ":::",
                "",
            ]
    return "\n".join(out)


def ex_list(pairs):
    return " · ".join(f"*{w}* ({m})" for w, m in pairs)


def gen_en_vowels(d):
    by_id = {v["id"]: v for v in d["vowels"]}
    out = ["## Ses ses ünlüler", ""]
    idx = 0
    for g in d["groups"][:3]:
        out += [f'### {g["title"]}', ""]
        for vid in g["members"]:
            v = by_id[vid]
            idx += 1
            out += [
                f'::: {{.sound #snd-en-v{idx:02d} sound="{vid}" cat="vowel"}}',
                f'#### [{v["ipa"]}] · {v["keyword"]}',
                "",
                f'**Türkçe ipucu:** {v["hint"]}',
                "",
                f'**Nasıl söylenir?** {v["how"]}',
                "",
                f'**Yazılışları:** {v["spellings"]}',
                "",
                f'**Örnekler:** {ex_list(v["examples"])}',
                "",
                f'**Karşılaştırın:** {" · ".join(f"*{a}* – *{b}*" for a, b in v["pairs"])}',
                "",
                f'**Cümle:** *{v["sentence"][0]}* — {v["sentence"][1]}',
                "",
                f'**Sık yapılan hata:** {v["mistake"]}',
                ":::",
                "",
            ]
    return "\n".join(out)


def gen_en_consonants(d):
    places = d["places"]
    by_id = {c["id"]: c for c in d["consonants"]}
    out = ["## Ses ses ünsüzler", ""]
    idx = 0
    for g in d["groups"][3:]:
        out += [f'### {g["title"]}', ""]
        for cid in g["members"]:
            c = by_id[cid]
            idx += 1
            place = " + ".join(places[p] for p in c["place"])
            voice = "Ötümlü" if c["voiced"] else "Ötümsüz"
            out += [
                f'::: {{.sound #snd-en-c{idx:02d} sound="{cid}" cat="consonant" place="{c["place"][0]}"}}',
                f'#### [{c["ipa"]}] · {c["keyword"]}',
                "",
                "| Çıkış noktası | Çıkış biçimi | Ötümlülük |",
                "|---|---|---|",
                f"| {place} | {c['manner']} | {voice} |",
                "",
                f'**Türkçe ipucu:** {c["hint"]}',
                "",
                f'**Nasıl söylenir?** {c["how"]}',
                "",
                f'**Örnekler:** {ex_list(c["examples"])}',
                "",
                f'**Karşılaştırın:** {" · ".join(f"*{a}* – *{b}*" for a, b in c["pairs"])}',
                "",
                f'**Cümle:** *{c["sentence"][0]}* — {c["sentence"][1]}',
                "",
                f'**Sık yapılan hata:** {c["mistake"]}',
                ":::",
                "",
            ]
    return "\n".join(out)


# ---------------------------------------------------------------- assemble
def assemble(lang):
    d = json.loads((ROOT / "data" / f"sounds-{lang}.json").read_text(encoding="utf-8"))
    files = sorted((SRC / lang).glob("*.md"))
    parts = []
    n = 0
    for i, f in enumerate(files):
        text = f.read_text(encoding="utf-8")
        numbered = 0 < i < len(files) - 1
        if numbered:
            n += 1
            text = re.sub(r"^# (.+?) \{#([\w-]+)\}", lambda m: f'# {m.group(1)} {{#{m.group(2)} chap="{n}"}}', text, count=1, flags=re.M)
        parts.append(text)
    md = "\n\n".join(parts)
    gens = {
        f"{{{{VOWELS:{lang}}}}}": (gen_tr_vowels if lang == "tr" else gen_en_vowels)(d),
        f"{{{{CONSONANTS:{lang}}}}}": (gen_tr_consonants if lang == "tr" else gen_en_consonants)(d),
    }
    for k, v in gens.items():
        md = md.replace(k, v)
    return md


def pandoc(md, to, out=None, extra=()):
    args = ["pandoc", "-f", "markdown", "-t", to, "--lua-filter", str(LUA), *extra]
    if out:
        args += ["-o", str(out)]
    r = subprocess.run(args, input=md.encode("utf-8"), capture_output=True, cwd=ROOT)
    if r.returncode != 0:
        sys.exit(r.stderr.decode())
    if r.stderr:
        print(r.stderr.decode(), file=sys.stderr)
    return r.stdout.decode("utf-8")


def html_fragment(lang, md):
    html = pandoc(md, "html5", extra=["--section-divs"])
    soup = BeautifulSoup(html, "html.parser")
    # pandoc wraps the h4 titles inside boxes in their own <section>: unwrap them
    for sec in soup.select("div section.level4"):
        sec.unwrap()
    # chapter numbers
    for h in soup.find_all("h1"):
        sec = h.find_parent("section")
        num = sec.get("data-chap") if sec else None
        h["data-title"] = h.get_text(" ", strip=True)
        if num:
            badge = soup.new_tag("span", attrs={"class": "chap-num"})
            badge.string = f"Bölüm {num}"
            h.insert(0, badge)
    # word counts for reading passages (used by the speed meter)
    for div in soup.select("div.reading"):
        text = " ".join(bq.get_text(" ") for bq in div.find_all("blockquote"))
        text = re.sub(r"[/↗↘→‿]", " ", text)
        words = [w for w in re.split(r"\s+", text) if re.search(r"\w", w)]
        div["data-words"] = str(len(words))
    return str(soup)


# ---------------------------------------------------------------- print / PDF
def toc_html(soup, lang):
    items = []
    for h in soup.find_all(["h1", "h2"]):
        sec = h.find_parent("section")
        hid = sec.get("id") if sec else h.get("id")
        if not hid:
            continue
        title = h.get_text(" ", strip=True)
        num = ""
        badge = h.find("span", class_="chap-num")
        if badge:
            num = badge.get_text()
            title = title.replace(num, "", 1).strip()
        cls = "toc-1" if h.name == "h1" else "toc-2"
        numhtml = f'<span class="toc-num">{num.replace("Bölüm ", "")}</span>' if num else '<span class="toc-num"></span>'
        items.append(f'<li class="{cls}"><a href="#{hid}">{numhtml}<span class="toc-title">{title}</span></a></li>')
    return f'<nav class="toc"><h1 class="toc-head">İçindekiler</h1><ul>{"".join(items)}</ul></nav>'


def print_html(lang, fragment):
    meta = BOOKS[lang]
    soup = BeautifulSoup(fragment, "html.parser")
    toc = toc_html(soup, lang)
    year = date.today().year
    cover = f"""
<section class="cover cover-{lang}">
  <div class="cover-kicker">{meta['kicker']}</div>
  <div class="cover-art" aria-hidden="true">{wave_svg(lang)}</div>
  <h1 class="cover-title">{meta['title']}</h1>
  <p class="cover-sub">{meta['subtitle']}</p>
  <p class="cover-meta">Alıştırma kitabı · {year}</p>
</section>"""
    return f"""<!DOCTYPE html><html lang="{meta['lang']}"><head><meta charset="utf-8">
<title>{meta['title']}</title>
<link rel="stylesheet" href="src/build/print-fonts.css"><link rel="stylesheet" href="src/build/print.css"></head>
<body class="book book-{lang}">{cover}{toc}<main>{fragment}</main></body></html>"""


def wave_svg(lang):
    # decorative waveform for the cover: deterministic bars
    import math
    bars = []
    n = 46
    for i in range(n):
        t = i / (n - 1)
        h = 12 + 70 * abs(math.sin(t * math.pi * (3.2 if lang == "tr" else 4.1))) * (0.35 + 0.65 * math.sin(t * math.pi))
        x = 6 + i * 13
        bars.append(f'<rect x="{x}" y="{50 - h / 2:.1f}" width="7" height="{h:.1f}" rx="3.5"/>')
    return f'<svg viewBox="0 0 610 100" xmlns="http://www.w3.org/2000/svg">{"".join(bars)}</svg>'


def build_pdf(lang, fragment, out):
    from weasyprint import HTML
    # WeasyPrint's SVG renderer ignores the <style> block of our figures: use the PNG renders
    html = print_html(lang, fragment).replace('.svg"', '.png"')
    (BUILD / "tmp").mkdir(exist_ok=True)
    (BUILD / "tmp" / f"print-{lang}.html").write_text(html, encoding="utf-8")
    HTML(string=html, base_url=str(ROOT) + "/").write_pdf(str(out))


# ---------------------------------------------------------------- DOCX
def build_docx(lang, md, out):
    ref = BUILD / "reference.docx"
    if not ref.exists():
        import make_reference
        make_reference.main(ref)
    meta = BOOKS[lang]
    header = f"---\ntitle: \"{meta['title']}\"\nsubtitle: \"{meta['subtitle']}\"\nlang: tr-TR\n---\n\n"
    pandoc(header + md, "docx", out=out, extra=["--reference-doc", str(ref), "--toc", "--toc-depth=2",
                                                "--resource-path", str(ROOT)])


def main():
    only_html = "--html" in sys.argv
    sys.path.insert(0, str(BUILD))
    (ROOT / "books").mkdir(exist_ok=True)
    (ROOT / "downloads").mkdir(exist_ok=True)
    for lang in ("tr", "en"):
        md = assemble(lang)
        (BUILD / "tmp").mkdir(exist_ok=True)
        (BUILD / "tmp" / f"{lang}.md").write_text(md, encoding="utf-8")
        frag = html_fragment(lang, md)
        (ROOT / "books" / f"{lang}.html").write_text(frag, encoding="utf-8")
        print(f"[{lang}] books/{lang}.html")
        if only_html:
            continue
        name = BOOKS[lang]["file"]
        build_pdf(lang, frag, ROOT / "downloads" / f"{name}.pdf")
        print(f"[{lang}] downloads/{name}.pdf")
        build_docx(lang, md, ROOT / "downloads" / f"{name}.docx")
        print(f"[{lang}] downloads/{name}.docx")


if __name__ == "__main__":
    main()
