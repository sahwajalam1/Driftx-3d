"""Reconstruct the exact original NovaraCity.glb for Blender."""
import hashlib,json,sys
from pathlib import Path
root=Path(__file__).resolve().parent; models=root/'models'
m=json.loads((models/'NovaraCity.parts.json').read_text())
b=b''.join((models/p['file']).read_bytes() for p in m['parts'])
assert len(b)==m['bytes'] and hashlib.sha256(b).hexdigest()==m['sha256']
out=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root.parent/'NovaraCity.glb'
if out.exists() and out.read_bytes()!=b:raise FileExistsError(out)
out.write_bytes(b);print(out)
