# SGI 2026/2027 - PW2

- **Course:** SGI (Sistemas Gráficos Interativos)
- **Class:** T06
- **Workgroup:** G06

| Name               | Number    | E-Mail            |
| ------------------ | --------- | ----------------- |
| Guilherme Oliveira | 202304717 | up202304717@up.pt |
| Luís Martins       | 202304025 | up202304025@up.pt |
| Gonçalo Martins    | 202306967 | up202306967@up.pt |

---

## Project information

An interactive forest at night, made with three.js and surveyed by a small bio-monitoring drone.

- 1509 trees (oaks, pines and willows) grown with stochastic L-systems, plus shrubs, rocks, logs and glowing mushrooms.
- A stream that crosses the whole map, with a lake in the middle.
- 120 bats that leave their roosts and fly as flocks, and an owl that scares them.
- A drone to fly, with a front light, a beacon, a protective field and three visions: normal, night vision and thermal.
- A survey mission: find the 9 species with the camera of the drone.
- A lookout tower with a telescope that has its own camera.
- Scene: [index.html](index.html) (see [How to run](#how-to-run)).

---

## How to run

The project uses JavaScript modules, so it needs a web server (opening `index.html` directly does not work).
Everything is local, no internet connection is needed. The `lib` folder has to be next to `pw2`.

1. In the folder that has `lib` and `pw2`, run `python3 -m http.server 8000` (`python` on Windows), or open that folder with the Live Server extension of VS Code.
2. Open `http://localhost:8000/pw2/` (with Live Server, open `pw2/index.html` from it).

### Controls

| Key | Action |
| --- | ------ |
| W / S, A / D, I / J | Drone: forward / back, turn left / right, up / down |
| L | Lights of the drone |
| C | Next camera (Perspective, Drone TPS, Drone FPS, Telescope) |
| V / T | Drone FPS: next vision / thermal camera |
| H | Hitboxes |
| Mouse | Click selects an animal or an object, drag orbits or turns the telescope, wheel zooms |

The other options are in the panel, where the `Instructions` section also lists the keys.

---

## Screenshots

### General view

![General view of the forest](screenshots/forest-overview.jpg)

### Drone, third person

![Drone seen from behind with its front light on](screenshots/drone-third-person.jpg)

### Drone camera with night vision

![Night vision with the HUD and the owl](screenshots/drone-night-vision.jpg)

### Drone camera with thermal vision

![Thermal vision with the hot animals and the cold forest](screenshots/drone-thermal.jpg)

### Glowing mushrooms and spores

![Mushrooms around a log releasing spores](screenshots/mushrooms-and-spores.jpg)

### Lake and stream

![Lake with fireflies and the stream](screenshots/lake-and-stream.jpg)

### Watchtower

![Watchtower with the cabin lit](screenshots/watchtower.jpg)

### Telescope

![Forest seen through the telescope](screenshots/telescope.jpg)

---

## Phases

| Phase | Work | Git tag |
| ----- | ---- | ------- |
| 1 | Scene setup | `scene-setup` |
| 2 | Object representation | `object-representation` |
| 3 | Animation | `animation` |
| 4 | Flocking | `animation-flocking` |
| 5 | Interaction | `interaction` |
| 6 | Spatial indexing | `spatial-indexing` |
| 7 | Textures | `textures` |
| 8 | Lighting | `lighting` |
| 9 | Advanced shaders | `advanced-shaders` |
| 10 | Particle systems | `particle-systems` |

## Ownership Table

| Element/ Feature | Owner | Number |
| ---------------- | ----- | ------ |
| Base Objects: Terrain, Trees, Bats, Rocks, Logs and Airborne Particles | Gonçalo Martins | 202306967 |
| Bushes and Mushrooms | Guilherme Oliveira | 202304717 |
| Camera Perspectives, and Telescope on the Watchtower with its Own Camera | Luís Martins | 202304025 |
| Stochastic L-System Trees and Shrubs, with Regeneration (GUI) | Luís Martins | 202304025 |
| Bat Geometry (BufferGeometry), Skeleton and Skin Weights | Guilherme Oliveira | 202304717 |
| Terrain with Heightmap | Gonçalo Martins | 202306967 |
| Vegetation Wind Animation | Gonçalo Martins | 202306967 |
| Keyframe Animation: Global Clock, Bat Flight Paths and Controls (GUI) | Luís Martins | 202304025 |
| Flocking (Reynolds Rules) and Crepuscular Emergence | Luís Martins | 202304025 |
| Flocking Avoidance (bats flee from dangers) and Flocking Controls (GUI) | Guilherme Oliveira | 202304717 |
| Owl Predator: Keyframe Flight and Realistic Model with Feathers | Guilherme Oliveira | 202304717 |
| Scene Composition and Wireframe Toggle (GUI) | Guilherme Oliveira | 202304717 |
| Drone Model: Body, Blades, Landing Gear and Camera Gimbal | Gonçalo Martins | 202306967 |
| Drone Keyboard Control, Speed (GUI) and Third-Person Camera | Luís Martins | 202304025 |
| Drone First-Person Camera, Camera Switching (C key) and Test Patrol | Guilherme Oliveira | 202304717 |
| Drone Lights (L key) and HUD (speed and heading) | Guilherme Oliveira | 202304717 |
| BVH Structures: Entities, Terrain and Trees, with Visualization (GUI) | Guilherme Oliveira | 202304717 |
| BVH Queries: Flocking Neighbours, Mouse Picking and Brute Force Comparison (GUI) | Luís Martins | 202304025 |
| Levels of Detail, and Instanced Trees by Terrain Cell | Gonçalo Martins | 202306967 |
| Hitboxes and Drone Collisions with Trees, Rocks and Logs (H key) | Gonçalo Martins | 202306967 |
| Video Texture of the Water (GUI) | Guilherme Oliveira | 202304717 |
| Textures of Trees, Ground, Logs and Bushes | Gonçalo Martins | 202306967 |
| Terrain Displacement and Anisotropic Filtering (GUI) | Luís Martins | 202304025 |
| Perlin Noise Shader of the Mushrooms (GUI) | Guilherme Oliveira | 202304717 |
| Moonlight, Ambient Light, Time of Day (GUI) and Wind Shader Lighting | Luís Martins | 202304025 |
| Moon Shadows: Casting, Frustum around the Camera and Controls (GUI) | Guilherme Oliveira | 202304717 |
| Drone Front Light: Colour, Attenuation and Shadows (GUI) | Gonçalo Martins | 202306967 |
| Drone Anti-Collision Beacon with Flashing Frequency (GUI) | Gonçalo Martins, Luís Martins | 202306967, 202304025 |
| Depth of Field and Night Vision Shaders (GUI) | Luís Martins | 202304025 |
| Drone Protective Field and Lens Dirt Shaders (GUI) | Gonçalo Martins | 202306967 |
| Drone Camera HUD: Frame, Crosshair, Spritesheet Text and Thermal Mode (GUI) | Guilherme Oliveira | 202304717 |
| Falling Pollen Particles with Recycling (GUI) | Luís Martins | 202304025 |
| Mushroom Spore Particles | Gonçalo Martins | 202306967 |
| Fireflies in the Vertex Shader, Particle LOD (GUI) and Pollen Colour | Guilherme Oliveira | 202304717 |
| Radial Fog and Distance Fade of Small Objects (GUI) | Guilherme Oliveira | 202304717 |
| Thermal Camera of the Drone (T key, GUI) | Guilherme Oliveira | 202304717 |
| Watchtower (GUI) and Instructions Folder (GUI) | Guilherme Oliveira | 202304717 |
| New Bat Model, Six Roosts, and Bat Collisions with Trees and the Watchtower | Luís Martins | 202304025 |
| Stream with a Lake, Scattered Logs and Mushrooms, Willow Vines and Local Lights (GUI) | Luís Martins | 202304025 |
| Species Survey Mission and Vision Selector (V key, GUI) | Luís Martins | 202304025 |
| Panel Sections, Automatic Resolution and Alternate Shadow Updates (GUI) | Luís Martins | 202304025 |

---

## Responsibilities of each student

**Guilherme Oliveira**
- Bat geometry with skeleton and skin weights, the owl, and the danger avoidance of the flocks.
- First-person camera, HUD, camera switching and the first lights of the drone.
- BVH structures (entities, terrain and trees) and their visualization.
- Water video texture, Perlin noise shader of the mushrooms and moon shadows.
- Fireflies with particle LOD, distance fade, thermal camera, watchtower and instructions.

**Luís Martins**
- Cameras, L-system trees and shrubs, global clock, keyframe animation and flocking.
- Drone controls and third-person camera.
- BVH queries for the flocks, comparison with brute force, and mouse picking.
- Moonlight, time of day, wind shader lighting, depth of field, night vision and falling pollen.
- Species survey, vision selector, new bat model, willow vines, stream and lake across the map, telescope and its camera, collisions of the bats with trees and tower, panel sections and automatic resolution.

**Gonçalo Martins**
- First version of most objects (terrain, trees, bats, rocks, logs, particles) and the drone model.
- Terrain with a heightmap, levels of detail, and trees drawn as instances by terrain cell.
- Wind on the vegetation and textures of the trees, ground, logs and bushes.
- Hitboxes and collisions of the drone with trees, rocks and logs.
- Front light and beacon of the drone, protective field, lens dirt and mushroom spores.

---

## Design choices

- **One scene, several ways to look at it.** Each camera has its own chain of effects: depth of field in Perspective, vision and HUD in Drone FPS, eyepieces in Telescope.
- **Dark night with local lights.** The moon is weak, so the drone, the mushrooms and the lake are what lights the forest. The time of day can be changed in the panel.
- **Bats with flocking.** They follow the rules of Reynolds and also run away from the drone and the owl. The keyframe flights of phase 3 can still be chosen in `bat mode`.
- **Soft and solid collisions.** Trunks, branches and rocks stop the drone, foliage only slows it down.
- **Constants in one file.** The main values of the scene are in [MyConstants.js](MyConstants.js).

## Optimisations

- **Spatial index with BVH** ([three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh), an external library) for the flocks, the collisions and the picking. It can be compared with brute force in the panel.
- **Instancing** of the trees, grouped by terrain cell, so the cells outside the view are not drawn.
- **Levels of detail** for trees, rocks, logs and particles, with fog and a fade that hide the changes far away.
- **Shadows** only around the camera and only from objects whose shadow can be seen. The shadow maps of the moon and of the drone are updated in alternate frames.
- **Glow of the mushrooms** with 4 lights shared by the nearest clusters, instead of one light for each.
- **Automatic resolution**: it goes down on slower computers and up again when there is time left.

Times measured on an Apple M5, with the update of the index and of the flocks in each frame:

| Bats | Brute force | BVH |
| ---- | ----------- | --- |
| 120  | 1.4 ms      | 0.4 ms |
| 1000 | 14.6 ms     | 4.5 ms |

On the same computer a whole frame (1024 x 768, pixel ratio 1.5) takes between 12 and 16 ms, depending on the camera.

## Shaders

| Shader | What it does | File |
| ------ | ------------ | ---- |
| Mushrooms | 3D Perlin noise for the colour, the glowing spots and the shape of the cap, added to a Phong material | [MushroomNoise.js](objects/MushroomNoise.js) |
| Wind | Moves leaves and vines in the vertex shader, more at the tips | [WindMaterial.js](objects/WindMaterial.js) |
| Protective field | Bright edge, moving bands and dots around the drone | [DroneShield.js](objects/DroneShield.js) |
| Fireflies | Position and blinking calculated in the vertex shader | [FireflyParticles.js](objects/FireflyParticles.js) |
| Depth of field | Blur from the depth texture, using the Bokeh shader of three.js | [DepthOfFieldPass.js](postprocessing/DepthOfFieldPass.js) |
| Night vision | Green tint and gain | [NightVisionPass.js](postprocessing/NightVisionPass.js) |
| Thermal | Hot animals from a mask, over a cold forest | [ThermalPass.js](postprocessing/ThermalPass.js) |
| Lens dirt | Scratches, dirt and condensation on the lens | [LensDirtPass.js](postprocessing/LensDirtPass.js) |
| HUD | Frame and crosshair in a texture, text from a spritesheet | [HudPass.js](postprocessing/HudPass.js) |
| Telescope | Mask with the two eyepieces | [TelescopePass.js](postprocessing/TelescopePass.js) |

## Issues/Problems

Known limitations:

- The drone goes through the watchtower.
- The owl and the bats in `keyframes` mode follow fixed paths, without collisions.
- The project needs a web server, it does not open directly from the file.
