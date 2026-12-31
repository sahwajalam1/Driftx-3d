"""Serve only game assets. LAN access is opt-in via MOBILE.bat."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from functools import partial
from urllib.parse import urlsplit,unquote
from ipaddress import ip_address
import socket,sys,webbrowser
root=Path(__file__).resolve().parent
mobile='--mobile' in sys.argv
allowed=set('index.html sw.js version.json manifest.json credits.html icon-192.png icon-512.png icon-maskable.png MESHOPT-LICENSE.md SOCKET-LICENSE.txt THREE-LICENSE.txt'.split())
# Resolve known models per request so a file copied while running works on retry.
scenery={f'models/{name}.glb' for name in ('cherry_mountain','mount_fuji','snow_tree','frozen_lake','waterfall_mountain','autumn_tree','fence')}
for folder in ('draco','hdri','models','maps','textures'):
    for f in (root/folder).iterdir():
        if f.is_file() and not f.is_symlink() and f.suffix in {'.js','.wasm','.txt','.hdr','.glb','.json','.jpg','.png'}:
            allowed.add(f.relative_to(root).as_posix())
class GameHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        path=unquote(urlsplit(self.path).path)
        if path in ('/','/world-17.html'):self.path='/index.html'
        elif path[1:] in scenery:
            match=root/path[1:]
            if not match.is_file():
                alt=next((f for f in match.parent.iterdir() if f.name.lower()==match.name.lower() and f.is_file() and not f.is_symlink()),None)
                if alt:match=alt
            if not match.is_file() or match.is_symlink():
                self.send_error(404);return
            self.path='/models/'+match.name
        elif path[1:] not in allowed or not path.startswith('/'):
            self.send_error(404);return
        return super().send_head()
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()
class Server(ThreadingHTTPServer):
    def verify_request(self,request,addr):
        ip=ip_address(addr[0])
        return ip.is_loopback or (mobile and ip.is_private)
for port in range(8710,8740):
    try:
        server=Server(('0.0.0.0' if mobile else '127.0.0.1',port),partial(GameHandler,directory=str(root)))
        break
    except OSError: continue
else:raise OSError('No free port')
url=f'http://127.0.0.1:{port}/index.html'
print('Laptop:',url,flush=True)
if mobile:
    print('Phone on same trusted Wi-Fi: open the Wi-Fi address in Chrome. Keep this window open.')
    try:
        for ip in sorted(set(socket.gethostbyname_ex(socket.gethostname())[2])):
            if ip_address(ip).is_private and not ip_address(ip).is_loopback:
                print(f'PHONE: http://{ip}:{port}/index.html',flush=True)
    except OSError:pass
    print(f'If no address works use ipconfig to find Wi-Fi IPv4, then open http://<Wi-Fi IPv4>:{port}/')
else:webbrowser.open(url)
try:server.serve_forever()
except KeyboardInterrupt:pass
finally:server.server_close()
