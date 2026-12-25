"""spirits.py [sun star moon] [--stills]: pull web media for the characters from the vfx-forge releases (read-only) into media/<slug>/."""
import shutil, subprocess as sp, sys
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / 'media'
SRC = Path.home() / 'Documents/GitHub/Unity/vfx-forge/characters'
# hero: film, start, length, still. face: picture, centre x, centre y, size. wide: extra stills without captions.
CAST = {
    'sun': dict(hero=('wide-spill', 3.6, 10.4, 10.5), face=('shot3', 880, 480, 640), skills='blush peek spill total', wide=dict(pair=('wide-blush', 14.6))),
    'star': dict(hero=('wide-flip', 7.6, 9.8, 16.6), face=('cover-1950x1300', 975, 715, 600), skills='toss flip cast ascend', wide={}),
    'moon': dict(hero=('tale-1920x1080', 51.5, 9.3, 56.0), face=('cover-1950x1300', 860, 640, 660), skills='yawn quilt wane full', wide=dict(night=('tale-1920x1080', 9.6), sleep=('tale-1920x1080', 58.4))),
}

def grab(film, at):
    raw = sp.run(['ffmpeg', '-v', 'error', '-ss', str(at), '-i', film, '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-'], capture_output=True, check=True).stdout
    return Image.open(BytesIO(raw)).convert('RGB')

def make(name):
    c, base, to = CAST[name], SRC / name, OUT / f'{name}-spirit'
    to.mkdir(parents=True, exist_ok=True)
    work, page = base / 'store/work', base / f'site/out/{name}-spirit'
    film, at, length, still = c['hero']
    grab(work / f'{film}.mp4', still).save(to / 'hero.webp', quality=84)
    for key, (f, t) in c['wide'].items(): grab(work / f'{f}.mp4', t).save(to / f'{key}.webp', quality=84)
    for key in [*c['skills'].split(), 'moves']:
        Image.open(page / f'{key}.jpg').convert('RGB').resize((1280, 720), Image.LANCZOS).save(to / f'{key}.webp', quality=80)
        if '--stills' not in sys.argv: sp.run(['nice', '-n', '15', 'ffmpeg', '-v', 'error', '-y', '-i', page / f'{key}.mp4', '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '27', '-threads', '3', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-map_metadata', '-1', to / f'{key}.mp4'], check=True)
    pic, x, y, size = c['face']
    Image.open(base / f'store/out/{pic}.png').convert('RGB').crop((x - size // 2, y - size // 2, x + size // 2, y + size // 2)).resize((320, 320), Image.LANCZOS).save(to / 'face.webp', quality=86)
    shutil.copyfile(page / 'social.jpg', to / 'share.jpg')
    if '--stills' not in sys.argv:
        sp.run(['nice', '-n', '15', 'ffmpeg', '-v', 'error', '-y', '-ss', str(at), '-t', str(length), '-i', work / f'{film}.mp4', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27', '-threads', '2', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-map_metadata', '-1', to / 'hero.mp4'], check=True)
    return name, round(sum(f.stat().st_size for f in to.iterdir()) / 1e6, 1)

names = [a for a in sys.argv[1:] if a in CAST] or list(CAST)
with ThreadPoolExecutor(2) as pool:
    for done in pool.map(make, names): print(*done, 'MB')
