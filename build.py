from pathlib import Path
p=Path(__file__).resolve().parent
def read(name):return (p/name).read_text(encoding='utf-8')
game=read('game.template.html').replace('__CINEMA__',read('cinema.js')).replace('__CHALLENGE_JS__',read('challenge.js')).replace('__THREE_BUNDLE__',read('vendor.min.js')).replace('__LOD_JS__',read('lod.js')).replace('__PLAYER_JS__',read('player.js').replace('__TUNE__',read('handling.js'))).replace('__STYLE__',read('style.css')).replace('__COLLISION_JS__',read('collision.js')).replace('__DECKS__',read('decks.js')).replace('__WORLD_JS__',read('world.js'))
(p/'index.html').write_text(game,encoding='utf-8')
