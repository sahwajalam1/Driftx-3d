from pathlib import Path
p=Path(__file__).resolve().parent
def read(name):return (p/name).read_text(encoding='utf-8')
game=read('game.template.html')
for part in ('assets','showroom','wetDrive','driftControl','driftFX','mobile','worldMap','village','powertrain','traffic-models','drivers','strip','drag','cockpit','reels','online','socket.min'):
    game=game.replace('__'+part.upper()+'__',read(part+'.js'))
game=game.replace('__FILM__',read('film.js')).replace('__AUTUMN__',read('autumn.js')).replace('__VERGE__',read('verge.js')).replace('__CINEMA__',read('cinema.js')).replace('__CHALLENGE_JS__',read('challenge.js')).replace('__THREE_BUNDLE__',read('vendor.min.js')).replace('__LOD_JS__',read('lod.js')).replace('__PLAYER_JS__',read('player.js').replace('__TUNE__',read('handling.js'))).replace('__STYLE__',read('style.css')).replace('__COLLISION_JS__',read('collision.js')).replace('__DECKS__',read('decks.js')).replace('__TOKYO__',read('tokyo.js')).replace('__WORLD_JS__',read('world.js'))
import re,hashlib,json
h=hashlib.sha256(game.encode())
for directory in ('models','textures','maps','hdri','draco'):
    for f in sorted((p/directory).glob('*')):
        if f.is_file():
            h.update(f.name.encode())
            with f.open('rb') as asset:
                for chunk in iter(lambda:asset.read(262144),b''):
                    h.update(chunk)
version=h.hexdigest()[:16]
(p/'version.json').write_text(json.dumps({'id':version}),encoding='utf-8')
(p/'sw.js').write_text(re.sub("cacheName=prefix\\+'[^']+'","cacheName=prefix+'maha-"+version+"'",read('sw.js')),encoding='utf-8')
(p/'index.html').write_text(game.replace('__DXVERSION__',version),encoding='utf-8')
