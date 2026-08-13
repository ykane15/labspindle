from PIL import Image, ImageDraw, ImageFont
import os

icons_dir = os.getcwd()
os.makedirs(icons_dir, exist_ok=True)

W, H = 1024, 1024
img = Image.new('RGBA', (W, H), (15, 23, 42, 255))
draw = ImageDraw.Draw(img)

# Draw a rounded-rect badge
corner = 180
padding = 80
x1, y1 = padding, padding
x2, y2 = W - padding, H - padding
draw.rounded_rectangle([x1, y1, x2, y2], radius=corner, fill=(2, 132, 199, 255))

# Draw "LS" text
try:
    fnt = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 420)
except:
    try:
        fnt = ImageFont.truetype("/System/Library/Fonts/HelveticaNeue.ttc", 420)
    except:
        fnt = ImageFont.load_default()

draw.text((W/2, H/2), "LS", font=fnt, fill=(255, 255, 255, 255), anchor="mm")

# Save required sizes
img.resize((32, 32), Image.LANCZOS).save(os.path.join(icons_dir, "32x32.png"))
img.resize((128, 128), Image.LANCZOS).save(os.path.join(icons_dir, "128x128.png"))
img.resize((256, 256), Image.LANCZOS).save(os.path.join(icons_dir, "128x128@2x.png"))
img.save(os.path.join(icons_dir, "icon.png"))
img.save(os.path.join(icons_dir, "Square107x107Logo.png"))
img.save(os.path.join(icons_dir, "Square142x142Logo.png"))
img.save(os.path.join(icons_dir, "Square150x150Logo.png"))
img.save(os.path.join(icons_dir, "Square284x284Logo.png"))
img.save(os.path.join(icons_dir, "Square30x30Logo.png"))
img.save(os.path.join(icons_dir, "Square310x310Logo.png"))
img.save(os.path.join(icons_dir, "Square44x44Logo.png"))
img.save(os.path.join(icons_dir, "StoreLogo.png"))
img.save(os.path.join(icons_dir, "icon.ico"))

print("Icons generated in", icons_dir)
