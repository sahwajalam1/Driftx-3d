"""Run from the project root. Use a fresh pairing secret and a loopback-only test server."""
import json,os,runpy,tempfile,threading,hashlib,hmac,secrets,urllib.request,urllib.error
with tempfile.TemporaryDirectory() as d:
    os.environ['LOCALAPPDATA']=d
    mod=runpy.run_path('sync.py')
    mod['publish']()
    with mod['ThreadingHTTPServer'](('127.0.0.1',0),mod['Link']) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        def get(name):
            return urllib.request.urlopen('http://127.0.0.1:%d/'%server.server_port+name,timeout=8)
        nonce=secrets.token_hex(16)
        with get('manifest?'+nonce) as r:
            raw=r.read()
            signature=r.headers['X-DX-Tag']
        def signed(b):return hmac.new(mod['KEY'].read_bytes().strip(),nonce.encode()+b,hashlib.sha256).hexdigest()
        assert signed(raw)==signature and signed(raw+b'!')!=signature
        files=json.loads(raw)['files']
        for name,digest in files.items():
            with get('asset/'+name) as r:assert hashlib.sha256(r.read()).hexdigest()==digest
        try:get('asset/../sync.py')
        except urllib.error.HTTPError as e:assert e.code==404
        else:raise AssertionError('unexpected asset')
        server.shutdown()
        print('PASS manifest authentication, tamper check, file hashes and path filter')
