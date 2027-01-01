# DRIFTX — Tokyo, Hongcity and NovaraCity

Extract the complete folder before starting. All game models, textures, HDR lighting, local decoders and the compiled index.html are included.
 
The first launch selects the white Jesko and Autumn lighting. Drag across the car to orbit. Tokyo and Hongcity driving use a separate low-resolution reflection of the selected vehicle, nearby autumn trees and sky. The full showroom mirror stays in the garage. Distant city buildings and other vehicles are omitted from the driving reflection. On mobile, choose Smooth and keep adaptive quality enabled. The reflection refreshes less often than the main camera. Snow zones retain their winter treatment. Use Cars, Paint and Light to change the look. No previous patch is required.

## Village drive

Choose Tokyo or Hongcity, then press Village in the garage. This starts Free Roam on the approach, facing the hill. To drive there yourself, head to the drag strip, enter the drift park and take the exit in the middle of the east fence. The 320 m street ends at a turning area. Use Drone → Scenery → Village to view the hillside. The scanned buildings are scenery.

The supplied street, grass chunks, rock terrain and village GLBs have been optimized for this build. Keep these fitted files in models/. The street uses the scanned icy surface with surface-dependent grip. village.js controls placement and streaming. Run python build.py after editing sources.

## First drive

- Windows with Python 3.10+ installed — double-click START.bat. Keep its console open. Use MOBILE.bat for a phone browser on the same trusted Wi-Fi and open the printed PHONE address. Opening index.html directly from File Explorer can block local GLBs.
- For an existing Android app that supports Laptop Sync, see the instructions below. This source release does not include an APK.
- Choose Hongcity → MAHA LOOP to start on the highway. Follow the minimap through Cherry Pass, Frozen Lake and Fuji Forest. Return by the gap next to the marked parking bays. DRIVE CITY starts downtown. Use Tokyo to switch cities. The four continuous zones belong to Maha. Other maps get the five scenery models as landmarks.
- Select ¼ mile for the drag strip and Start Drag Race for AI. To race a friend use the same city, server and room and stage in opposite lanes. Street Race uses a circuit, switching city entries to Alpine Junction.
- Use WASD or arrows, Space for drift, Shift for boost. On touch use the steering selector, gas, brake, explicit handbrake and boost. H hides the HUD. Replay and camera controls are in the driving UI.
- Tap the current quality in the garage to choose Smooth (mobile default, 0.72), HD (0.84), or Ultra HD (0.90). On desktop the caps are 1, 1.25 and 1.5 respectively. These are preset names, not fixed video resolutions. Mobile adaptive performance lowers resolution after two slow seconds and restores it after nine stable seconds. It can be disabled in the quality panel. FPS depends on device, thermal state and GLB complexity.

## Cockpit and camera shortcuts

- C cycles the camera. V lowers or raises the side glass. The cockpit uses per-car eye coordinates. The character is removed.
- J toggles Drone. Use Scenery to fly to the imported landmarks. Each number counts placed model copies. An ellipsis means loading. Missing means the GLB could not load. Scenery moves the camera only.
- Choose My car or a friend for orbit. Target lock fixes the drone position and pans to follow that target. Hold fixes the entire frame. H hides the HUD. The lens spans 35–65 degrees.
- To apply source edits, run python build.py. PUSH.bat publishes to GitHub only when you run it.

## Drone, friends and AI

- In Free Roam tap Drone or press J. Choose Free fly, My car, a friend in your room, or visible AI traffic from the target menu. Tracking orbits the subject. Free fly returns to manual flight. Hold holds a fixed angle and hands driving controls back to the player. Tap the Drone camera name to return to Chase.
- On mobile drag on the left to fly, on the right to look, or at the extreme right edge for altitude. On desktop use WASD, mouse drag, Q/E for height and Shift for speed. H or the eye hides the overlays. Tap the faint eye at bottom right to restore them. Use the phone or desktop screen recorder to save video. Replay is the last 15 seconds of your own driving, not a recording of other drivers.
- For same-network multiplayer run ONLINE.bat with Node.js and npm on the PC. Use the displayed Wi-Fi IPv4 URL with port 3000 in each phone browser. Choose the same city and enter Free Roam. Tap Online, create a room, then have friends enter its four digits and tap Join Room. A blank server field uses the game host on this setup. Use a trusted private network. Do not expose the laptop ports on the public internet.
- For different networks or the APK enter your hosted HTTPS Socket.IO service in Online. See Hosting below. AI continues offline. Mobile uses three traffic cars, desktop uses eight. Mixed rooms share the first three and any additional desktop slots can run locally. At ¼ mile choose Start Drag Race for a separate AI rival.

## Laptop Sync for Android

1. Connect both devices to the same trusted private Wi-Fi. Run UPDATE.bat in this directory. It builds the local source, stages Android assets and starts a server on TCP 8758. Allow Python only on private networks. Keep the window open during transfer.
2. In the 1.8.2 garage press Laptop Sync. Enter the Wi-Fi IPv4 address and private 24-character pairing code shown on the laptop. Press Sync. If multiple IPs appear, use Wi-Fi IPv4 from ipconfig.
3. For future changes copy new modules, templates or assets into this project and double-click UPDATE.bat again. Keep only one project's sync server open. The paired app checks in the foreground garage roughly every 16 seconds. Leave dialogs closed. Finish any active race first. Once applied the build works without the PC. If the laptop address changes, enter the new IP and leave the code blank.
4. Laptop Sync → Use bundled restores the included game and forgets pairing. The key stays under %LOCALAPPDATA%/DRIFTX-Link. Keep it private. Only pair a trusted project. HTTP on this LAN is unencrypted and nearby clients can read served game files. The app verifies the manifest using the pairing secret and checks file hashes before switching. Do not expose this port publicly.

This publishes existing local edits and assets. It does not invent patches, pull from GitHub, replace a running backend or install Android native changes. The 1.7.2 APK lacks this receiver. The previous 1.8 or 1.8.1 APK already supports this update via Laptop Sync. Native changes need a new signed APK. Edit game.template.html or the JS/CSS modules, since build.py regenerates index.html.

## Models

The five supplied originals are integrated on every map. The waterfall and frozen footprints scans have reduced triangle counts. Their original embedded textures are preserved. The Cherry model is a road ribbon, shown as a hillside landmark with synthesized terrain. The tree pack contributes a tall pine and the Fuji terrain has extra vertical relief. These landmarks are scenery, not separate playable courses.

- models/cherry_mountain.glb
- models/waterfall_mountain.glb
- models/frozen_lake.glb
- models/mount_fuji.glb
- models/snow_tree.glb

Use self-contained, Y-up static models. Keep each below 110,000,000 bytes for Android sync. Smaller files help mobile loading. Asset dimensions and pivots can affect placement. worldMap.js controls placement, road, climate and streaming. Existing models, textures and HDRI use case-sensitive relative paths. Keep draco/ with the game. Before sharing publicly confirm redistribution rights and attribution for your assets. See credits.html and license files.

## Hosting

- Run python pages.py to create a fresh static-only directory beside this folder. Publish its contents at the root of a GitHub Pages publishing branch. Repeat after edits. The browser garage checks version.json for newly deployed builds. Pages does not run the multiplayer server.
- ONLINE.bat runs the full local game and Socket.io with Node 20+ and npm. Alternatively run npm ci then npm start from the project root. Use http://localhost:3000 on the laptop.
- Render Web Service for multiplayer only — root directory multiplayer-server, build command npm install, start command npm start, health path /healthz. Run one instance. In the game choose Online and enter the deployed HTTPS base URL. Create a private room, enter a friend's four digits, or join public. Use matching game versions. Optional FRONTEND_ORIGINS is a comma-separated list of allowed origins including https://appassets.androidplatform.net for Android. The game works offline without online friends. Rooms are in memory and race telemetry is client supplied.
- Android source is under android/. For a separate developer build use bash android/build.sh with TOOLS pointing at Android build-tools, SDK at API 35 android.jar and ECJ at ecj.jar. Java, Python 3 and keytool are required. No private keys are distributed. A newly generated test key cannot update a differently signed installation.

## Checks

Run python build.py, npm ci, then node tests/contact.cjs, node tests/decks.cjs, node tests/roads.cjs and node tests/online.cjs. Other JS checks are under tests/. Run python tests/link.py to check delivery over loopback with a temporary pairing key. These tests do not measure real phone frame rates.

## Manual driving update
Steering assist and tilt default OFF, with one-time migration of older saves. Race lane assist is opt-in and free roam is manual. Use Space / handbrake for drift; ordinary braking no longer requests a drift. At rest, gas + explicit handbrake allows the retained burnout feature. Speed-limited bicycle steering, combined surface friction and 120 Hz maximum physics substeps are shared across PC and Android. Actual decoded wheel geometry controls contact, steering and rotation, while existing rotor heat and showroom/camera features remain. Run the new tests in tests/driving-physics.cjs, tests/driving-input.cjs and tests/wheel-contact.cjs. A real device/GPU playtest remains necessary.

## NovaraCity
The supplied updated NovaraCity world replaces the compact V5 map; Tokyo and Hongcity remain the other two active choices. Existing car assets and game systems are retained. NovaraCity uses the uploaded meshopt-compressed model (local decoder bundled, no CDN), 31 collision-sampled road surfaces, 5 spawn points, original 74 UMAR shop signs and 48 highway lights, plus the original extra directional signs. The playable footprint is about 520 × 520 m, with an elevated highway at 100 m; distant surroundings are scenic, not extra drivable roads.

The uploaded Hero Mountain, Fuji, alpine range and waterfall are placed in distinct skyline positions outside the driving bounds. Pine forest uses the user's realistic PBR pine: 380 original pines replaced and 266 new individually varied, grounded trees with trunk colliders. Three geometric LODs (47,444 / 8,216 / 1,798 triangles) share the original four texture images, with spatially culled distant tiles. 139 cherry/maple trees use the supplied textured cherry and detailed autumn tree assets. More than 7,500 photographic plant positions fill roadside and shoreline patches; desktop/mobile use different density and distance budgets. Embedded tree roots, bridge footings, pavement foundations and a continuous irregular 2.4 km radius scenic terrain skirt remove unsupported-looking gaps.

More than 4,400 swept steel/concrete modern crash-barrier segments follow the actual road edges, with oriented collision and merge openings; 64 signal heads at 16 intersections use staged red/amber/green signals and basic NPC stopping. The user's rustic fence/chest kit is assembled only at the lakeside forest lookout. Photo soil, stone and snow, natural albedos, wet asphalt, realistic sky and altitude/slope breakup, fog and soft shadows enhance materials. Ultra HD selects 4096 sun shadows and up to 2048 planar water reflection/refraction; four lakes share one pair of render targets, with spectral fine-ripple normals. Mobile uses cheaper HDR reflective water. These are real-time approximations, not path tracing. Press O or Orbit for free camera; WASD/arrows and existing mobile controls remain supported. The optional standalone Cannon-es experiment remains at eldoriya.html, not a fourth map.

Large model files are stored as lossless binary segments for reliable platform sync. Run python restore_novara.py to restore the single original NovaraCity GLB for Blender. Hero Mountain geometry and image bytes were compressed losslessly using meshoptimizer, preserving source texture resolution. Individual part files are not standalone GLBs. The pine runtime asset is a real geometric simplification of the uploaded model, preserving all four original PBR maps; the source pine is retained separately as supplied. The fence/chest source bytes are unchanged. Tests: tests/novara-world-detail.cjs, tests/novara-pines.cjs, tests/novara-cover.cjs, tests/novara-landmarks.cjs and tests/eldoriya-city.cjs. Actual hardware visual and FPS verification is still required.
