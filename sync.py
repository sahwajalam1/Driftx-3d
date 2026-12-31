"""Build locally, publish a signed game manifest on the private LAN. No APK installation."""
import hashlib,hmac,os,secrets,sys,subprocess,json,socket,time,re,ipaddress,tempfile
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parent
ASSETS=ROOT/'android'/'assets'
PORT=8758
PRIVATE=Path(os.environ.get('LOCALAPPDATA') or Path.home())/'DRIFTX-Link'
PRIVATE.mkdir(mode=0o700,exist_ok=True)
KEY=PRIVATE/'pairing-v1.txt'
if not KEY.exists():
    with KEY.open('x') as f:f.write(secrets.token_hex(12))
    KEY.chmod(0o600)
secret=KEY.read_bytes().strip()
manifest=PRIVATE/'release.json'
def digest(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda:f.read(262144),b''):h.update(b)
    return h.hexdigest()
def publish():
    subprocess.run([sys.executable,str(ROOT/'android'/'prepare.py')],check=True)
    files={}
    for p in sorted(ASSETS.rglob('*')):
        n=p.relative_to(ASSETS).as_posix()
        if p.is_file() and not p.is_symlink() and re.fullmatch(r'(?:index.html|credits.html|icon-192.png|(?:maps|models|textures|hdri|draco)/[A-Za-z0-9_.-]+\.(?:glb|png|jpg|hdr|js|wasm|json))',n):
            if n!='index.html' and not (ROOT/n).exists():continue
            files[n]=digest(p)
    assert 'index.html' in files and 'models/bmw_m4.glb' in files
    raw=json.dumps(files,sort_keys=True,separators=(',',':')).encode()
    body=json.dumps({'version':hashlib.sha256(raw).hexdigest(),'files':files},separators=(',',':')).encode()
    temp=manifest.with_suffix('.tmp');temp.write_bytes(body);os.replace(temp,manifest)
    print('Published',len(files),'files. Build',hashlib.sha256(raw).hexdigest()[:10])
class Link(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        req=urlsplit(self.path)
        if not ipaddress.ip_address(self.client_address[0]).is_private:return self.send_error(403)
        if req.path=='/manifest' and re.fullmatch('[a-f0-9]{32}',req.query):
            b=manifest.read_bytes()
            tag=hmac.new(secret,req.query.encode()+b,hashlib.sha256).hexdigest()
            self.send_response(200);self.send_header('X-DX-Tag',tag)
        elif req.path.startswith('/asset/'):
            key=req.path[7:]
            if key not in json.loads(manifest.read_bytes())['files']:return self.send_error(404)
            b=(ASSETS/key).read_bytes();self.send_response(200)
        else:return self.send_error(404)
        self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(b)))
        self.end_headers();self.wfile.write(b)
if __name__=='__main__':
    publish()
    if '--build-only' in sys.argv:sys.exit()
    addresses=sorted(set(socket.gethostbyname_ex(socket.gethostname())[2]))
    for ip in addresses:
        if ip.startswith(('192.168.','10.')) or ip.startswith('172.') and 16<=int(ip.split('.')[1])<=31:
            print('Laptop IP:',ip)
    print('First pairing only - keep this code private:',secret.decode())
    print('Open the Android app > Laptop Sync, same trusted Wi-Fi. Keep this window open.')
    print('No IP above? Find Wi-Fi IPv4 with ipconfig. Allow TCP 8758 on private networks only.')
    try:server=ThreadingHTTPServer(('0.0.0.0',PORT),Link)
    except OSError:
        print('Port 8758 is already in use. If it is this project, its running server sees the new release.')
        print('Otherwise close the other process and retry.');sys.exit(1)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
