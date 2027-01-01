# NovaraCity | Optional Cannon-es physics lab

The integrated offline NovaraCity is available from the main garage and map selector. This experimental browser-only page remains available at `/eldoriya.html`.

Launch the existing Drift X server with `npm start` after installing its dependencies. Visit `/eldoriya.html` directly. Use a desktop browser with WebGL 2 and access to jsDelivr. The original driving mode stays available through Garage.

## Controls

W accelerates, S brakes and reverses, A/D steer, Space pulls the handbrake. C cycles cameras, R resets, L switches headlights. Double-click road geometry to move the spawn. Keyboard or pointer interaction starts synthesized audio.

## Models and materials

A self-contained city_map.glb and car.glb at the project root or in models take priority. The City and Car buttons load local GLBs in the browser without uploading. The existing NovaraCity is loaded when no local override is present; Hongcity, Jesko and Fuji are fallback assets. See [credits](credits.html) for authors and licenses. The city and car are rescaled, lit and adapted for physics and wheel animation. The sky uses [Venice Sunset](https://polyhaven.com/a/venice_sunset) from Poly Haven, with the repository HDR as backup. The road uses the project's photographic asphalt textures with a separate procedural wetness mask.

Use metres and Y-up after glTF export. Local cars face -Z and are normalized to 4.82 m. Wheel parts should include wheel, tyre, tire or rotor in the name. Lamp positions and suspension points are coupe-specific. Name independent meshes Road, Highway, Asphalt, Glass, Window or Lake. Lighting and striping inference targets straight road slabs. Check spawn and scale after importing. The fixed minimap extent is about 2.9 km around spawn.

Physics uses raycast suspension and a simplified slip model. The collision surface covers drivable triangles. Wall impacts and vehicle damage are not simulated. If no environment loads, a clearly labelled test viaduct appears. Graphics performance depends on mesh complexity and GPU. The new mode needs network access for libraries.

Run `node tests/eldoriya.cjs` from the project root to check routes, entry points, syntax and asset priority. Run `npm run build` after editing the garage template.
