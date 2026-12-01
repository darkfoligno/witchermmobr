from PIL import Image

im = Image.open('public/assets/UI/hud_witcher_v2.png').convert('RGB')
w, h = im.size

# Let's check the shape of the right end of the HP bar (x from 2800 to 3120)
print("Scanning right end of HP bar:")
for x in range(2800, 3120, 20):
    y_black = [y for y in range(370, 620) if im.getpixel((x, y))[0] < 20]
    if y_black:
        print(f"x={x}: y={min(y_black)} to {max(y_black)} (height={max(y_black)-min(y_black)})")
    else:
        print(f"x={x}: no black pixels (frame or bg)")
