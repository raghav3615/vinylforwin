import os
from PIL import Image

src_img_path = r"C:\Users\dadhi\.gemini\antigravity\brain\7f4d6b9c-225e-4cc9-aee9-c553e984de2e\vinyl_app_logo_1785604709149.jpg"
img = Image.open(src_img_path)

print("Original size:", img.size)

# The squircle starts around x=115, y=115 to x=909, y=909 out of 1024x1024
# Let's crop cleanly to the squircle area with a tiny padding
# Let's measure non-background bounds or use specific crop coordinates
# Center squircle crop: (112, 112, 912, 912) -> 800x800 square
cropped = img.crop((112, 112, 912, 912))
print("Cropped size:", cropped.size)

assets_dir = r"c:\Users\dadhi\vinylforwin\src\assets"
os.makedirs(assets_dir, exist_ok=True)

png_path = os.path.join(assets_dir, "icon.png")
ico_path = os.path.join(assets_dir, "icon.ico")
tray_png_path = os.path.join(assets_dir, "tray-icon.png")

# Save high-res PNG (512x512)
png_img = cropped.resize((512, 512), Image.Resampling.LANCZOS)
png_img.save(png_path, format="PNG")

# Save ICO with standard Windows icon sizes
icon_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
png_img.save(ico_path, format="ICO", sizes=icon_sizes)

# Save smaller tray PNG (32x32) and (64x64)
tray_img = cropped.resize((64, 64), Image.Resampling.LANCZOS)
tray_img.save(tray_png_path, format="PNG")

print("Icons successfully created in:", assets_dir)
