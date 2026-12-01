import math
from PIL import Image

im = Image.open('public/assets/UI/hud_witcher_v2.png')
px = im.load()
cx, cy = 580.5, 570.8

# Collect channel sample points along angles from 53.0 to 147.5
samples = []
widths = []
for deg_tenth in range(530, 1480, 5): # every 0.5 degrees
    deg = deg_tenth / 10.0
    rad = math.radians(deg)
    cos_a = math.cos(rad)
    sin_a = math.sin(rad)
    
    # scan along radial ray to find the transparent span (alpha == 0)
    ray_pts = []
    for r in range(530, 650):
        x = int(round(cx + r * cos_a))
        y = int(round(cy + r * sin_a))
        if 0 <= x < im.width and 0 <= y < im.height:
            if px[x, y][3] == 0:
                ray_pts.append(r)
                
    if len(ray_pts) >= 10: # valid slice of the channel
        r_min = min(ray_pts)
        r_max = max(ray_pts)
        r_mid = (r_min + r_max) / 2.0
        width = r_max - r_min + 1
        x_mid = cx + r_mid * cos_a
        y_mid = cy + r_mid * sin_a
        samples.append((deg, r_min, r_max, r_mid, width, x_mid, y_mid))
        widths.append(width)

print(f'Total angular slices measured: {len(samples)}')
first = samples[-1] # highest angle (top-left)
last = samples[0]   # lowest angle (bottom-right)

print(f'Top-Left tip: deg={first[0]:.1f}, mid_r={first[3]:.1f}, width={first[4]} -> (x={first[5]:.2f}, y={first[6]:.2f})')
print(f'Bottom-Right tip: deg={last[0]:.1f}, mid_r={last[3]:.1f}, width={last[4]} -> (x={last[5]:.2f}, y={last[6]:.2f})')
print(f'Average channel width: {sum(widths)/len(widths):.1f}px')
print(f'Max channel width: {max(widths)}px')
stroke_w = max(widths) + 6
print(f'Recommended stroke-width: {stroke_w}px (folga +6px)')

avg_mid_r = sum(s[3] for s in samples) / len(samples)
print(f'Average midline radius R: {avg_mid_r:.2f}px')

# Start and end points on the circular arc of radius avg_mid_r
deg_start = first[0]
deg_end = last[0]
x_start = cx + avg_mid_r * math.cos(math.radians(deg_start))
y_start = cy + avg_mid_r * math.sin(math.radians(deg_start))

x_end = cx + avg_mid_r * math.cos(math.radians(deg_end))
y_end = cy + avg_mid_r * math.sin(math.radians(deg_end))

print(f'Start (Top-Left): ({x_start:.1f}, {y_start:.1f})')
print(f'End (Bottom-Right): ({x_end:.1f}, {y_end:.1f})')

svg_path = f'M {x_start:.0f} {y_start:.0f} A {avg_mid_r:.0f} {avg_mid_r:.0f} 0 0 0 {x_end:.0f} {y_end:.0f}'
print(f'SVG Path: {svg_path}')
