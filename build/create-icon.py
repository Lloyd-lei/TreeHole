"""Generate a TreeHole app icon using pure Python (PIL)."""
try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    import subprocess, sys
    subprocess.check_call([sys.executable, '-m', 'pip', 'install', 'Pillow', '-q'])
    from PIL import Image, ImageDraw, ImageFont

import math, os

SIZE = 1024
img = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
draw = ImageDraw.Draw(img)

# Background: rounded dark square
margin = 80
r = 180
bg_box = [margin, margin, SIZE - margin, SIZE - margin]
draw.rounded_rectangle(bg_box, radius=r, fill=(15, 15, 23, 255))

# Inner glow circle (tree hole)
cx, cy = SIZE // 2, SIZE // 2 + 20
for i in range(120, 0, -2):
    alpha = int(60 * (1 - i / 120))
    color = (232, 185, 60, alpha)
    draw.ellipse([cx - i * 2, cy - i * 2, cx + i * 2, cy + i * 2], fill=color)

# Tree hole (dark center)
hole_r = 120
draw.ellipse([cx - hole_r, cy - hole_r, cx + hole_r, cy + hole_r], fill=(15, 15, 23, 255))

# Smaller warm glow inside hole
for i in range(60, 0, -1):
    alpha = int(100 * (1 - i / 60))
    color = (232, 185, 60, alpha)
    draw.ellipse([cx - i, cy - i, cx + i, cy + i], fill=color)

# "树" character
try:
    font = ImageFont.truetype('/System/Library/Fonts/PingFang.ttc', 200)
except:
    try:
        font = ImageFont.truetype('/System/Library/Fonts/STHeiti Light.ttc', 200)
    except:
        font = ImageFont.load_default()

draw.text((cx, cy - 10), '树', fill=(232, 185, 60, 220), font=font, anchor='mm')

# Save as PNG first
png_path = os.path.join('build', 'icon.png')
img.save(png_path, 'PNG')
print(f'Created {png_path} ({SIZE}x{SIZE})')

# Also save smaller sizes for iconset
for s in [16, 32, 64, 128, 256, 512, 1024]:
    resized = img.resize((s, s), Image.LANCZOS)
    resized.save(os.path.join('build', f'icon_{s}.png'), 'PNG')

print('All icon sizes created.')
