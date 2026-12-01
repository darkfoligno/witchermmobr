from PIL import Image

img = Image.open('public/assets/tilesets/vizima_base.png')
# let's save 3 crops: top, middle, bottom
img.crop((0, 0, 512, 512)).save('vizima_crop_top.png')
img.crop((0, 512, 512, 1024)).save('vizima_crop_mid.png')
img.crop((0, 1024, 512, 1536)).save('vizima_crop_bot.png')
print("Saved 3 crops of vizima_base.png")
