from PIL import Image

def analyze_crop(filename, name):
    im = Image.open(filename)
    cw, ch = im.size
    px = im.load()
    colors = {}
    trans = 0
    dark = 0
    for y in range(ch):
        for x in range(cw):
            r, g, b, a = px[x, y]
            if a == 0:
                trans += 1
            else:
                if r < 35 and g < 35 and b < 35:
                    dark += 1
    total = cw * ch
    print(f"[{name}] {cw}x{ch} -> trans: {trans} ({trans/total*100:.1f}%), dark: {dark} ({dark/total*100:.1f}%)")

analyze_crop("scripts/debug_hp.png", "HP")
analyze_crop("scripts/debug_exp.png", "EXP")
analyze_crop("scripts/debug_vigor.png", "VIGOR")
