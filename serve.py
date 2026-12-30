"""Serve only game assets. LAN access is opt-in via MOBILE.bat."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from functools import partial
from urllib.parse import urlsplit,unquote
from ipaddress import ip_address
import socket,sys,webbrowser
root=Path(__file__).resolve().parent
mobile='--mobile' in sys.argv
allowed=set('index.html sw.js manifest.json credits.html icon-192.png icon-512.png icon-maskable.png MESHOPT-LICENSE.md THREE-LICENSE.txt'.split())
for folder in ('draco','hdri','models','maps'):
    for f in (root/folder).iterdir():
        if f.is_file() and not f.is_symlink() and f.suffix in {'.js','.wasm','.txt','.hdr','.glb','.json'}:
            allowed.add(f.relative_to(root).as_posix())
class GameHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        path=unquote(urlsplit(self.path).path)
        if path in ('/','/hongcity-14.html'):self.path='/index.html'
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
url=f'http://127.0.0.1:{port}/hongcity-14.html'
print('Laptop:',url,flush=True)
if mobile:
    print('Phone on same trusted Wi-Fi: open the Wi-Fi address in Chrome. Keep this window open.')
    try:
        for ip in sorted(set(socket.gethostbyname_ex(socket.gethostname())[2])):
            if ip_address(ip).is_private and not ip_address(ip).is_loopback:
                print(f'PHONE: http://{ip}:{port}/hongcity-14.html',flush=True)
    except OSError:pass
    print(f'If no address works use ipconfig to find Wi-Fi IPv4, then open http://<Wi-Fi IPv4>:{port}/')
else:webbrowser.open(url)
try:server.serve_forever()
except KeyboardInterrupt:pass
finally:server.server_close()
