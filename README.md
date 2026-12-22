# Interpreter practice

A daily practice app for a Spanish and English court interpreter oral exam: term cards, court procedure, witness scripts read aloud, and progress from your own marks.

Plain HTML, CSS and JavaScript. No build step, no dependencies, no tracking. Entries stay in the browser that made them.

- `plan.js`: the days, terms and scripts. The people and cases are invented, and the Spanish hasn't been checked against a court glossary.
- `stats.js`: progress, worked out from saved steps.
- `store.js`, `sound.js`, `app.js`: saving, voices and recording, and the screens.
- `sw.js`: offline use. Raise `VERSION` with every change.
