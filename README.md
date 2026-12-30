# Drift X • BMW M4 Mobile | Powered by UMAR

Extract the entire ZIP. The optimized BMW model and sky panorama are included. Keep models/, hdri/, draco/ and maps/ beside index.html.

## Hongcity and free driving

Version 1.4 starts in Hongcity Free Roam. Press DRIVE CITY to start downtown. Reset returns to the city. Choose Alpine Junction to start near the tunnel. Timed and team races use the Alpine start. Steer off either side of the asphalt to free roam. The other map presets remain separate. In Hongcity the car tracks the closest road surface at its current height. Steer onto a connected ramp to reach raised roads. At a broken elevated edge, the car rebounds to its last supported position. Reset returns to the start if needed. The game does not simulate jumps or water buoyancy.

## Driving in 1.4

- Pause to set steering Sensitivity and Smoothing. Hold DRIFT or Space while turning. Short taps are buffered for 160 ms. BRAKE also works for drift entry and reverse.
- In FX, enable Rain for animated drops, wet asphalt, reflected sky and brake light, and a softer wet tyre sound. Sky reflections use the environment map. Nearby buildings are not mirrored in real time.
- Speed FX adds camera movement and edge streaks. Motion blur intensity follows the blur slider. The low tier processes only the outer 21% on each side. Audio is generated locally with Web Audio after interaction.

Traffic uses measured boxes oriented along each vehicle and contact steps of at most 1/120 second. The M4 receives a damped rebound, yaw and roll. The game models rollover around the longitudinal axis and rights the car after a short delay. Traffic follows its assigned paths. Walls are sampled from solid geometry at vehicle height. Decorative plants and signs can be driven through.

The included Hongcity.glb has 100 merged meshes, 207,509 triangles and 99 full-resolution textures (72 lossless WebP and 27 unchanged). The game skips the source backdrop, chevrons and barrier props. Mobile Auto mode adjusts pixel density between 1 and the smaller of 2 and native DPR as frame time changes. Fixed quality options keep their previous density. Actual frame rate depends on hardware.

## Mountain update

- Open DRIFTX-Offline.html in Chrome or Edge for a standalone game with embedded assets. Use a WebGL 2 capable browser. Run python offline.py to rebuild both HTML files after editing.
- For a phone browser, run MOBILE.bat with Python 3 on Windows on a trusted private Wi-Fi network. Keep the window open and type the PHONE link in Chrome on the same network. If Windows prompts, allow Python on private networks only. Stop sharing with Ctrl+C. Installation as a PWA needs HTTPS.
- Alpine Junction is the mountain start. Follow the main road to the first mountain tunnel. Turn toward cyan branches on the minimap for alternate roads. Gold sections show tunnels. Copper Divide starts with a right branch. The original circuits are still available.
- Tap Cam once for Driver with steering wheel, again for Far, then Medium. Pause lets you switch steering back to buttons. Back returns to the garage.
- Android 1.4 is a test build. Requires Android 8+, a recent Android System WebView and WebGL 2.

## Run

Double-click START.bat on Windows with Python 3 installed, or run `python serve.py`. Keep the terminal open while playing. The launcher opens a loopback URL in your browser. Use Chrome or Edge with hardware acceleration. Opening index.html directly via file:// can block asset loading. For a static host, serve this same folder over HTTP(S), preserving filenames and case.

Select Drive to start. Use How to play for the controls. Try Low on integrated graphics if Auto is slow. Low keeps the contact shadow and HDR lighting while disabling bloom and sun shadows. All quality modes use the supplied optimized mesh without simplifying it again. Frame rate depends on GPU and resolution.

## Install on a phone

Serve the extracted folder from a static HTTPS origin. Open index.html in Chrome on Android. Tap Install in the garage and confirm the browser prompt when offered. The browser menu may also offer Add to Home screen. On iOS use Safari, Share, Add to Home Screen. Browser support determines fullscreen and landscape behavior.

For offline play, allow the first garage load to finish and wait for the service worker to cache the files. START.bat serves the game only on that computer. Opening a downloaded HTML file directly cannot install the PWA. For a new release, change the version suffix in sw.js before deploying.

## Scoring and replay

- Maintain a drift for 1.5, 3 and 6 seconds to unlock ×2, ×3 and ×5 on new drift points. Straighten for 0.8 seconds to bank. Walls and traffic cancel unbanked points.
- Clear a traffic vehicle at 80 km/h or faster with at most one metre to spare for 100 points.
- Restart to race a cyan ghost of your best banked drift run. The first full forward lap replaces the drift replay. Faster laps replace slower ones on that circuit. Ghosts are visual only. Each track stores at most ten minutes of position and yaw samples locally at 10 Hz. Clearing site data removes the records.
- Web Audio synthesizes an RPM-dependent six-cylinder sound, shift crackles, throttle-release flutter and tyre noise from the slip angle. Enable Sound and press Drive to start audio.

## Source

- player.js handles the supplied widebody model, wheel groups, paint, glass, grounding and sky. The source model faces +Z. The game drives toward -Z. Other exports may require changes to orientation and mesh names.
- game.template.html contains gameplay, rendering and UI. challenge.js, cinema.js, handling.js, lod.js, world.js and style.css supply tuning, geometry optimization, maps and styling.
- Run `python build.py` after editing these files to regenerate index.html. It does not read the GLB or HDR.
- The local vendor bundle is ready to use. To rebuild it run `npm ci` then `npx esbuild vendor.js --bundle --minify --outfile=vendor.min.js` and run `python build.py` again.
- Prebuilt map data is included. Optional map regeneration with Blender 4.3 uses `blender -b --factory-startup -P make_maps.py` in a separate process.
- See credits.html and bundled licenses for attribution. Confirm asset permissions before publishing.

## Driving effects

- W accelerates, A/D steer, S brakes or reverses, Space applies the drift brake. Press Shift or N for NOS when available.
- Headlight beams turn on when driving. Brake, drift input and active slides brighten the rear lamps. Glow requires bloom and a post-processing quality tier.
- Tyre smoke follows both rear wheels during slides. Use the effects menu to toggle smoke and speed effects. Speed effects control the speed and NOS field of view.
- The model loader expects the original M4 material names and a +Z front. Wheel geometry is processed at runtime. The GLB file stays unchanged.

## Mobile

Steer, accelerate and boost simultaneously. Each touch is released independently. Page zoom and text selection are disabled on driving controls where supported.


The mobile GLB has 152,012 triangles. Body paint, lamp and tyre sidewall geometry retain the original triangle counts. The largest texture is 1024 × 1024. The 2.56 MB model uses KHR_draco_mesh_compression. The Three.js Draco loader and decoder are included locally.

## Obsidian cockpit

Choose Buttons or Wheel in Pause or How to play. Rotate the rim or drag across its centre. Release to straighten. Cam cycles Medium, Driver and Far. On the right, hold GAS to accelerate or BRAKE to slow down and reverse. Tap BRAKE while steering above 29 km/h to drift. BOOST activates NOS. If NOS runs out, release it and let it recharge before pressing again. The arc shows engine speed in thousands of RPM. D1 through D6 show the automatic gear, and R shows reverse.

Use landscape for racing. The game requests landscape lock where available and pauses driving in portrait on touch devices. Short vibrations mark shifts, drift entry and NOS activation on supported mobile browsers. Mobile uses the device pixel ratio between 1 and 2. The garage renders directly with canvas anti-aliasing. Racing post-processing uses 4× MSAA with a minimum internal scale of one pixel per CSS pixel. The actual frame rate depends on the device.

## Cinematic garage

The showroom camera completes an orbit in about 95 seconds at normal frame rates. Drag to choose a viewing angle. Automatic rotation pauses for 2.4 seconds after dragging. Start engine brings the lamps up over 0.6 seconds. Drive glides to the chase view over 1.2 seconds before the race clock starts. Reduced motion disables automatic orbit and shortens the reveal.

Acceleration, braking and lateral load animate the body independently of the wheels. A gear change or releasing the accelerator above 4,500 RPM triggers a brief exhaust flash. Bank a multiplied drift to send the champagne-gold bonus to the score.

The transition code is in cinema.js. Rebuild index.html with python build.py after making source changes.

## Android build

The Android wrapper serves the same game from embedded assets on Android 8.0 and later. It does not need a remote server. The app uses a WebGL 2 capable Android System WebView.

To build a test APK on Linux, install Java 21, Python 3, Android SDK platform 35, Android build tools 35 and Eclipse ECJ 3.38.0. From the repository root, adjust the paths below and run

```bash
export TOOLS="$ANDROID_HOME/build-tools/35.0.0"
export SDK="$ANDROID_HOME/platforms/android-35/android.jar"
export ECJ="$HOME/tools/ecj-3.38.0.jar"
bash android/build.sh
```

The script builds the web version, stages the offline assets, compiles the activity and signs android/out/DriftX.apk with a local test key. Keep the key private. A different signing key will require uninstalling a previous test build, which removes local game saves. Use your own release signing setup before distribution.

## Checks

Run these from the repository root with Node.js 20 or newer.

```bash
node tests/check-motion.cjs
node tests/camera-check.cjs
node tests/challenge-test.cjs
node tests/contact.cjs
node tests/decks.cjs
node tests/roads.cjs
```

## Attribution

See [credits](credits.html) for the BMW M4 model creator and CC BY 4.0 attribution. Third-party code and assets retain their respective licenses.
"# Driftx-3d" 
