"""Create a static site in a fresh, separate directory."""
import shutil,subprocess,sys,tempfile
from pathlib import Path
root=Path(__file__).resolve().parent
subprocess.run([sys.executable,str(root/'build.py')],check=True)
out=Path(tempfile.mkdtemp(prefix='DRIFTX-pages-',dir=root.parent))
for name in 'index.html sw.js manifest.json version.json credits.html icon-192.png icon-512.png icon-maskable.png icon.svg THREE-LICENSE.txt MESHOPT-LICENSE.md SOCKET-LICENSE.txt'.split():
    shutil.copyfile(root/name,out/name)
for folder in ('draco','hdri','maps','models','textures'):
    for f in (root/folder).iterdir():
        if f.is_file() and not f.is_symlink() and f.suffix in {'.js','.wasm','.txt','.hdr','.glb','.json','.jpg','.png'}:
            (out/folder).mkdir(exist_ok=True)
            shutil.copyfile(f,out/folder/f.name)
(out/'.nojekyll').touch()
print('Publish contents of',out)
