from PIL import Image

img = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
w, h = img.size
pixels = img.load()

# Let's crop each area to inspect
hp_crop = img.crop((850, 300, 3120, 700))
hp_crop.save("scripts/debug_hp.png")

exp_crop = img.crop((1000, 700, 2550, 1000))
exp_crop.save("scripts/debug_exp.png")

vigor_crop = img.crop((200, 900, 1000, 1300))
vigor_crop.save("scripts/debug_vigor.png")

print("Saved debug crops!")
