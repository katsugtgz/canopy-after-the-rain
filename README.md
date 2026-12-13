# CANOPY · After the Rain — Feel 0.4.0

This is a local build. The public demo may run an older revision.

A first-person 3D retreat on a tropical hillside. Walk the house and garden, cook breakfast, brew coffee, play music, relax in a hammock, or create a new place to explore. No account needed.

## Play

Choose **Enter the house**. The **Time** panel offers Cerah · Blue hour (clear, 05:05), Morning rays (clear, 06:15) and After rain (drizzle, 05:05) without resetting your walk or breakfast. A browser with hardware-accelerated WebGL2 is recommended.

- **Desktop:** WASD or arrows to walk, Shift to walk briskly, drag to look or choose **Lock mouse**, click nearby objects directly or center them and use E. Hold C or the right mouse button for optical zoom. Escape to release the mouse or dismiss a menu. After switching tabs, drag or deliberately lock again.
- **Touch:** drag on the left to move, drag on the right to look, and tap a nearby object or the action prompt.
- Try the time and weather controls, or choose **Create a world** to make a walkable scene from text or a local image. This is procedural interpretation, not 3D photo reconstruction. The image is processed on your device and is not uploaded. Saved scene manifests contain parameters, not the photo.

## Reading the room

A mouse over an object shows its own action; the center prompt remains bound to the center of the view. A short click or tap acts only if it ends on the same object and the action has not changed. Drag, pinch, and mouse lock do not activate scenery. When seated, use the center stand prompt or Escape to get up.

The cooktop distinguishes power from residual heat. Look at the pan or plate to check the first or second side; the readout counts down to scorching only while heat is on. The kettle dial, sight glass and scale follow each brewing stage. At the music desk, watch the monitor mirror notes, loop and headphone state. The sling and hammock settle under your weight. At the deck end, **Listen to the valley** brings the tree sounds forward for eight seconds; walk away or use the railing again to return to the regular mix.

## Field guide

In the original house, tap the compass or press **/**. Choose a trail. Follow the arrow around furniture; click or tap the marked object when the guide says it is in reach, or center it and use **E** or the prompt. The guide suggests a path, never moves you. For keyboard-only looking, use **[ ]** to turn and **, .** to look down or up. **P** pauses; if you get lost, **R** returns to the entrance without clearing breakfast.

- **Egg:** open the fridge, take an egg, crack it in the pan, then turn on the cooktop. Wait for the white to set. Use the plate for sunny-side up, or use the pan to turn the egg and wait for the second side. A scorched egg can be discarded at the plate.
- **Coffee:** fill at the tap, heat the kettle, then fit paper and scoop grounds. Bloom the grounds at the carafe. Wait, finish the pour, fill the mug and pick it up. Tap **Sip coffee** or press **F**.
- **Music:** sit at the desk, power the keys and play **A S D F G H J K**. If carrying coffee, put the mug down, sit, then retrieve it. **F** still plays F4; use **Shift + F** or **Sip mug** for a drink.
- **A breather:** follow the hammock trail or find the steps to the garden. Try Last blue with Drying weather. Time, rain, audio and comfort controls are in the dock.

[Run an isolated, input-driven playtest](scripts/PLAYTEST.md). Run `bun scripts/scene-budget.ts` to compare scene construction and full-detail visibility at five fixed camera poses; these counts are not FPS.

## Cerah rendering

The light is a stylized, local 24-hour scene cycle, not a live forecast. The procedural sky, elevation-dependent ridge mist and warm interior lamps use the existing renderer. Blue and amber light shafts are soft, additive, depth-tested ribbons crossing the open deck, not a ray-traced atmosphere. They fade with sky cover and disappear in a storm. No second full-scene render or postprocessing buffer is needed. The vignette is below the HTML controls. The foliage and animated specks respect the Motion setting. This project includes no downloaded reference models or photos.

Inspiration: [Subuh Rumah 3D](https://github.com/katsugtgz/subuh-rumah-3d) pairs clear weather (Cerah) with several times. Here the combined first scene selects 05:05 and clear weather. Change either component independently or return to a preset.

## Develop

Use Node 22.12+ or 24+, and Bun for tests.

```sh
npm ci
npm run dev
npm test
npm run lint
npm run build
```

GitHub Actions tests and builds the static site for its repository URL. The game uses Three.js, React and Web Audio. Models, materials and sounds are generated in code; no original reference images are distributed.
