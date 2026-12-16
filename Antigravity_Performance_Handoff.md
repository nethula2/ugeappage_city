# UGE APPAGE CITY | Antigravity performance handoff

15 December 2026

Work from the **game** subfolder of UGEAPPAGE CITY. The project root has a separate board copy. Confirm the running app serves game/public/city.html before comparing performance.

**Keep every building, all scenery, resolution, antialiasing, shadows, camera behavior, dice timing and gameplay rules intact.** The stationary board reached about 60 FPS in Brave. Moving-camera and multiplayer performance still need measurement.

## Files changed

| Path from workspace root | Purpose |
| --- | --- |
| `game/city-sim/main.js` | Three.js renderer, estate updates, camera and pawn calculations |
| `game/city-sim/smoke.cjs` | Updated the mock renderer and occupied-tile assertions |
| `game/public/city.html` | Rebuilt standalone board with the changes bundled |

Edit the source and rebuild the HTML. Direct edits to the bundle will be overwritten. No server, network protocol or game rule changes were made.

## Implementation

1. **Property buildings.** Previously, changing one property could rebuild every estate. The refresh function now indexes land and players by ID and stores each estate by tile. It retains the existing group when building level, displayed color and sample status match. It disposes only the obsolete group's geometry when a tile changes or clears. Shared materials stay available. Mortgage tint, ownership markers and sample buildings remain supported. The sparse array's length is not a building count. Use `estates.filter(Boolean).length`.
2. **Movement and camera.** Each pawn lazily caches its 40 board positions. Interpolation, corner wrapping and jump timing remain unchanged. Follow-camera calculations and screen-label projection reuse vectors. Rebuild the path cache if board coordinates or pawn offsets ever become dynamic.
3. **Static scenery.** Merged static meshes calculate their local transform once and disable automatic local matrix updates. If a future change moves one of these meshes, update its matrix explicitly or restore automatic updates.
4. **Stationary rendering.** The renderer preserves its drawing buffer. When the camera and scene are stable, renderBoard projects a box enclosing the Tide Wheel and all cabins, pads the screen bounds by three pixels and uses WebGL scissoring to repaint that area. The scene remains intact. The renderer disables scissoring afterward. When motion is disabled or the city layer is hidden, unchanged frames can skip drawing.
5. **Full redraws.** Camera or projection changes, resize, context restoration, lighting, layer visibility, sample mode, texture updates, shadow refreshes, new match objects, rolls and movement trigger full rendering. If a new animation or in-place state change affects pixels outside the wheel, add it to the redraw checks. Otherwise stale pixels may remain.

## Measurements

Brave desktop, 958 × 964 CSS pixels, standalone board, stationary camera, sample buildings enabled. Each final run used browser animation-frame timestamps over about 8.5 seconds, excluding the first 1.5 seconds. The baseline already included per-tile updates and the movement and matrix changes.

| Final comparison | Full redraw | Partial redraw | Same-frame pixel check |
| --- | ---: | ---: | --- |
| Run 1 | 8.88 FPS | 59.16 FPS | Equal |
| Run 2 | 9.33 FPS | 60.02 FPS | Equal |

The earlier movement and matrix changes alone showed no consistent FPS gain. The two comparisons were 10.96 to 9.09 FPS and 9.14 to 9.07 FPS. The large gain appeared after restricting redraws.

The pixel check compared the partial canvas with an immediate full redraw of the same scene state once per final run. It covers those two sampled frames only. The benchmark used a temporary local harness. No FPS overlay ships with the game.

## Verification and rebuild

Run from the workspace root in PowerShell using the existing dependencies.

```powershell
Set-Location .\game
node city-sim/build.cjs
node city-sim/smoke.cjs
..\node_modules\.bin\tsx.cmd --test server/lobby.test.ts server/engine.test.js
```

The build and smoke scripts expect Three.js in game/node_modules or their configured fallback. Check those paths if moving the project.

- All 12 lobby and engine tests passed.
- Board smoke checks passed for all 40 follow paths, dice faces, crossing start, sample and owned buildings, parked cars, room lighting, wall cutaways and geometry.
- Separate checks verified reuse of unchanged estates, upgrades, mortgages, sample toggles and ownership removal in source and bundle.
- A Brave demo roll completed and the roll button became available again.

## Next work for Antigravity

1. Benchmark orbit, walking, dice rolls, pawn movement and camera return separately. Record frame times and slow frames alongside average FPS. The stationary figure does not establish active gameplay performance.
2. Test a real multiplayer session with two clients. Check purchases, upgrades, mortgages, ownership transfers and reconnects for stale visuals. Measure network latency separately from rendering.
3. Compare partial and full frames after resizing, night mode, layer toggles, texture loading and a stationary dice overlay. Check other GPUs and mobile browsers for drawing-buffer costs.
4. Profile full-frame GPU time and draw calls before changing rendering further. Preserve every building and the existing visual quality. Recheck the same camera views and run the tests after each change.
