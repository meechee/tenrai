# Tenrai (天雷)

An anime superhero game that runs in the browser. Fly through the city of Hoshimi, break buildings by ramming, punching or cutting them with heat vision, gather the Tenraiha, turn golden, and climb without a loading screen into space and on to the city on the Moon.

**Play: https://meechee.github.io/tenrai/**

## On an iPhone, over the whole screen

1. Open the address in Safari.
2. Share, then **Add to Home Screen**.
3. Start Tenrai from its icon. If a strip stays empty when the phone lies on its side, turn it upright and back once ([a fault of iOS 27](https://bugs.webkit.org/show_bug.cgi?id=336512)).

It also runs on Android, Mac and Windows, with touch, mouse and keyboard, or a gamepad. After the first start it works without a network.

## What is in here

- `index.html`, `manifest.webmanifest`, `sw.js`: the page, the app on the Home Screen, and what keeps the game on the device
- `g/`: the game, one folder for each version (the present one and the one before)
- `lib/`: [three.js](https://threejs.org) 0.187, MIT licence

Fonts: Dela Gothic One and Zen Kaku Gothic New from Google Fonts, SIL Open Font License.
