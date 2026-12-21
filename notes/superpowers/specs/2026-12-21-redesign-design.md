# Redesign: the whole screen is the timer

Status: approved by the owner from an 8-screen mockup, without the weight logging it proposed.

## Why
The phone lies on a desk, is read from a few steps away and gets one tap per set. The old layout used a small ring and button, cut off names, hid screens in a drawer, and dropped editor changes on Back.

## What changes
- **Session screens** (quick timer and guided, one look): full-screen colour. Green = work, blue that drains = rest, flashing yellow = time's up, dark = get ready / paused / setup. Digits as large as fit.
- **Taps:** in an open-ended set, tapping anywhere finishes it; during time's up or get ready it starts the next set. Rest and timed sets are only skipped with their button. While paused, a tap resumes. Taps within 0.7 s of a new step are ignored, so a double tap can't skip.
- **Back** within 10 s of a tap undoes it with the clock intact; otherwise restarts the step, or goes one back. The done screen can return to the last set.
- **Quick timer** gains pause. Rest time and set count are editable before starting and while paused.
- **Navigation:** bottom tabs (Timer, Workouts, History). Settings opens from each tab.
- **Workouts:** next in rotation (after the last one done, in list order) comes first. Import/export live in a menu.
- **Editor:** one line per exercise, tap to open, +/- buttons beside typed values, drag (or arrow keys) to reorder, saves as you go, with undo.
- **History:** this week's days, then sessions by month; repeat or delete one.
- **Resume:** a guided workout interrupted by the app closing is offered again for 4 hours.

## Must not change
Timing engine rules, hold behaviour, superset order, saved data, CSV format, backup format, offline use, the Windows app. One vanilla HTML file, no external hosts.

## Non-goals
Weight/rep logging, accounts, sync, alerts while the phone is locked.

## Approaches
1. Restyle in place: cheap, keeps the small tap targets and drawer.
2. **New UI layer over the existing engine (chosen):** keeps the tested timing code.
3. Rewrite with a framework: adds a build step for no user benefit.
