# Bear Tag

**Tag your girls, brand your bar.** 🐻

Add the girls' names and the bar logo to your photos, then share. Works on Android, iPhone and PC, right in the browser.
ใส่ชื่อน้องๆ และโลโก้บาร์ลงในรูป แล้วแชร์ได้เลย

**Open the app:** https://balzocbear.github.io/bear-tag/

## How it works
1. Choose your bar.
2. Add photos (or take one).
3. Tap **+** under a face to add a name: 16 fonts, 11 effects, any colour.
4. Corner: bar logo, or the QR code of the bar's YouTube live.
5. Add stickers (kawaii, chibi, BLOO, emoji).
6. Download or share.

Photos never leave the phone: everything runs in the browser.

## Install on the phone
- **iPhone (Safari):** Share → *Add to Home Screen*.
- **Android (Chrome):** menu ⋮ → *Install app* / *Add to Home screen*.

## Add or change a bar
- Logo: `assets/logos/<id>.png` (transparent PNG).
- Name and colours: `js/bars.js`.
- YouTube live link: `js/live.js`.
- Stickers: PNG in `assets/stickers/` + one line in `assets/stickers/manifest.json`.

After a change, bump `VERSION` in `sw.js` so phones get the update.

Made with BLOO 🐻
