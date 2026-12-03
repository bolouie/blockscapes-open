# Blockscapes Open

An open-source (MIT), **100% ad-free**, offline-capable 8×8 wooden block puzzle PWA inspired by Blockscapes.

## Features

- **Authentic Sky & Ocean Look:** Bright sky-and-ocean backdrop, pixel-edged score banner (`MONTH. 🏆 BEST`), frosted translucent 8×8 grid of individual rounded squares, and 3D wood-grain blocks.
- **Line-Up Sparkle, Points & Haptics:** Hovering a piece that completes a row or column highlights target squares in mint green and lights up the clearing line with golden sparkle glow. Dropping it triggers simultaneous square sparkle particles, floating points, sound, and haptic vibration.
- **Earned Rotate & Magnet Power-Ups:**
  - Reach **500 points** in a game to unlock **Rotate** (3/game — spin any tray piece 90° clockwise) and **Magnet** (2/game — tap the board to pull & clear a 3×3 area).
  - Keep access into future games as long as you score **200+ points**; if you lose a game under **200 points**, access locks again until you hit 500+.

## Playing on Your Galaxy S23

1. Host the folder on any static HTTPS host (GitHub Pages, Cloudflare Pages, or Netlify), or forward `localhost:8080` over USB via `adb reverse tcp:8080 tcp:8080` while running `npm run serve`.
2. Open it in **Chrome** or **Samsung Internet** and tap **Install app** / **Add to Home screen** for full-screen offline play.

## Testing

```bash
npm test
```

## License

MIT — see [LICENSE](./LICENSE).
