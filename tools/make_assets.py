"""Собирает шрифт и логотипы. Нужен только при изменении логотипа (pip install fonttools)."""
import math, os, shutil
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen

SRC = "/usr/share/fonts/truetype/google-fonts/ofl/montserrat/"
ROOT = os.path.join(os.path.dirname(__file__), "..", "public")

# --- шрифт: латиница (+ туркменские буквы) и кириллица ---
font = instancer.instantiateVariableFont(TTFont(SRC + "Montserrat[wght].ttf"), {"wght": (400, 700)})
opt = subset.Options(); opt.flavor = "woff"; opt.layout_features = ["kern", "liga", "tnum", "lnum"]
s = subset.Subsetter(opt)
uni = list(range(0x20, 0x180)) + list(range(0x400, 0x460)) + [0x2013,0x2014,0x2018,0x2019,0x201C,0x201D,0x201E,0x2022,0x2026,0x2116,0x2212,0xAB,0xBB]
s.populate(unicodes=uni); s.subset(font)
font.flavor = "woff"; font.save(ROOT + "/fonts/montserrat.woff")
shutil.copy(SRC + "OFL.txt", ROOT + "/fonts/OFL.txt")

bold = instancer.instantiateVariableFont(TTFont(SRC + "Montserrat[wght].ttf"), {"wght": 700})
cmap, glyphs = bold.getBestCmap(), bold.getGlyphSet()

def text_path(text, cx, baseline, width, fill):
    adv = [glyphs[cmap[ord(c)]].width for c in text]
    scale = width / sum(adv)
    x, out = cx - width / 2, []
    for c, a in zip(text, adv):
        pen = SVGPathPen(glyphs); glyphs[cmap[ord(c)]].draw(pen)
        if pen.getCommands():
            out.append(f'<path transform="translate({x:.1f} {baseline}) scale({scale:.4f} {-scale:.4f})" d="{pen.getCommands()}"/>')
        x += a * scale
    return f'<g fill="{fill}">' + "".join(out) + "</g>"

def rosette(cx, cy):
    out = []
    for i in range(8):
        out.append(f'<g transform="rotate({i*45} {cx} {cy})">'
                   f'<path d="M{cx-9} {cy-43}C{cx-20} {cy-52} {cx-7} {cy-58} {cx} {cy-64}C{cx+7} {cy-58} {cx+20} {cy-52} {cx+9} {cy-43}"/>'
                   f'<circle cx="{cx+16.5}" cy="{cy-40}" r="6"/></g>')
    out += [f'<circle cx="{cx}" cy="{cy}" r="{r}"/>' for r in (40, 30)]
    out.append(f'<circle cx="{cx}" cy="{cy}" r="10" stroke-width="7"/>')
    return "".join(out)

def door(color):
    r = lambda x,y,w,h,sw: f'<rect x="{x}" y="{y}" width="{w}" height="{h}" stroke-width="{sw}"/>'
    p = [f'<g fill="none" stroke="{color}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">',
         '<path stroke-width="7" d="M549 1148V234H1048V1148Z"/>',
         '<path stroke-width="7" d="M588 1148V273H1008V1148"/>',
         '<path d="M650 273V1148M946 273V1148M650 337H946M650 826H946M650 868H946M650 1083H946"/>',
         r(660,346,276,470,3.5), r(679,366,238,431,3.5), r(660,877,276,196,3.5), r(679,897,238,156,3.5)]
    for y in (345, 509, 995):
        p.append(f'<rect x="579" y="{y}" width="18" height="66" rx="6" stroke-width="5"/><path d="M579 {y+25}h18M579 {y+40}h18"/>')
    p.append(rosette(798, 508))
    p.append('<g stroke-width="5"><circle cx="970" cy="724" r="15"/><path fill="#333333" d="M902 724c18-10 40-8 66-8a8 8 0 010 16c-24 0-44-8-64 3z"/><circle cx="970" cy="769" r="15"/></g></g>')
    return "".join(p)

def svg(vb, body, bg=None):
    x,y,w,h = vb
    rect = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{bg}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}">{rect}{body}</svg>'

A = ROOT + "/assets/"
open(A+"logo.svg","w").write(svg((0,0,1600,1600), door("#fff") + text_path("BERK GAPY", 800, 1388, 1270, "#fff"), "#333333"))
open(A+"logo-light.svg","w").write(svg((0,0,1600,1600), door("#333333").replace('fill="#333333" d="M902','fill="#fff" d="M902') + text_path("BERK GAPY", 800, 1388, 1270, "#333333"), "#fff"))
open(A+"door-line.svg","w").write(svg((540,225,517,932), door("#fff")))
# упрощённый знак: читается в маленьком размере
def mark(c): return (f'<g fill="none" stroke="{c}" stroke-width="4" stroke-linejoin="round"><path d="M14 60V4h36v56"/>'
        f'<path stroke-width="2.5" d="M21 11h22v26H21zM21 43h22v12H21z"/><circle cx="32" cy="24" r="4.5" stroke-width="2.5"/></g>')
open(A+"mark.svg","w").write(svg((0,0,64,64), mark("#fff")))
open(A+"favicon.svg","w").write(svg((0,0,64,64), mark("#fff"), "#333333"))
head = '<g transform="translate(0 4)">' + mark("#fff") + '</g>' + text_path("BERK GAPY", 218, 48, 292, "#fff")
open(A+"logo-horizontal.svg","w").write(svg((0,0,372,72), head))

# рисунок двери для главной страницы (линии «прочерчиваются» при открытии)
import re, json
hero = re.sub(r"<(path|rect|circle) ", r'<\1 pathLength="1" ', door("#fff"))
open(ROOT + "/js/hero.js", "w").write("window.HERO_DOOR = " + json.dumps(f'<svg viewBox="540 225 517 932" role="img" aria-label="Berk Gapy">{hero}</svg>') + ";\n")
