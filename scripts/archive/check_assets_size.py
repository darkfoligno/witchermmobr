from PIL import Image

for name in ["hud_witcher_v2.png", "hud_witcher_v2_clean.png", "Interface HUD de Fantasia em Pixel Art.png", "hud_fantasy_frame.png"]:
    try:
        im = Image.open("public/assets/UI/" + name)
        print(f"{name}: size={im.size}, mode={im.mode}")
    except Exception as e:
        print(f"{name}: error {e}")
