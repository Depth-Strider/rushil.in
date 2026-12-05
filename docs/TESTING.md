# Testing and evidence log

Automated tests run with `npm run test:e2e` and on every push in GitHub Actions.
Record each phase gate here: date, commit, browser, device, result, and a screenshot link.

## Phase 1 gate: foundation

| Test     | What                                                     | Result           | Date       | Commit | Notes                                    |
| -------- | -------------------------------------------------------- | ---------------- | ---------- | ------ | ---------------------------------------- |
| R1       | No horizontal scroll at 360 / 390 / 768 / 1280 / 1920 px | Pass (automated) | 2026-12-05 |        | Chromium                                 |
| R6       | Home list rows at least 44 px tall at all widths         | Pass (automated) | 2026-12-05 |        |                                          |
| T1       | Menu opens, Esc closes, focus returns to Menu            | Pass (automated) | 2026-12-05 |        |                                          |
| T3       | Theme toggle persists across pages                       | Pass (automated) | 2026-12-05 |        | Flash check still to do by hand on video |
| T17 / V4 | axe: no serious or critical issues, dark and light       | Pass (automated) | 2026-12-05 |        | 8 page templates                         |
| V1       | Stylelint token audit                                    | Pass             | 2026-12-05 |        |                                          |
| V5       | Design review against three Awwwards nominees            | To do            |            |        |                                          |
| R3, R5   | Touch and 200% zoom checks on real devices               | To do            |            |        |                                          |
