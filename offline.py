"""Build a portable HTML file for browsers that allow local scripts and WebGL2."""
from pathlib import Path
import json,base64,subprocess,sys
root=Path(__file__).resolve().parent
subprocess.run([sys.executable,str(root/'build.py')],check=True)
assets={}
for folder in ('maps','hdri','models','draco','textures'):
    for f in (root/folder).iterdir():
        if f.suffix in ('.jpg','.png','.hdr','.glb','.json','.wasm','.js'):
            assets[f.relative_to(root).as_posix()]=base64.b64encode(f.read_bytes()).decode()
s=(root/'index.html').read_text(encoding='utf8')
inject="""<script>
window.DXEmbedded=true;
(()=>{
 const files=__FILES__,nativeFetch=window.fetch.bind(window);
 window.fetch=(input,opts)=>{
   const url=new URL(input.url||input,location.href);
   const key=url.pathname.split('/').slice(-2).join('/');
   if(!Object.hasOwnProperty.call(files,key))return nativeFetch(input,opts);
   const str=atob(files[key]),bytes=new Uint8Array(str.length);
   for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
   return Promise.resolve(new Response(bytes,{headers:{'Content-Length':String(bytes.length),'Content-Type':key.endsWith('.jpg')?'image/jpeg':key.endsWith('.png')?'image/png':'application/octet-stream'}}));
 };
})();
</script>""".replace('__FILES__',json.dumps(assets))
s=s.replace('<head>','<head>'+inject).replace(' const button=document.getElementById("installDX");',' return;')
s=s.replace('<link rel="manifest" href="./manifest.json"/>','').replace('<link rel="icon" href="./icon-192.png"/>','')
(root/'DRIFTX-Offline.html').write_text(s,encoding='utf8')
