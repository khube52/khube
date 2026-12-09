"""Reuse the actual Khûbe launcher art in the generated Android shell."""
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parent
res=root/'android/app/src/main/res'
icon=Image.open(root.parent/'dist/icon-512.png').convert('RGBA')
maskable=Image.open(root.parent/'dist/icon-maskable.png').convert('RGBA')
for folder in res.glob('mipmap-*'):
    for path in folder.glob('ic_launcher*.png'):
        with Image.open(path) as old:
            size=old.size
        art=maskable if 'foreground' in path.stem else icon
        art.resize(size,Image.Resampling.LANCZOS).save(path)
