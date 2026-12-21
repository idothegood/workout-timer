# Workout Timer

Rest timer and workout runner: set counter, rest countdowns, saved workouts with set types (standard, drop set, superset, pyramid...).

The whole screen is the timer: green while you work (tap anywhere when the set is done), blue that drains while you rest, flashing yellow when time's up. The next set starts by itself. The back arrow undoes a wrong tap, and a workout interrupted by the app closing can be continued.

- **Web app:** https://timer.ricardocarmona.io (add it to your home screen; works offline; workouts stay on your device)
- **Windows app:** `Workout Timer.exe`, a single portable file built from the same UI

## CSV
Import and export are in the Workouts menu (one workout: its own menu > Share as CSV). They use one row per exercise with the columns `workout,exercise,type,sets,reps,set_time,rest,rest_after,notes`; blank cells take defaults. Import always adds new workouts (a name clash becomes `Name (2)`) and never changes existing ones.

## Layout
- `src/ui.html`: the whole app (shared by web and desktop)
- `src/app.py`: desktop window (pywebview) that saves to `Workout Timer Data/` next to the exe
- `src/build.bat`: builds `Workout Timer.exe`
- `src/build_web.py`: builds the web app into `docs/` (served by GitHub Pages)
- `src/make_icon.py`: draws all icons

The digits use Barlow Condensed (SIL Open Font License 1.1), embedded in `ui.html`.

## Tests
Playwright tests drive `src/ui.html` in headless Chromium (needs `npm i -g playwright`):
```
NODE_PATH=$(npm root -g) node --test "tests/*.test.js"
```

## Update the web app
```
python src/make_icon.py   # only if the icon changed
python src/build_web.py
git add -A && git commit -m "Update" && git push
```
