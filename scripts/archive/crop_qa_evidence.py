from PIL import Image

ev_dir = "C:/Users/Guilherme/.gemini/antigravity/brain/dd22a0a4-02c6-4e41-9237-da85cdbaf861/browser_evidence/hud_svg_refactor/"

# 1. Close-up HUD 100%
im_100 = Image.open(ev_dir + "step_16_shot_1_shot_hud_100_percent.png")
# HUD is at top-left: x=0..450, y=0..200
crop_hud_100 = im_100.crop((5, 5, 430, 200))
crop_hud_100.save(ev_dir + "closeup_hud_100_percent.png")

# 2. Close-up HUD 50%
im_50 = Image.open(ev_dir + "step_8_shot_1_shot_hud_50_percent_verified.png")
crop_hud_50 = im_50.crop((5, 5, 430, 200))
crop_hud_50.save(ev_dir + "closeup_hud_50_percent.png")

# 3. Close-up Skill Wheel
# Skill wheel is bottom-right in desktop: x=1000..1280, y=550..800
crop_wheel = im_100.crop((980, 530, 1275, 795))
crop_wheel.save(ev_dir + "closeup_wheel_badges.png")

print("Created close-up crops successfully!")
