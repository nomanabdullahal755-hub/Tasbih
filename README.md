# Tasbih

A static web tasbih: spacebar or touch counting, a session timer, local history and daily totals, a live UK clock and Seven Kings (IG3) prayer times. No backend or build step.

## Use
- **Space** or the large button adds one. No maximum. Beads fill in rounds of 33.
- **Undo** removes the last count. **Pause/Resume** holds the timer (counting also resumes it). **Finish session** saves it. **Reset** discards it.
- The timer starts on the first count and runs until you pause or finish.
- History is stored in this browser only (`localStorage`). It does not sync between devices and is lost if site data is cleared.

## Prayer times
Calculated on the device with the [adhan](https://github.com/batoulapps/adhan-js) library for Seven Kings (51.5636 N, 0.0963 E), shown in Europe/London time.
Default: Muslim World League, standard (Shafi'i/majority) Asr, with the library's recommended high-latitude rule. Change the method or Hanafi Asr under *Prayer time settings*. Calculated times can differ from a mosque timetable by a few minutes.

## Run locally
Open `index.html` in a browser (internet is needed for the adhan script).

## Deploy
**GitHub:** create a repository and upload `index.html`, `style.css`, `app.js`, `README.md`.
**Netlify:** *Add new site > Import from Git* and pick the repo, leave the build command empty and set the publish directory to `/` (or drag the folder onto Netlify Drop).

## Names and backup
- The first tap of each session asks for a dhikr name (pick a suggestion, type your own, or Skip). Tap the name above the timer to rename it.
- Daily totals add up every session of the same dhikr; "By dhikr" shows all-time totals.
- **Export JSON** is the full backup. **Import backup** restores it (existing sessions are not duplicated). **Export CSV** is for spreadsheets.
- Export now and then, because browser storage is lost if site data is cleared.
