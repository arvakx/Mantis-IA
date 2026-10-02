from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"


def cover(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    ratio = max(size[0] / image.width, size[1] / image.height)
    resized = image.resize((round(image.width * ratio), round(image.height * ratio)), Image.Resampling.LANCZOS)
    left = (resized.width - size[0]) // 2
    top = (resized.height - size[1]) // 2
    return resized.crop((left, top, left + size[0], top + size[1]))


logo = Image.open(PUBLIC / "mantis-precision-arm.png").convert("RGBA")
logo.resize((96, 96), Image.Resampling.LANCZOS).save(PUBLIC / "mantis-logo-96.png", optimize=True)

hero = Image.open(PUBLIC / "mantis-industrial-hero.png").convert("RGB")
if hero.width > 1920:
    hero.thumbnail((1920, 1080), Image.Resampling.LANCZOS)
hero.save(PUBLIC / "mantis-industrial-hero.webp", "WEBP", quality=76, method=6)

og = cover(hero, (1200, 630)).convert("RGBA")
overlay = Image.new("RGBA", og.size, (4, 17, 43, 176))
og = Image.alpha_composite(og, overlay)
draw = ImageDraw.Draw(og)
mark = logo.resize((132, 132), Image.Resampling.LANCZOS)
og.alpha_composite(mark, (74, 92))
try:
    title_font = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 78)
    subtitle_font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 34)
except OSError:
    title_font = ImageFont.load_default()
    subtitle_font = ImageFont.load_default()
draw.text((226, 102), "Mantis", fill=(143, 244, 111), font=title_font)
draw.text((78, 278), "Gestión visual de mantenimiento", fill="white", font=title_font)
draw.text((82, 384), "Inventario, trazabilidad y mantenimiento preventivo", fill=(217, 229, 247), font=subtitle_font)
draw.rounded_rectangle((78, 478, 570, 544), radius=24, fill=(91, 72, 255, 230))
draw.text((112, 492), "Prototipo científico USTA", fill="white", font=subtitle_font)
og.convert("RGB").save(PUBLIC / "mantis-og-1200x630.jpg", "JPEG", quality=84, optimize=True, progressive=True)

for name in ("mantis-logo-96.png", "mantis-industrial-hero.webp", "mantis-og-1200x630.jpg"):
    path = PUBLIC / name
    with Image.open(path) as image:
        print(f"{name}: {image.size[0]}x{image.size[1]}, {path.stat().st_size} bytes")
