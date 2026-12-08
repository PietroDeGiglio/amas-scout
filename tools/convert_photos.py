"""Converte le foto della rosa (anche HEIC) in JPG quadrati 360px: python -I convert_photos.py <src_dir> <dst_dir>"""
import sys, os, re, unicodedata
from PIL import Image, ImageOps
import pillow_heif
pillow_heif.register_heif_opener()

def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z]+', '-', s).strip('-')

src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
for root, _, files in os.walk(src):
    for f in files:
        name = os.path.splitext(f)[0]
        parts = [p for p in re.split(r'[ _]+', name) if p and not p.isdigit()]
        roles = {'laterale','opposto','centrale','libero','palleggiatore'}
        words = [p for p in parts if p.lower().strip('_') not in roles]
        key = slug(' '.join(words))
        img = ImageOps.exif_transpose(Image.open(os.path.join(root, f))).convert('RGB')
        w, h = img.size; s = min(w, h)
        top = max(0, int((h - s) * 0.12))  # inquadra il volto (leggermente in alto)
        img = img.crop(((w - s)//2, top, (w - s)//2 + s, top + s)).resize((360, 360), Image.LANCZOS)
        img.save(os.path.join(dst, key + '.jpg'), quality=82, optimize=True)
        print(key)
