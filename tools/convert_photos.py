"""Converte le foto della rosa (anche HEIC) in JPG quadrati 360px centrati sul volto.
Uso: python -I tools/convert_photos.py <cartella_foto> <cartella_destinazione>"""
import sys, os, re, unicodedata
import numpy as np
import cv2
from PIL import Image, ImageOps
import pillow_heif
pillow_heif.register_heif_opener()

ROLES = {'laterale', 'opposto', 'centrale', 'libero', 'palleggiatore'}
CASCADES = [cv2.CascadeClassifier(os.path.join(cv2.data.haarcascades, n)) for n in
            ('haarcascade_frontalface_alt2.xml', 'haarcascade_frontalface_default.xml', 'haarcascade_profileface.xml')]
# Ritocchi manuali (centro x, centro y, lato) in frazioni dell'immagine, per foto dove il rilevamento sbaglia.
OVERRIDES = {
    'davide-de-palma': (0.50, 0.38, 0.95),
    'donato-del-basso': (0.70, 0.46, 0.92),
    'vito-girone': (0.62, 0.46, 0.75),
    'davide-portino': (0.50, 0.50, 1.00),
}


def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z]+', '-', s).strip('-')


def find_face(img):
    """Restituisce (cx, cy, size) del volto più grande in coordinate dell'immagine, o None."""
    w, h = img.size
    k = 900 / max(w, h)
    small = np.array(img.resize((int(w * k), int(h * k))).convert('L'))
    small = cv2.equalizeHist(small)
    faces = []
    for casc in CASCADES:
        for mn in (6, 4, 3):
            faces = [f for f in casc.detectMultiScale(small, scaleFactor=1.06, minNeighbors=mn, minSize=(40, 40))
                     if f[1] + f[3] / 2 < small.shape[0] * 0.75]   # i volti non stanno in fondo alla foto
            if len(faces):
                break
        if len(faces):
            break
    if not len(faces):
        return None
    x, y, fw, fh = max(faces, key=lambda f: f[2] * f[3])
    return ((x + fw / 2) / k, (y + fh / 2) / k, max(fw, fh) / k)


def crop_on_face(img, key):
    w, h = img.size
    if key in OVERRIDES:
        fx, fy, fside = OVERRIDES[key]
        side = fside * min(w, h); cx, cy = fx * w, fy * h
        left = min(max(cx - side / 2, 0), w - side); top = min(max(cy - side / 2, 0), h - side)
        return img.crop((int(left), int(top), int(left + side), int(top + side))), True
    face = find_face(img)
    if face:
        cx, cy, fs = face
        side = min(fs * 2.6, w, h)          # testa e un po' di spalle
        cy += fs * 0.12                      # volto leggermente sopra il centro
    else:
        side = min(w, h); cx = w / 2; cy = side / 2 + (h - side) * 0.12
    left = min(max(cx - side / 2, 0), w - side)
    top = min(max(cy - side / 2, 0), h - side)
    return img.crop((int(left), int(top), int(left + side), int(top + side))), bool(face)


src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
for root, _, files in os.walk(src):
    for f in files:
        name = os.path.splitext(f)[0]
        words = [p for p in re.split(r'[ _]+', name) if p and not p.isdigit() and p.lower().strip('_') not in ROLES]
        key = slug(' '.join(words))
        img = ImageOps.exif_transpose(Image.open(os.path.join(root, f))).convert('RGB')
        out, ok = crop_on_face(img, key)
        out.resize((360, 360), Image.LANCZOS).save(os.path.join(dst, key + '.jpg'), quality=84, optimize=True)
        print(('ok    ' if ok else 'NO FACE ') + key)
