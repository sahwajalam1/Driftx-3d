@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
title DRIFTX - GitHub Push
where git >nul 2>&1 || (echo Install Git for Windows first. & pause & exit /b 1)
py -3 -V >nul 2>&1
if errorlevel 1 goto python
py -3 -I -u -c "import pathlib,sys;exec(pathlib.Path(sys.argv[1]).read_text('ascii').split('# START'+' PYTHON',1)[1])" "%~f0"
goto done
:python
python -I -u -c "import pathlib,sys;exec(pathlib.Path(sys.argv[1]).read_text('ascii').split('# START'+' PYTHON',1)[1])" "%~f0"
:done
set "result=%errorlevel%"
if not "%result%"=="0" echo Push did not finish. Check the message above.
pause
exit /b %result%
# START PYTHON
from pathlib import Path
import tempfile, subprocess, shutil, sys, os, re, datetime

WEB='https://github.com/sahwajalam1/Driftx-3d'
URL=WEB+'.git'
ROOT=Path(sys.argv[1]).resolve().parent
FILES=set(""".gitattributes
.gitignore
MESHOPT-LICENSE.md
MOBILE.bat
ONLINE.bat
PUSH.bat
README.md
SOCKET-LICENSE.txt
START.bat
THREE-LICENSE.txt
UPDATE.bat
android/AndroidManifest.xml
android/build.sh
android/prepare.py
android/res/drawable-nodpi/icon.png
android/src/com/umar/driftx/GameActivity.java
assets.js
autumn.js
build.py
challenge.js
cinema.js
cockpit.js
collision.js
credits.html
decks.js
draco/LICENSE.txt
draco/draco_decoder.js
draco/draco_decoder.wasm
draco/draco_wasm_wrapper.js
drag.js
drivers.js
driftControl.js
driftFX.js
film.js
game.template.html
handling.js
hdri/sky.hdr
icon-192.png
icon-512.png
icon-maskable.png
icon.svg
index.html
lod.js
make_maps.py
manifest.json
maps/10.json
maps/11.json
maps/9.json
mobile.js
models/Hongcity.glb
models/autumn_tree.glb
models/bmw_m4.glb
models/cherry_mountain.glb
models/rock_terrain.glb
models/street.glb
models/village.glb
models/grass_chunks.glb
models/fence.glb
models/frozen_lake.glb
models/koenigsegg_jesko.glb
models/mount_fuji.glb
models/snow_tree.glb
models/tokyo.glb
models/toyota_supra.glb
models/waterfall_mountain.glb
multiplayer-server/package.json
multiplayer-server/server.js
offline.py
online.js
package-lock.json
package.json
pages.py
player.js
powertrain.js
reels.js
serve.py
server.js
socket.min.js
strip.js
style.css
sw.js
sync.py
tests/autumn.cjs
tests/camera-check.cjs
tests/challenge-test.cjs
tests/check-motion.cjs
tests/contact.cjs
tests/driftFX.cjs
tests/decks.cjs
tests/friends.cjs
tests/garage.cjs
tests/link.py
tests/mobile-city.cjs
tests/online.cjs
tests/performance.cjs
tests/roads.cjs
tests/highlands.cjs
tests/village.cjs
tests/startup.cjs
tests/wetDrive.cjs
textures/asphalt_color.jpg
textures/asphalt_normal.jpg
textures/asphalt_roughness.jpg
textures/autumn_leaf.png
textures/carbon_color.jpg
textures/carbon_normal.jpg
textures/carbon_roughness.jpg
tokyo.js
traffic-models.js
vendor.js
vendor.min.js
verge.js
showroom.js
wetDrive.js
version.json
world.js
village.js
worldMap.js""".split())
REQUIRED='index.html game.template.html worldMap.js server.js multiplayer-server/server.js multiplayer-server/package.json models/bmw_m4.glb'.split()
SECRET=re.compile(rb'-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|github_pat_[a-zA-Z0-9_]{30,}|gh[pousr]_[a-zA-Z0-9]{30,}|sk-proj-[A-Za-z0-9_-]{30,}')
for key in list(os.environ):
    if key in ('GIT_DIR','GIT_WORK_TREE','GIT_INDEX_FILE','GIT_COMMON_DIR','GIT_OBJECT_DIRECTORY'):
        del os.environ[key]

def check(ok,msg):
    if not ok: raise RuntimeError(msg)

def git(repo,*args,show=False):
    run=subprocess.run(['git','--literal-pathspecs',*args],cwd=repo,stdout=None if show else subprocess.PIPE)
    check(run.returncode==0,'Git '+args[0]+' failed. Read Git output above. No force push was used.')
    return (run.stdout or b'').decode('utf-8','replace').rstrip('\n')

def safe_file(root,name):
    f=root/name
    check(f.resolve()==f.absolute() and not f.is_symlink(),'Linked path skipped for safety: '+name)
    return f

def validate_remote(address):
    allowed={URL,WEB,'git@github.com:sahwajalam1/Driftx-3d.git','ssh://git@github.com/sahwajalam1/Driftx-3d.git'}
    check(address.rstrip('/').lower() in {x.lower() for x in allowed},'Unexpected origin. Expected '+WEB)

def publish(repo,names):
    check(Path(git(repo,'rev-parse','--show-toplevel')).resolve()==repo.resolve(),'Run from the project root.')
    check(git(repo,'branch','--show-current')=='main','Switch to main before running PUSH.bat.')
    for opts in [[],['--push']]:
        validate_remote(git(repo,'remote','get-url',*opts,'--all','origin'))
    for flag in ('MERGE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD','rebase-apply','rebase-merge'):
        check(not (repo/git(repo,'rev-parse','--git-path',flag)).exists(),'Finish the merge or rebase first.')
    check(not git(repo,'ls-files','-u'),'Resolve Git conflicts before pushing.')
    git(repo,'fetch','--no-tags','origin','refs/heads/main',show=True)
    base=git(repo,'rev-parse','FETCH_HEAD')
    check(git(repo,'merge-base','HEAD',base)==base,'GitHub main has newer changes. Sync the repository first.')
    # Do not publish unrelated commits or files already staged by another tool.
    def check_history():
        for rev in git(repo,'rev-list',base+'..HEAD').splitlines():
            changed=git(repo,'diff-tree','--no-commit-id','-r','-m','--no-renames','--name-only','-z',rev).strip('\0')
            check(not changed or set(changed.split('\0'))<=FILES,'An unpublished commit contains files outside the DRIFTX list. Review it first.')
    check_history()
    # Intent-to-add lets commit --only include new project paths without committing unrelated staged files.
    git(repo,'add','--intent-to-add','--',*names,show=True)
    delta=git(repo,'diff','--name-only','--no-renames','-z','HEAD','--',*names).strip('\0')
    if delta:
        changed=delta.split('\0')
        check(set(changed)<=set(names),'Unexpected change list.')
        print('Updated project files:',len(changed))
        for name in changed:print('  '+name)
        opts=[]
        for field,value in [('user.name','sahwajalam1'),('user.email','sahwajalam1@users.noreply.github.com')]:
            if subprocess.run(['git','config','--get',field],cwd=repo,stdout=subprocess.DEVNULL).returncode:
                opts+=['-c',field+'='+value]
        git(repo,*opts,'commit','--only','-m','Update DRIFTX '+datetime.datetime.now().strftime('%Y-%m-%d %H:%M'),'--',*changed,show=True)
    check_history()
    tip=git(repo,'rev-parse','HEAD')
    if tip!=base:
        print('Pushing main ...')
        git(repo,'push','--no-follow-tags','origin','HEAD:refs/heads/main',show=True)
    else:print('Already up to date.')
    check(git(repo,'ls-remote','origin','refs/heads/main').split()[0]==tip,'Could not verify the remote commit. Run again to check.')
    print('SUCCESS - GitHub main verified at '+tip[:10])
    print(WEB+'/tree/main')

def main():
    print('DRIFTX - '+WEB+' - main')
    print('Only known game files are included. Local deletions are not uploaded.')
    names=[]
    for name in sorted(FILES):
        f=safe_file(ROOT,name)
        if not f.is_file():continue
        check(f.stat().st_size<100*1024*1024,'File too large: '+name)
        if f.suffix.lower() in {'.js','.py','.json','.html','.bat','.md','.cjs','.sh','.css','.xml','.java','.txt'}:
            check(not SECRET.search(f.read_bytes()),'Possible credential in '+name+'. Remove it first.')
        names.append(name)
    missing=set(REQUIRED)-set(names)
    check(not missing,'Place PUSH.bat beside START.bat in the updated DRIFTX folder. Missing: '+', '.join(sorted(missing)))
    if (ROOT/'.git').exists():
        return publish(ROOT,names)
    check(not any((d/'.git').exists() for d in ROOT.parents),'This folder is inside a different Git working tree. Use the repository root.')
    print('Extracted folder detected. Preparing a temporary copy of GitHub main.')
    with tempfile.TemporaryDirectory(prefix='driftx-push-') as td:
        repo=Path(td)/'main'
        git(ROOT,'clone','--depth','1','--single-branch','--branch','main',URL,str(repo),show=True)
        for name in names:
            target=safe_file(repo,name)
            target.parent.mkdir(exist_ok=True,parents=True)
            shutil.copyfile(ROOT/name,target)
        publish(repo,names)
try:main()
except Exception as e:
    print('STOP:',e)
    sys.exit(1)
