# Tasbih

A static web tasbih: spacebar or touch counting, a session timer, local history and daily totals, a live UK clock and Seven Kings (IG3) prayer times. No backend or build step.

## Use
- **Space** or the large button adds one. No maximum. Beads fill in rounds of 33.
- **Undo** removes the last count. **Pause/Resume** holds the timer (counting also resumes it). **Finish session** saves it. **Reset** discards it.
- The timer starts on the first count and runs until you pause or finish.
- History is stored in this browser only (`localStorage`). It does not sync between devices and is lost if site data is cleared.

## Prayer times
Calculated on the device with the [adhan](https://github.com/batoulapps/adhan-js) library (bundled as `adhan.min.js`, so it works offline). By default it shows Seven Kings, IG3 in UK time. **Use my location** switches prayer times, the clock and the date to wherever you are (for example Singapore or Bangladesh), using your device's timezone.
The method and Asr rule are chosen automatically from your timezone (for example Karachi + Hanafi for Bangladesh, Singapore MUIS for Singapore, Muslim World League for the UK). You can override both under *Prayer time settings*. Calculated times can differ from a mosque timetable by a few minutes.

## Run locally
Open `index.html` in a browser. (Location and the install/offline features need HTTPS or localhost.)

## Names and backup
- The first tap of each session asks for a dhikr name (pick a suggestion, type your own, or Skip). Tap the name above the timer to rename it.
- Daily totals add up every session of the same dhikr; "By dhikr" shows all-time totals.
- **Export JSON** is the full backup. **Import backup** restores it (existing sessions are not duplicated). **Export CSV** is for spreadsheets.
- Export now and then, because browser storage is lost if site data is cleared.

## Install as an app (PWA)
The site is an installable web app (manifest + service worker). It needs HTTPS, which Cloudflare Pages provides.
- **Android (Chrome):** open the site, then tap *Install app* on the page or in the browser menu.
- **iPhone/iPad (Safari):** Share button, then *Add to Home Screen*.
- After the first visit it works offline. History stays in that app/browser on that device.

## Deploy on Cloudflare Pages
Upload the folder contents (including `adhan.min.js`, `sw.js`, `manifest.webmanifest`, the icons and `_headers`) with *Workers & Pages > Create > Pages > Upload assets*, or connect the GitHub repo with an empty build command and output directory `/`.
When you change files, bump `VERSION` in `sw.js` so installed phones update.
