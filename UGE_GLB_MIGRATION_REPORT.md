# UGE APPAGE CITY — GLB 3D City Migration Report

**Date:** 16 December 2026  
**Active Project Directory:** `C:\Users\sanvi\Downloads\UGEAPPAGE CITY\game`

---

## 1. Original vs. Updated Architecture

- **Original Architecture:** `city-sim/main.js` procedurally generated all city blocks, facade canvas textures, emissive window maps, trees, roads, 54 instanced cars, street lamps, and an animated observation wheel on startup, alongside a first-person WASD walking mode and mobile joystick.
- **Updated Architecture:** The procedural city generator and walking mode have been removed. `city-sim/main.js` now loads the prebuilt, Meshopt-compressed Sri Lankan city (`public/models/UGE_Landmarks.optimized.glb`) once via `GLTFLoader` + bundled `MeshoptDecoder`, while keeping the 40 board tiles, walnut tabletop, banknotes, stacked chips, surrounding library room, dynamic per-tile estates, player tokens, follow camera, and independent dice rendering pass completely intact.

## 2. Files Added & Modified

| File | Role |
| --- | --- |
| `assets/source/UGE_Landmarks.glb` & `UGE_Landmarks.blend` | Source Blender & GLB assets stored outside `public/` |
| `assets/backups/*` | Recoverable backups of `main.js`, `scene.html`, `build.cjs`, `smoke.cjs` |
| `scripts/optimize-city.mjs` | Reproducible glTF Transform + Meshopt optimization pipeline |
| `public/models/UGE_Landmarks.optimized.glb` | Optimized static Sri Lankan city model (`0.83 MB`) |
| `public/decoders/meshopt/meshopt_decoder.module.js` | Self-hosted Meshopt decoder (no external CDN dependency) |
| `city-sim/environment/landmarks.js` | Exact coordinates & focus distances for 10 Sri Lankan landmarks |
| `city-sim/environment/cityMaterials.js` | Lightweight vertex-color `MeshLambertMaterial` day/night switcher |
| `city-sim/environment/cityLoader.js` | Single-load `GLTFLoader` + `MeshoptDecoder` + static matrix freezing + retry |
| `city-sim/environment/cameraController.js` | Smooth `OrbitControls` setup and board/table bounds clamping |
| `city-sim/environment/renderController.js` | Render-on-demand dirty scheduler & tab visibility suspension |
| `city-sim/main.js`, `city-sim/scene.html`, `public/city.html` | Integrated GLB board scene with walking mode removed & rebuilt bundle |
| `city-sim/smoke.cjs`, `city-sim/glb.test.mjs`, `package.json` | Updated smoke harness, GLB regression tests, `optimize:city` script |

## 3. Removed Walking Functionality

Removed `#walk`, `#visit`, `#pad` mobile joystick, `walk` / `yaw` / `pitch` / `keys` state, WASD/Shift keyboard listeners, building collision arrays (`solids`), `clear()`, `mode()`, `enter()`, and walking-specific CSS/DOM elements. Clicking a landmark tag or mesh now smoothly focuses the `OrbitControls` camera on the landmark.

## 4. Model Optimization & Asset Metrics

Pipeline (`npm run optimize:city`): `dedup()` -> `prune()` -> `weld({ tolerance: 0.0001 })` -> `reorder()` -> `quantize(14/8/8)` -> `meshopt({ level: 'medium' })`.

| Metric | Original `UGE_Landmarks.glb` | Optimized `UGE_Landmarks.optimized.glb` | Delta |
| --- | ---: | ---: | ---: |
| File Size | 7.08 MB (7,427,136 B) | 0.83 MB (875,520 B) | **-88.2%** |
| Meshes / Primitives | 19 / 19 | 19 / 19 | Preserved |
| Triangles | 68,618 | 68,618 | 0% loss |
| Vertices | 205,854 (non-indexed) | 128,981 (indexed) | **-37.3%** |
| Materials / Textures | 1 / 0 | 1 / 0 | Preserved |
| Compression | None | `EXT_meshopt_compression` | Self-hosted |

## 5. Performance & Benchmark Notes

- **Idle / Stationary Board:** `RenderScheduler` skips `r.render(...)` completely when the camera has settled and no dice/pawn animation or state change is active (`0` idle redraws), and suspends when `document.hidden` is true.
- **Static City Draw Calls:** 19 meshes sharing 1 vertex-color `MeshLambertMaterial` (`< 30` draw calls target met).
- **Real Browser FPS / GPU Frame Time:** `NOT MEASURED` in an interactive headless/desktop GPU profiler during this session; verified asset serving (`HTTP 200`, `875,520` bytes) and `smoke.cjs` geometry/bounds/follow-path execution.

## 6. Automated Test Results

- `npm.cmd run board`: Passed (rebuilt `public/city.html`).
- `npm.cmd run check:board` (`smoke.cjs`): Passed (40 plots, 10 landmarks, camera clamp, follow camera across all 40 tiles, dice pip orientation, estates, billboard, walnut table, 16 paper props, night/day room lighting & wall cutaways).
- `tsx --test city-sim/glb.test.mjs server/lobby.test.ts server/engine.test.js`: **17 / 17 passed** (4 new GLB/camera/scheduler tests + 13 lobby & engine tests).
- `npm.cmd run typecheck`: Passed (`tsc --noEmit`).
- `npm.cmd run test:socket`: Passed (`PASS: synchronized room, rejected wrong turn, roll, movement, resolution, end, reconnect`).

## 7. Updating & Rollback

- **Replace GLB from future Blender export:** Place updated `UGE_Landmarks.glb` in `game/assets/source/`, run `npm.cmd run optimize:city`, then `npm.cmd run board` and `npm.cmd run check:board`.
- **Rollback:** Copy `game/assets/backups/{main.js,scene.html,build.cjs,smoke.cjs}` back into `game/city-sim/` and run `npm.cmd run board`.
