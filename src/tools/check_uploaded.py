from PIL import Image

im = Image.open('C:/Users/Guilherme/.gemini/antigravity/brain/dd22a0a4-02c6-4e41-9237-da85cdbaf861/.user_uploaded/media_1795127360763_d770b3be.jpg')
print("Image size:", im.size)
# Let's save 4 crops: top-left, top-right, center, bottom-center
im.crop((0, 0, 256, 256)).save('crop_tl.png')
im.crop((im.size[0]-256, 0, im.size[0], 256)).save('crop_tr.png')
im.crop((im.size[0]//2 - 128, im.size[1]//2 - 128, im.size[0]//2 + 128, im.size[1]//2 + 128)).save('crop_center.png')
print("Saved crops successfully.")
