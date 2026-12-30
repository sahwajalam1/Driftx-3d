#!/bin/bash
set -eu
cd "$(dirname "$0")"
python3 prepare.py
TOOLS=${TOOLS:-../dxtools/android-15}
SDK=${SDK:-../dxtools/android-35/android.jar}
ECJ=${ECJ:-../dxtools/ecj.jar}
mkdir -p out/classes
java -jar "$ECJ" -1.8 -proc:none -nowarn -classpath "$SDK" -d out/classes src/com/umar/driftx/GameActivity.java
"$TOOLS/d8" --min-api 26 --lib "$SDK" --output out out/classes/com/umar/driftx/*.class
"$TOOLS/aapt2" compile --dir res -o out/res.zip
"$TOOLS/aapt2" link -I "$SDK" --manifest AndroidManifest.xml -o out/base.apk -A assets -0 glb -0 hdr -0 wasm out/res.zip
python3 - <<'PY'
import zipfile
with zipfile.ZipFile('out/base.apk','a') as z:z.write('out/classes.dex','classes.dex')
PY
"$TOOLS/zipalign" -f 4 out/base.apk out/aligned.apk
umask 077
if [ ! -f out/test.jks ];then
keytool -genkeypair -keystore out/test.jks -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
fi
"$TOOLS/apksigner" sign --ks out/test.jks --ks-pass pass:android --out out/DriftX.apk out/aligned.apk
"$TOOLS/apksigner" verify --verbose out/DriftX.apk
"$TOOLS/aapt" dump badging out/DriftX.apk|head -17
