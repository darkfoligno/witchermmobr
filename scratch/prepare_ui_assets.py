import os
from PIL import Image

# 1. Process sword_UI_HP+mana.png
sword_path = 'public/assets/ui/HP_counters/sword_UI_HP+mana.png'
sword = Image.open(sword_path).convert('RGBA')
w, h = sword.size
print(f"Sword UI size: {w}x{h}")

# Create sword_UI_frame.png:
# We keep the outer metallic sword borders, pommel, crossguard, hilt, blade borders,
# and hollow out the inner fill areas of HP and Mana so dynamic HTML bars can show through.
frame = sword.copy()
f_pix = frame.load()

# Create sword_UI_bg.png:
# A background that shows the empty dark cavity of the HP and Mana slots
bg = Image.new('RGBA', (w, h), (0, 0, 0, 0))
b_pix = bg.load()

for y in range(h):
    for x in range(w):
        r, g, b, a = sword.getpixel((x, y))
        
        # HP bar interior: x: 48..194, y: 19..25
        # If it's the reddish bar fill
        is_hp_fill = (47 <= x <= 194) and (19 <= y <= 25) and (r > 130 and g < 110)
        
        # Mana bar interior: x: 47..188, y: 29..33
        # If it's the greenish/yellowish/bluish bar fill
        is_mana_fill = (47 <= x <= 188) and (29 <= y <= 33) and (g > 100 or b > 100 or r > 150)
        
        if is_hp_fill:
            # In frame: cut out to transparent
            f_pix[x, y] = (0, 0, 0, 0)
            # In bg: dark empty bar cavity
            b_pix[x, y] = (25, 6, 6, 230)
        elif is_mana_fill:
            # In frame: cut out to transparent
            f_pix[x, y] = (0, 0, 0, 0)
            # In bg: dark empty bar cavity
            b_pix[x, y] = (15, 12, 6, 230)
        else:
            if a > 20:
                b_pix[x, y] = (12, 10, 8, int(a * 0.9))

frame_out = 'public/assets/ui/HP_counters/sword_UI_frame.png'
bg_out = 'public/assets/ui/HP_counters/sword_UI_bg.png'
frame.save(frame_out, 'PNG')
bg.save(bg_out, 'PNG')
print(f"Saved {frame_out} and {bg_out}")

# 2. Process BOSSBARS.gif: extract bar1_top and hollow out the health bar cavity
boss_gif = Image.open('public/assets/ui/BOSSBARS.gif')
boss_gif.seek(13) # Last frame with complete bar
f13 = boss_gif.convert('RGBA')

# Crop bar1_top: y=0..30, x=0..384
boss_bar = f13.crop((0, 0, 384, 30))
bb_w, bb_h = boss_bar.size
bb_pix = boss_bar.load()

# Hollow out health bar fill cavity: x: 18..366, y: 12..19
for y in range(12, 20):
    for x in range(18, 367):
        bb_pix[x, y] = (0, 0, 0, 0)

boss_frame_out = 'public/assets/ui/bossbar_frame.png'
boss_bar.save(boss_frame_out, 'PNG')
print(f"Saved {boss_frame_out} (size {bb_w}x{bb_h})")
