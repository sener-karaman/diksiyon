"""Create the Word reference document (styles) used by pandoc for the DOCX books."""
import subprocess
import sys
from pathlib import Path

from docx import Document
from docx.enum.style import WD_STYLE_TYPE
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt, RGBColor, Mm

INK = RGBColor(0x1D, 0x24, 0x33)
ACCENT = RGBColor(0x1F, 0x5F, 0x8B)
REC = RGBColor(0xC8, 0x45, 0x2F)
MUTED = RGBColor(0x5B, 0x64, 0x74)
BODY_FONT = "Cambria"
HEAD_FONT = "Calibri"


def set_font(style, name, size=None, bold=None, italic=None, color=None):
    f = style.font
    f.name = name
    rpr = style.element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    for a in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rfonts.set(qn(a), name)
    for a in ("w:asciiTheme", "w:hAnsiTheme", "w:cstheme", "w:eastAsiaTheme"):
        if rfonts.get(qn(a)) is not None:
            del rfonts.attrib[qn(a)]
    if size:
        f.size = Pt(size)
    if bold is not None:
        f.bold = bold
    if italic is not None:
        f.italic = italic
    if color is not None:
        f.color.rgb = color


def shade(style, fill):
    ppr = style.element.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    ppr.append(shd)


def left_border(style, color, size=24, space=8):
    ppr = style.element.get_or_add_pPr()
    bdr = OxmlElement("w:pBdr")
    left = OxmlElement("w:left")
    left.set(qn("w:val"), "single")
    left.set(qn("w:sz"), str(size))
    left.set(qn("w:space"), str(space))
    left.set(qn("w:color"), color)
    bdr.append(left)
    ppr.append(bdr)


def get(doc, name):
    for s in doc.styles:
        if s.name == name:
            return s
    return None


def para_style(doc, name, base="Normal"):
    styles = doc.styles
    st = get(doc, name) or styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
    st.base_style = get(doc, base)
    return st


def char_style(doc, name):
    styles = doc.styles
    return get(doc, name) or styles.add_style(name, WD_STYLE_TYPE.CHARACTER)


def main(out):
    out = Path(out)
    raw = subprocess.run(["pandoc", "--print-default-data-file", "reference.docx"],
                         capture_output=True, check=True).stdout
    out.write_bytes(raw)
    doc = Document(str(out))
    st = doc.styles

    for sec in doc.sections:
        sec.page_width, sec.page_height = Mm(210), Mm(297)
        sec.left_margin = sec.right_margin = Mm(22)
        sec.top_margin = sec.bottom_margin = Mm(22)

    for name in ("Normal", "Body Text", "First Paragraph", "Compact"):
        if get(doc, name):
            set_font(get(doc, name), BODY_FONT, 11, color=INK)
            pf = get(doc, name).paragraph_format
            pf.space_after = Pt(5)
            pf.line_spacing = 1.2
    heads = {"Title": (30, INK), "Subtitle": (15, MUTED), "Heading 1": (22, INK), "Heading 2": (15, ACCENT),
             "Heading 3": (12.5, INK), "Heading 4": (11.5, ACCENT)}
    for name, (size, color) in heads.items():
        s = get(doc, name)
        if s:
            set_font(s, HEAD_FONT, size, bold=(name not in ("Subtitle",)), italic=False, color=color)
            pf = s.paragraph_format
            pf.keep_with_next = True
            pf.space_before = Pt({"Title": 120, "Subtitle": 6, "Heading 1": 0, "Heading 2": 16,
                                  "Heading 3": 12, "Heading 4": 10}[name])
            pf.space_after = Pt(6)
    get(doc, "Heading 1").paragraph_format.page_break_before = True
    if get(doc, "TOC Heading"):
        set_font(get(doc, "TOC Heading"), HEAD_FONT, 20, bold=True, color=INK)

    boxes = {  # name: (fill, border)
        "Egzersiz": ("F7F4EE", "1F5F8B"),
        "Okuma": ("F7F4EE", "C8452F"),
        "Ses Kartı": ("FFFFFF", "1F5F8B"),
        "İpucu": ("E9F4EE", "2F7D5B"),
        "Uyarı": ("FBF1DF", "A96A12"),
        "Not": ("E7F0F6", "1F5F8B"),
    }
    for name, (fill, border) in boxes.items():
        s = para_style(doc, name)
        set_font(s, BODY_FONT, 10.5, color=INK)
        s.paragraph_format.space_after = Pt(3)
        s.paragraph_format.left_indent = Mm(3)
        shade(s, fill)
        left_border(s, border)
        q = para_style(doc, name + " Alıntı", name)
        set_font(q, BODY_FONT, 11, italic=False, color=INK)
        q.paragraph_format.left_indent = Mm(8)

    tw = para_style(doc, "Tekerleme")
    set_font(tw, BODY_FONT, 13, italic=True, color=INK)
    tw.paragraph_format.space_before = Pt(8)
    tw.paragraph_format.space_after = Pt(2)
    tw.paragraph_format.keep_with_next = True
    left_border(tw, "1F5F8B", 12, 6)
    twn = para_style(doc, "Tekerleme Not")
    set_font(twn, BODY_FONT, 9.5, italic=False, color=MUTED)
    left_border(twn, "1F5F8B", 12, 6)

    for name, kw in {"Vurgu": dict(bold=True), "Durak": dict(bold=True, color=REC),
                     "Tonlama": dict(bold=True, color=ACCENT), "Odak": dict(bold=True, color=ACCENT)}.items():
        cs = char_style(doc, name)
        cs.font.bold = kw.get("bold")
        if "color" in kw:
            cs.font.color.rgb = kw["color"]
        if name == "Vurgu":
            cs.font.underline = True
        if name == "Odak":
            cs.font.size = Pt(8.5)
            cs.font.name = HEAD_FONT

    if get(doc, "Table"):
        set_font(get(doc, "Table"), BODY_FONT, 9.5, color=INK)
    doc.save(str(out))
    print("reference.docx written:", out)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).with_name("reference.docx"))
