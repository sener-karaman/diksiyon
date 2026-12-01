"""Generate the vocal-tract (sagittal section) diagrams used by the books and the app.

Outputs (in assets/img/):
  ses-yolu-tr.svg / ses-yolu-en.svg          organ labels (book figure)
  cikis-noktalari-tr.svg / -en.svg           numbered articulation places (book figure)
  vocal-tract.svg                            unlabeled base with highlightable ids (app)
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets" / "img"
OX = 70  # horizontal offset of the drawing inside the canvas

# --- drawing (coordinates before offset) ---------------------------------
FACE = ("M150 112 C140 140 115 175 98 198 C94 204 100 212 112 212 L128 214 "
        "C124 228 120 240 116 252 C104 256 102 266 112 271 "
        "M112 274 C100 278 102 292 118 296 C126 302 126 310 118 318 "
        "C108 332 112 350 130 356 C160 366 195 368 215 372 "
        "C228 378 236 392 236 410 C236 422 232 428 238 436 C244 446 246 456 246 470 L248 530")
NASAL_ROOF = "M128 214 C126 196 134 170 152 156 C190 150 250 152 292 160 C318 166 336 182 340 196"
PHARYNX_WALL = "M340 196 C346 230 348 270 348 320 C348 380 350 430 352 470 L354 530"
TURBINATES = ["M178 172 C205 164 250 166 282 176 C252 182 205 182 178 172 Z",
              "M170 190 C200 182 250 184 290 194 C252 200 202 200 170 190 Z"]
PALATE_BONE = ("M136 212 C160 208 210 206 266 210 L266 222 C240 219 210 218 190 225 "
               "C178 230 170 238 163 244 C158 246 155 243 154 240 C148 228 142 220 136 212 Z")
VELUM = "M266 210 C290 212 312 224 322 244 C328 258 322 272 314 274 C306 268 300 256 290 244 C282 234 274 226 266 222 Z"
UPPER_LIP_IN = "M112 271 C122 268 132 266 140 266"
LOWER_LIP_IN = "M112 274 C120 278 128 281 136 283"
UPPER_TOOTH = "M141 243 C145 238 156 236 160 240 L155 270 C154 277 146 278 145 272 Z"
LOWER_TOOTH = "M144 306 C148 309 158 308 161 303 L155 283 C153 278 147 278 146 283 Z"
TONGUE = ("M160 291 C164 280 176 272 192 266 C220 256 256 252 286 262 C306 270 314 292 312 320 "
          "C310 344 302 360 292 372 L280 380 C250 372 200 352 172 334 C162 325 156 309 160 291 Z")
MANDIBLE = ("M146 306 C150 330 166 348 200 358 C228 366 258 372 280 380 L276 392 "
            "C248 386 214 378 186 370 C156 362 132 352 126 340 C124 326 130 312 146 306 Z")
EPIGLOTTIS = "M292 372 C298 358 306 350 316 345 C318 362 310 380 300 394 C297 386 294 380 292 372 Z"
LARYNX_FRONT = "M268 396 C264 420 262 446 262 470"
LARYNX_BACK = "M322 398 C322 420 322 446 322 470"
FOLD_FRONT = "M263 434 L288 441 L263 448 Z"
FOLD_BACK = "M321 434 L297 441 L321 448 Z"
TRACHEA = "M262 470 L264 530 M322 470 L320 530"
TRACHEA_RINGS = [480, 494, 508, 522]
ESOPH = "M326 452 C328 480 330 505 330 530 M346 452 C346 480 348 505 348 530"

PLACES = {
    "bilabial": (109, 272.5),
    "labiodental": (134, 278),
    "interdental": (150, 276),
    "dental": (157, 256),
    "alveolar": (166, 244),
    "postalveolar": (184, 233),
    "palatal": (228, 221),
    "velar": (286, 236),
    "glottal": (292.5, 441),
}
TONGUE_PARTS = {"tip": (162, 288), "blade": (180, 270), "front": (225, 258), "back": (282, 266), "root": (306, 320)}

ORGANS = {
    "tr": [
        ("Burun boşluğu", (220, 160), (560, 112)),
        ("Sert damak", (215, 214), (560, 150)),
        ("Yumuşak damak", (296, 232), (560, 188)),
        ("Küçük dil", (316, 266), (560, 226)),
        ("Yutak", (332, 300), (560, 264)),
        ("Dil kökü", (306, 330), (560, 302)),
        ("Gırtlak kapağı", (308, 362), (560, 340)),
        ("Ses telleri", (318, 441), (560, 428)),
        ("Yemek borusu", (338, 500), (560, 476)),
        ("Nefes borusu", (292, 510), (560, 516)),
        ("Dudaklar", (106, 266), (8, 250)),
        ("Dişler", (148, 252), (8, 214)),
        ("Diş eti", (164, 244), (8, 178)),
        ("Dil ucu", (163, 290), (8, 300)),
        ("Dil sırtı", None, (262, 246)),
        ("Çene", (150, 350), (8, 340)),
    ],
    "en": [
        ("Burun boşluğu", (220, 160), (560, 112)),
        ("Sert damak", (215, 214), (560, 150)),
        ("Yumuşak damak", (296, 232), (560, 188)),
        ("Küçük dil", (316, 266), (560, 226)),
        ("Yutak", (332, 300), (560, 264)),
        ("Dil kökü", (306, 330), (560, 302)),
        ("Gırtlak kapağı", (308, 362), (560, 340)),
        ("Ses telleri", (318, 441), (560, 428)),
        ("Yemek borusu", (338, 500), (560, 476)),
        ("Nefes borusu", (292, 510), (560, 516)),
        ("Dudaklar", (106, 266), (8, 250)),
        ("Dişler", (148, 252), (8, 214)),
        ("Diş eti", (164, 244), (8, 178)),
        ("Dil ucu", (163, 290), (8, 300)),
        ("Dil sırtı", None, (262, 246)),
        ("Çene", (150, 350), (8, 340)),
    ],
}

PLACE_FIG = {
    "tr": [
        ("1", "bilabial", "İki dudak · b p m"),
        ("2", "labiodental", "Dudak-diş · f v"),
        ("3", "dental", "Diş arkası · t d n"),
        ("4", "alveolar", "Diş eti · s z l r"),
        ("5", "postalveolar", "Diş eti arkası · ç c ş j"),
        ("6", "palatal", "Sert damak · y, ince k g"),
        ("7", "velar", "Yumuşak damak · kalın k g, ğ"),
        ("8", "glottal", "Gırtlak · h"),
    ],
    "en": [
        ("1", "bilabial", "İki dudak · p b m w"),
        ("2", "labiodental", "Dudak-diş · f v"),
        ("3", "interdental", "Dişler arası · θ ð"),
        ("4", "alveolar", "Diş eti · t d n s z l"),
        ("5", "postalveolar", "Diş eti arkası · ʃ ʒ tʃ dʒ r"),
        ("6", "palatal", "Sert damak · j"),
        ("7", "velar", "Yumuşak damak · k g ŋ (w)"),
        ("8", "glottal", "Gırtlak · h"),
    ],
}
# badge positions (absolute canvas coordinates)
BADGES = {"1": (30, 250), "2": (30, 300), "3": (205, 40), "4": (240, 40), "5": (275, 40),
          "6": (310, 40), "7": (345, 40), "8": (450, 441)}

STYLE = """
.face{fill:none;stroke:#3b3f4a;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.line{fill:none;stroke:#3b3f4a;stroke-width:1.6;stroke-linecap:round}
.thin{fill:none;stroke:#8a8f9c;stroke-width:1.2;stroke-linecap:round}
.bone{fill:#efe6d6;stroke:#a89878;stroke-width:1.2}
.soft{fill:#f3c3c0;stroke:#c97b77;stroke-width:1.3}
.tongue{fill:#e89a9a;stroke:#b25d5d;stroke-width:1.5}
.tooth{fill:#ffffff;stroke:#8a8f9c;stroke-width:1.3}
.fold{fill:#d9534f;stroke:#a33b38;stroke-width:1}
.tube{fill:#f6f1ea;stroke:none}
.lbl{font:600 13px 'DejaVu Sans',Arial,sans-serif;fill:#2a2d35}
.lead{stroke:#6b7280;stroke-width:.9;fill:none}
.dot{fill:#2a2d35}
.badge circle{fill:#1f5f8b}
.badge text{font:700 12px 'DejaVu Sans',Arial,sans-serif;fill:#fff;text-anchor:middle;dominant-baseline:central}
.pt{fill:#1f5f8b;stroke:#fff;stroke-width:1.5}
.legend{font:12.5px 'DejaVu Sans',Arial,sans-serif;fill:#2a2d35}
.place{fill:#1f5f8b;fill-opacity:0;stroke:none;transition:fill-opacity .2s}
.place.on{fill-opacity:.9}
.ring{fill:none;stroke:#1f5f8b;stroke-width:3;opacity:0}
.place-g.on .ring{opacity:1}
.place-g.on .place{fill-opacity:1}
.air{fill:none;stroke:#2f9e6e;stroke-width:3;stroke-dasharray:6 6;opacity:0}
.air.on{opacity:.9}
"""


def drawing(with_ids=False):
    g = [f'<g transform="translate({OX},0)">']
    g.append(f'<path class="tube" d="M268 396 L322 398 L322 530 L264 530 Z"/>')
    g.append(f'<path class="line" d="{NASAL_ROOF}"/>')
    for t in TURBINATES:
        g.append(f'<path class="soft" d="{t}" style="fill:#f7dcd9"/>')
    g.append(f'<path class="line" d="{PHARYNX_WALL}"/>')
    g.append(f'<path class="bone" d="{MANDIBLE}"/>')
    g.append(f'<path class="bone" d="{PALATE_BONE}"/>')
    g.append(f'<path class="soft" d="{VELUM}"/>')
    g.append(f'<path class="tooth" d="{UPPER_TOOTH}"/>')
    g.append(f'<path class="tooth" d="{LOWER_TOOTH}"/>')
    g.append(f'<path class="tongue" d="{TONGUE}"' + (' id="tongue"' if with_ids else '') + '/>')
    g.append(f'<path class="soft" d="{EPIGLOTTIS}"/>')
    g.append(f'<path class="line" d="{LARYNX_FRONT}"/>')
    g.append(f'<path class="line" d="{LARYNX_BACK}"/>')
    g.append(f'<path class="fold" d="{FOLD_FRONT}"/>')
    g.append(f'<path class="fold" d="{FOLD_BACK}"/>')
    g.append(f'<path class="line" d="{TRACHEA}"/>')
    for y in TRACHEA_RINGS:
        g.append(f'<path class="thin" d="M265 {y} Q292 {y+6} 320 {y}"/>')
    g.append(f'<path class="thin" d="{ESOPH}"/>')
    g.append(f'<path class="line" d="{UPPER_LIP_IN}"/>')
    g.append(f'<path class="line" d="{LOWER_LIP_IN}"/>')
    g.append(f'<path class="face" d="{FACE}"/>')
    if with_ids:
        # airflow paths: oral and nasal
        g.append('<path id="air-oral" class="air" d="M292 520 L292 450 L300 400 C312 360 318 320 300 296 '
                 'C270 280 220 276 180 280 C150 282 120 276 80 274"/>')
        g.append('<path id="air-nasal" class="air" d="M292 520 L292 450 L300 400 C318 340 330 260 326 210 '
                 'C318 180 270 176 200 182 C160 186 130 198 100 205"/>')
        for name, (x, y) in PLACES.items():
            g.append(f'<g class="place-g" id="pl-{name}"><circle class="ring" cx="{x}" cy="{y}" r="13"/>'
                     f'<circle class="place" cx="{x}" cy="{y}" r="6.5"/></g>')
    g.append('</g>')
    return "\n".join(g)


def svg(body, w=700, h=540, title=""):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" '
            f'role="img" aria-label="{title}"><title>{title}</title><style>{STYLE}</style>\n{body}\n</svg>\n')


def organs_fig(lang):
    parts = [drawing()]
    for label, pt, (lx, ly) in ORGANS[lang]:
        if pt is None:  # inline label without leader line
            parts.append(f'<text class="lbl" x="{lx}" y="{ly}" style="font-size:12px">{label}</text>')
            continue
        px, py = pt
        ax, ay = px + OX, py
        if lx > 300:  # right column
            tx = lx
            parts.append(f'<path class="lead" d="M{ax} {ay} L{tx - 6} {ly - 4}"/>')
            parts.append(f'<circle class="dot" cx="{ax}" cy="{ay}" r="2.6"/>')
            parts.append(f'<text class="lbl" x="{tx}" y="{ly}">{label}</text>')
        else:
            tw = 7.6 * len(label)
            parts.append(f'<path class="lead" d="M{ax} {ay} L{lx + tw + 4} {ly - 4}"/>')
            parts.append(f'<circle class="dot" cx="{ax}" cy="{ay}" r="2.6"/>')
            parts.append(f'<text class="lbl" x="{lx}" y="{ly}">{label}</text>')
    return svg("\n".join(parts), 700, 540, "Konuşma organları").replace('viewBox="0 0 700 540" width="700" height="540"', 'viewBox="0 95 700 445" width="700" height="445"')


def places_fig(lang):
    parts = [drawing()]
    for num, place, _ in PLACE_FIG[lang]:
        px, py = PLACES[place]
        ax, ay = px + OX, py
        bx, by = BADGES[num]
        parts.append(f'<path class="lead" d="M{ax} {ay} L{bx} {by}"/>')
        parts.append(f'<circle class="pt" cx="{ax}" cy="{ay}" r="5"/>')
        parts.append(f'<g class="badge"><circle cx="{bx}" cy="{by}" r="11"/><text x="{bx}" y="{by}">{num}</text></g>')
    # legend
    y0 = 140
    parts.append('<g>')
    for i, (num, _, text) in enumerate(PLACE_FIG[lang]):
        y = y0 + i * 26
        parts.append(f'<g class="badge"><circle cx="452" cy="{y - 4}" r="9"/><text x="452" y="{y - 4}">{num}</text></g>')
        parts.append(f'<text class="legend" x="468" y="{y}">{text}</text>')
    parts.append('</g>')
    return svg("\n".join(parts), 700, 540, "Çıkış noktaları")


def app_fig():
    # scope every rule to svg.vt so the inlined SVG cannot restyle the app
    import re
    scoped = re.sub(r"(^|})\s*([^{}]+)\{", lambda m: m.group(1) + "\n" + ",".join("svg.vt " + sel.strip() for sel in m.group(2).split(",")) + "{", STYLE)
    out = svg(drawing(with_ids=True), 440, 540, "Ağız kesiti")
    out = out.replace(f"<style>{STYLE}</style>", f"<style>{scoped}</style>").replace("<svg ", '<svg class="vt" ', 1)
    return out.replace('viewBox="0 0 440 540" width="440" height="540"', 'viewBox="60 100 380 440"')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for lang in ("tr", "en"):
        (OUT / f"ses-yolu-{lang}.svg").write_text(organs_fig(lang), encoding="utf-8")
        (OUT / f"cikis-noktalari-{lang}.svg").write_text(places_fig(lang), encoding="utf-8")
    (OUT / "vocal-tract.svg").write_text(app_fig(), encoding="utf-8")
    try:
        import cairosvg
        for f in OUT.glob("*.svg"):
            cairosvg.svg2png(url=str(f), write_to=str(f.with_suffix(".png")), output_width=1400 if "vocal" not in f.name else 880, background_color="white")
    except Exception as e:  # PNGs are only needed for the Word export
        print("PNG conversion skipped:", e)
    print("SVG figures written to", OUT)


if __name__ == "__main__":
    main()
