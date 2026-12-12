# CANOPY · After the Rain

[Play CANOPY in your browser](https://katsugtgz.github.io/canopy-after-the-rain/)

A first-person 3D retreat on a tropical hillside. Walk the house and garden, cook breakfast, brew coffee, play music, relax in a hammock, or create a new place to explore. No account needed.

## Play

Choose **Enter the house**. A browser with hardware-accelerated WebGL2 is recommended.

- **Desktop:** WASD or arrows to walk, Shift to walk briskly, mouse to look (drag if pointer lock is unavailable), E to interact. Hold C or the right mouse button for optical zoom. Esc to pause.
- **Touch:** drag on the left to move, drag on the right to look, and tap the action prompt to interact.
- Try the time and weather controls, or choose **Create a world** to make a walkable scene from text or a local image. This is procedural interpretation, not 3D photo reconstruction. The image is processed on your device and is not uploaded. Saved scene manifests contain parameters, not the photo.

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
