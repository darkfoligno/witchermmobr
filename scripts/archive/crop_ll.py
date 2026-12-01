from PIL import Image

img = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
# Crop the lower left:
sub = img.crop((0, 600, 1200, 1344))
sub.save("scripts/debug_lower_left.png")
print("Saved scripts/debug_lower_left.png")
