# Replay the Canopy game as a player

The harness uses real agent-browser mouse/keyboard commands to play a production
build. It reads the optional `?qa=1` frame and position telemetry to compare
results, never changes the world or calls the game engine. The separate
`discovery` run leaves diagnostics disabled and follows the public HUD instead.

- `quick`: same starting pose, 960×600, DPR 1, Balanced, light rain, reduced
  motion, 12-second frame window. Run separately on baseline and candidate with
  no other browser rendering. Derived FPS is frames / frame-interval sum,
  not the smoothed FPS estimate in the original game.
- `desktop`: initial frame comparison, then 640×400 / Low for the longer
  software-rendered route. Enter, move, take the stairs both ways, cook and serve
  breakfast, brew coffee, carry it to the powered desk, check the F-note vs
  sip action, and recover through the real pause menu.
- `mobile`: iPhone 12 emulation, touch-vs-keyboard first-visit hints, actual
  left-steer/right-look canvas drags, and on candidate the hybrid input hint.
- `all`: desktop and mobile; one failure does not hide the other.
- `stairs` and `kitchen`: independent paths to report failures separately.
  `PLAYTEST_EGG_STYLE=over-easy` (candidate) or `PLAYTEST_EGG_STYLE=burnt`
  (baseline falsely serves scorched food; candidate discards and retries).
- `touch-coffee`: brew in the kitchen, then use a real phone-emulated tap to sip
  while standing. Baseline has no sip button away from the desk.
- `discovery`: no debug coordinates or frame data. Open the Field guide, choose
  breakfast, steer by the visible compass/distance, and click the actual
  refrigerator prompt. Baseline records the missing guide instead.

## Isolated Linux runner

Requires Node 22+, `agent-browser@0.45.0`, Linux Chromium and local loopback
preview(s). Keep caches, browser temp state, and output in the chosen workspace.
Validation used the Playwright `v1.57.0-noble` image with Chromium 143
(`/ms-playwright/chromium-1200/chrome-linux/chrome`) and SwiftShader. This is
not a representative GPU benchmark or a claim of physical iOS coverage.

Build the two revisions with their own lockfiles and the same Node version
(`npm ci && npm run build`). Serve their built directories within the same
runner on separate loopback ports; for a build with a Vite subpath, mount its
contents under that subpath. Invoke:

```sh
export PLAYTEST_CHROME=/ms-playwright/chromium-1200/chrome-linux/chrome
export PLAYTEST_AGENT_BROWSER="$PWD/tool/node_modules/.bin/agent-browser"
export PLAYTEST_OUT="$PWD/evidence"
node scripts/agent-browser-playtest.mjs http://127.0.0.1:48291/ baseline all
node scripts/agent-browser-playtest.mjs http://127.0.0.1:48292/ candidate all
node scripts/agent-browser-playtest.mjs http://127.0.0.1:48292/ candidate discovery
```

No personal browser, saved sign-in, persistent browser profile, or
`--auto-connect` is needed. The harness opens an owned fresh Linux session and
only closes that session. The agent-browser tap alias in Chromium sends a click,
so the harness uses that same owned browser's loopback CDP connection **only**
for trusted touch inputs to the exact current CANOPY page. It does not set
camera/player coordinates or expose a debug socket publicly.

The run writes timestamped `report.json` with actual dispatched inputs, pass
checks, any failure, and profiling settings. Screenshots support the report;
they are not gameplay assertions. A failed or hardware-limited replay must not
be reported as a pass.
