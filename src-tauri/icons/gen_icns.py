from PIL import Image
import os
import subprocess

icons_dir = os.getcwd()
img = Image.open(os.path.join(icons_dir, "icon.png"))
tmp = os.path.join(icons_dir, "ICON.iconset")
os.makedirs(tmp, exist_ok=True)

# Resize to 1024x1024 base
img = img.resize((1024, 1024), Image.LANCZOS)

# Generate all required sizes
sizes = [
    (16, "icon_16x16.png"),
    (32, "icon_16x16@2x.png"),
    (32, "icon_32x32.png"),
    (64, "icon_32x32@2x.png"),
    (128, "icon_128x128.png"),
    (256, "icon_128x128@2x.png"),
    (256, "icon_256x256.png"),
    (512, "icon_256x256@2x.png"),
    (512, "icon_512x512.png"),
    (1024, "icon_512x512@2x.png"),
]

for size, name in sizes:
    img.resize((size, size), Image.LANCZOS).save(os.path.join(tmp, name))

# Use iconutil to compile
subprocess.run(["iconutil", "-c", "icns", tmp], check=True)

# Clean up
import shutil
shutil.rmtree(tmp)

print("icon.icns created!")
