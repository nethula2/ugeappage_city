# UGE APPAGE CITY — Advanced Performance Optimization Report

**Date:** 15 December 2026  
**Target Directory:** `C:\Users\sanvi\Downloads\UGEAPPAGE CITY\game`  
**Verification Environment:** Windows 11, Node.js, headless Chrome (SwiftShader WebGL 2 software rasterizer at `1280×800`, `DPR=1`) for deterministic draw-call/triangle/frame-time/memory profiling. Hardware GPU FPS is noted as **NOT MEASURED** in this headless environment (see `Antigravity_Performance_Handoff.md` for prior Brave hardware GPU stationary ~60 FPS baseline).

---

## 1. Original Performance Bottlenecks Identified

1. **Uninstanced Repeated 3D Objects (`game/city-sim/main.js`)**:
   - **54 parked vehicles**: Each car was a `THREE.Group` of 3 separate `THREE.Mesh` objects (`54 × 3 = 162` draw calls).
   - **Tide Wheel**: 16 cabins + 16 spokes were 32 separate `THREE.Mesh` objects (`32` draw calls).
2. **Per-Frame Allocations in `renderBoard()` & `roomLighting()` (`game/city-sim/main.js`)**:
   - `renderBoard()` spread `cam.matrixWorld.elements` and `cam.projectionMatrix.elements` into a new array and joined ~45 values into a string every animation frame.
   - `roomLighting()` traversed `roomWalls` every frame even when the camera and `night` state had not changed.
   - `drawDice()` ran even during wheel-only partial scissor passes when dice were not rolling.
3. **Iframe Snapshot Delivery Bug (`game/components/Board.tsx`)**:
   - `<iframe ... />` was missing `ref={frame}`, preventing `postMessage` match snapshots from reaching `/city.html`.
4. **300ms Full-Tree React Re-renders (`game/components/Match.tsx`)**:
   - `setInterval(() => time(Date.now()), 300)` re-rendered the entire `Match` tree ~3.3 times per second just to update the integer countdown.
5. **Server State Cloning & Unbounded Log (`game/server/engine.js`)**:
   - `step()` used `JSON.parse(JSON.stringify(state))` on every action/tick, and `g.log` grew without bound across long matches.

---

## 2. Optimizations Implemented & Files Modified

| File | Optimization | Technical Explanation |
|---|---|---|
| `game/city-sim/main.js` | **GPU Instancing (`THREE.InstancedMesh`) for 54 Cars** | Replaced 162 individual car meshes (`54 × 3`) with 3 `InstancedMesh` objects (`carBodies` with `setColorAt`, `carCabs`, `carChas`). Preserves exact positions, rotations, 4 body colors, shadows, and `Parked cars` layer visibility. |
| `game/city-sim/main.js` | **GPU Instancing (`THREE.InstancedMesh`) for Tide Wheel** | Replaced 16 cabin meshes and 16 spoke meshes (`32` draw calls) with 2 `InstancedMesh` objects (`cabinInst` with `setColorAt`, `spokeInst`). |
| `game/city-sim/main.js` | **Zero-Allocation `renderBoard()` & `roomLighting()` Cache** | Replaced per-frame `[...elements].join('|')` with a pre-allocated `Float32Array(32)` matrix comparison and scalar flag check; skipped `drawDice()` during wheel-only scissor passes; skipped `roomWalls` traversal when camera position and `night` are unchanged. |
| `game/components/Board.tsx` | **`ref={frame}` Fix & `React.memo(Board)`** | Attached `ref={frame}` so match snapshots reach `/city.html`, and memoized `Board` to prevent redundant renders on unrelated UI updates. |
| `game/components/Match.tsx` | **Isolated `<TurnTimer />`** | Moved the countdown interval into a dedicated `<TurnTimer />` component (updating only when integer `seconds` changes) to eliminate ~3.3 full-tree re-renders/sec. |
| `game/server/engine.js` | **`structuredClone(state)` & Log Cap (`120`)** | Replaced `JSON.parse(JSON.stringify(state))` with native V8 `structuredClone(state)` and capped `g.log` to the latest 120 entries. |
| `game/public/city.html` | **Rebuilt Bundle** | Rebuilt via `node city-sim/build.cjs`. |

**Preserved Constraints:** Zero buildings removed, zero geometry simplified, zero textures/materials/colors changed, zero resolution/DPR/AA/shadow reductions, and zero gameplay or camera-behavior changes.

---

## 3. Before-and-After Performance Measurements

*Measured via Chrome DevTools Protocol (CDP) in headless Chrome with SwiftShader software WebGL (`1280×800`, `DPR=1`). Software rasterizer FPS is CPU-bound and lower than hardware GPU FPS; relative draw-call, triangle, memory, and frame-time comparisons are directly apples-to-apples.*

| Metric | Before | After | Change |
|---|---:|---:|---:|
| **Scene Geometry Count (`smoke.cjs`)** | `446` | `257` | **−42.4% (−189 objects)** |
| **Initial Load Time (`loadMs`)** | `9,254 ms` | `2,400 ms` | **−74.1%** |
| **Draw Calls — Stationary** | `550` | `361` | **−34.4% (−189 draw calls)** |
| **Draw Calls — Orbit** | `550` | `361` | **−34.4% (−189 draw calls)** |
| **Draw Calls — Roll & Move (avg / max)** | `536.6 / 609` | `363.5 / 420` | **−32.3% avg / −31.0% max** |
| **Draw Calls — Walk Mode** | `286.5` | `217.0` | **−24.3%** |
| **Rendered Triangles (Stationary/Orbit)** | `161,882` | `161,882` | **0% change (100% geometry intact)** |
| **Orbit Frame Time / FPS (SwiftShader)** | `594.23 ms` (`1.68 FPS`) | `463.73 ms` (`2.16 FPS`) | **+28.6% faster** |
| **Roll & Move Frame Time / FPS (SwiftShader)** | `819.72 ms` (`1.22 FPS`) | `538.72 ms` (`1.86 FPS`) | **+52.5% faster** |
| **Walk Frame Time / FPS (SwiftShader)** | `824.75 ms` (`1.21 FPS`) | `523.14 ms` (`1.91 FPS`) | **+57.9% faster** |
| **JS Heap Used (Stationary)** | `49.23 MB` | `42.88 MB` | **−12.9%** |
| **Long Tasks (Stationary sample)** | `172` (`40,566 ms`) | `3` (`2,270 ms`) | **−94.4% long-task time** |
| **Hardware GPU FPS (Desktop Brave/Chrome)** | ~59–60 FPS stationary (handoff) | NOT MEASURED | Needs live GPU browser check |
| **GPU Timer Queries / Shader Program Count** | NOT MEASURED | NOT MEASURED | SwiftShader software GL |
| **Multiplayer 2-Client Network Latency** | NOT MEASURED | NOT MEASURED | Verified functionally via `socket-test.cjs` |

*Note on stationary SwiftShader sample: During the `after` stationary sample, a full redraw (`361` draw calls) was captured during initial texture decode (`loadMs` was `2,400 ms` vs `9,254 ms`), whereas `before` had already settled into `87.89 ms` (`11.38 FPS`) after a `9.25s` load.*

---

## 4. Automated Test & Visual Regression Results

- **TypeScript (`..\node_modules\.bin\tsc.cmd --noEmit`)**: Passed (0 errors).
- **Lobby & Engine Tests (`..\node_modules\.bin\tsx.cmd --test server/lobby.test.ts server/engine.test.js`)**: **12/12 passed** (including 30 simulated 2–4 player games).
- **3D Board Smoke Check (`node city-sim/smoke.cjs`)**: **Passed** (`40 plots, all cars static`, `FOLLOW PASS`, `dice, crossing start, preview and real hotel passed`, `billboard passed`, `Walnut, garden and 16 paper props passed`, `Room, lamps and wall cutaways passed`, `Stable lamps, wall fade, depth precision and 40 follow paths passed`, `257 57 6 54`).
- **Multiplayer Socket Test (`node server/socket-test.cjs`)**: **Passed** (`PASS: synchronized room, rejected wrong turn, roll, movement, resolution, end, reconnect`).
- **Visual Regression (Before vs. After Screenshots)**:
  - Day stationary (`before_stationary.png` vs `after_stationary.png`): Identical skyline, 54 parked cars, Tide Wheel, walnut tabletop, brass inlays, library bookshelves/chairs/lamps, board tiles, and 4 tokens.
  - Night + Dice (`before_night.png` vs `after_night.png`): Identical emissive building windows, point-light glow, window panes, and dice tray.

---

## 5. Remaining Bottlenecks & Further Recommendations

1. **40 Individual Board Tile Materials (`printTile`)**: Each of the 40 board tiles uses a separate `CanvasTexture` and `MeshBasicMaterial` (40 draw calls). Packing all 40 tiles into 1–2 texture atlases and merging the 40 tile planes into 1 mesh would remove another **39 draw calls**.
2. **16 Stationery Packs (`stationery`)**: Currently 48 individual meshes (shadow plane + stock box + top plane × 16). Merging shadow planes and stock boxes would save ~30 draw calls.
3. **Production Build (`next build` + `next start`)**: Running `demo.cjs` with `next start` instead of `next dev` eliminates dev-mode compilation and React Strict Mode overhead.
4. **Hardware GPU Verification**: Run a live browser session in Brave/Chrome with hardware WebGL to record active orbit, walk, and multiplayer FPS on GPU.

---

## 6. Rollback Instructions

A complete backup of the pre-optimization `game/` source directories (`city-sim`, `components`, `server`, `shared`, `app`, `lib`, `demo.cjs`, `package.json`) was saved to:
`C:\Users\sanvi\.gemini\antigravity\brain\baf163f8-a334-47ea-a6b9-403420c1f983\scratch\game_backup`

To revert, copy those folders back into `C:\Users\sanvi\Downloads\UGEAPPAGE CITY\game` and run `node city-sim/build.cjs`.
