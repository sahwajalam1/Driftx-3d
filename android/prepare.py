"""Stage the web game and apply the offline WebView integration."""
from pathlib import Path
import shutil
import subprocess
import sys

folder = Path(__file__).resolve().parent
root = folder.parent
subprocess.run([sys.executable, str(root / 'build.py')], check=True)
out = folder / 'assets'
out.mkdir(exist_ok=True)
for path in ('hdri','maps','models','draco','textures'):
    shutil.copytree(root/path, out/path, dirs_exist_ok=True)
for path in ('credits.html','icon-192.png','MESHOPT-LICENSE.md','SOCKET-LICENSE.txt','THREE-LICENSE.txt'):
    shutil.copyfile(root/path,out/path)
s = (root/'index.html').read_text(encoding='utf-8')
s=s.replace(' const button=document.getElementById("installDX");',' if(window.DXPhoto)return;\n const button=document.getElementById("installDX");')
s=s.replace('        if (!b) return;\n        const a = document.createElement("a");','''        if (!b) return;
        if(window.DXPhoto){
          const reader=new FileReader();
          reader.onload=()=>DXPhoto.save(reader.result.split(',')[1]);
          reader.readAsDataURL(b);return;
        }
        const a = document.createElement("a");''')
s=s.replace('target="_blank"','target="_self"').replace('await document.documentElement.requestFullscreen?.({ navigationUI: "hide" });','if(window.DXPhoto)return;await document.documentElement.requestFullscreen?.({ navigationUI: "hide" });')
assert 'DXPhoto.save' in s and 'if(window.DXPhoto)return;' in s
(out/'index.html').write_text(s,encoding='utf-8')
