# CANOPY · Architecture, Rendering & Verification

Technical reference for [`katsugtgz/canopy-after-the-rain`](https://github.com/katsugtgz/canopy-after-the-rain) (Feel `0.4.0`). All models, materials, lighting shafts, procedural worlds, and spatial audio beds are synthesized in code with zero external asset downloads or runtime API calls.

## 1. Runtime & Module Layout

- **Entry & HUD (`src/main.tsx`, `src/style.css`, `src/field.css`)**: React 19 overlay managing the entry lockup, accessible modal focus trapping, dock controls (`Guide`, `Time`, `Weather`, `Mute`, `Settings`, `Pause`), dual action prompts (hover hand readout vs center reticle prompt), touch virtual stick, and lazy-loaded World Lab (`src/CreateWorldPanel.tsx`).
- **Simulation Loop (`src/runtime.ts`, `src/controller.ts`, `src/performance.ts`)**: Fixed-substep first-person movement and collision controller, smooth stair traversal between the upper timber deck and dry undercroft/garden, seat-weight fabric depression (`src/flagship/seat-load.ts`), optical lens zoom up to `5.2×` (`125 mm` equivalent, `src/lens.ts`), and `Keybed` multi-source note tracking.
- **Tactile Cabin & Object Instruments (`src/actions.ts`, `src/kitchen-egg.ts`, `src/kitchen-coffee.ts`, `src/flagship/object-instruments.ts`)**:
  - **Cooktop & Egg**: Distinguishes active burner power from residual hob warmth. Tracks raw setting, spatula flip for over-easy second side, sunny-side plating, and scorch countdown (scorched food must be discarded at the plate before retrying).
  - **Pour-Over Coffee**: Gooseneck kettle water level and boil dial, paper filter and grounds preparation, bloom stage (`BLOOM_END`) followed by final pour, scale readout, and carryable mug (`F` to sip while standing; `Shift + F` while seated at the powered music desk so `F` stays bound to note `F4`).
  - **Music Studio Desk (`src/flagship/music.ts`, `src/flagship/studio.ts`)**: 13 batched playable keys (`A S D F G H J K` HUD pads + keyboard), 4-bar original phrase looper, live studio monitor glass feedback, and room-mix vs headphones routing.
- **Wayfinding (`src/guide.ts`)**: Five non-teleporting field trails (`breakfast`, `coffee`, `music`, `hammock`, `garden`) computing player-local yaw/tilt bearings, metric distance, and aisle waypoints that route cleanly around the kitchen island and stairs.

## 2. Cerah Daylight & Weather Rendering (`src/atmosphere.ts`, `src/weather/*`)

- **Local 24-Hour Cycle**: Stylized local clock (`Before dawn 04:30`, `Subuh 05:05`, `Sunrise 06:15`, `After rain 09:30`, `High sun 12:30`, `Late afternoon 16:30`, `Senja 17:35`, `Last blue 18:20`, `Night 22:00`, plus an optional 24-minute continuous day cycle). Inspired by [Subuh Rumah 3D](https://github.com/katsugtgz/subuh-rumah-3d), pairing clear sky (`Cerah`) with selectable times without resetting player position, food, or music state.
- **Single-Pass Light Shafts**: Blue and amber dawn shafts are soft, additive, depth-tested ribbons crossing the open deck rather than a ray-traced volume or secondary postprocessing pass. Shafts attenuate with cloud cover and extinguish during storms.
- **Weather Simulation**: Eight procedural states (`clear`, `broken`, `overcast`, `fog`, `drizzle`, `downpour`, `storm`, `drying`) driving elevation-dependent ridge mist, wet surface roughness, eave drips, foliage sway (`Motion` setting aware), and optional lightning flash suppression (`Disable flashes`).

## 3. Local-First World Lab (`src/creation/*`, `src/generated-world.ts`)

- **Rule-Based Text Compiler (`describeScene`)**: Parses architectural family (`studio`, `courtyard`, `forest`, `lake`), time of day, weather, lamp count (`0–4`), desk/bench placement, pale walls, central tree, and stairs into a deterministic `SceneSpec` seeded by a 32-bit integer (`0` to `4294967295`).
- **On-Device Photo Structure Analysis (`analyzeImageFile`, `analyzePixels`, `photoRecipe`)**: Downsamples a local JPEG, PNG, or WebP (`<= 8 MiB`) in memory (`<= 128×128`) to measure horizon height, open-sky route center, greenery/water ratios, left/right mass balance, and a 4-swatch hex palette. No image leaves the device, and exported JSON manifests (`canopy-scene-<seed>.json`) store geometric parameters rather than pixel data.
- **Walkability Gate (`walkSurvey`)**: Verifies reachable floor cells (`>= 180`) before allowing entry so generated layouts never trap the player.

## 4. Spatial Web Audio (`src/audio.ts`, `src/kitchen-sound.ts`)

- Procedural brown/bandpass noise beds and oscillators routed through `ambient`, `weather`, `foot`, `fx`, and `music` buses into a master dynamics compressor.
- 3D `PannerNode` sources anchor rain on the roof and eaves, valley wind in surrounding trees (brought forward for 8 seconds via **Listen to the valley** at the deck rail), ceiling fan hum, frying sizzle at the pan, pour-over percolation at the carafe, and desk monitors vs headphones.

## 5. Development, Scene Budget & Isolated Playtest

Requires **Node.js 22.12+ or 24+** and **Bun** (`1.4+`) for the test runner.

```sh
npm ci
npm run dev        # Vite dev server on http://127.0.0.1:46273
npm test           # 55 Bun unit & integration tests across 22 suites
npm run typecheck  # tsc --noEmit
npm run lint       # tsc --noEmit --noUnusedLocals --noUnusedParameters
npm run build      # TypeScript check + production Vite bundle in dist/
```

### Scene Budget Check

Compare geometry construction and full-detail visibility across five fixed camera poses (structural counts, not hardware FPS):

```sh
bun scripts/scene-budget.ts
```

### Input-Driven Linux Browser Playtest

[`scripts/PLAYTEST.md`](../scripts/PLAYTEST.md) documents the isolated headless Linux Chromium + SwiftShader replay suite (`scripts/agent-browser-playtest.mjs` and `scripts/check-camera.mjs`). It drives a production build using real mouse, keyboard, and loopback CDP touch events (reading optional `?qa=1` telemetry without mutating world state) across `quick`, `desktop`, `mobile`, `stairs`, `kitchen`, `touch-coffee`, and HUD-only `discovery` scopes.

### GitHub Pages Deployment

[`.github/workflows/pages.yml`](../.github/workflows/pages.yml) runs `npm ci`, `npm test`, `npm run lint`, builds with `--base=/canopy-after-the-rain/`, verifies asset paths in `dist/index.html`, and deploys to GitHub Pages on pushes to `main`.
