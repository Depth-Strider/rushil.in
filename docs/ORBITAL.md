# The orbital system

The home page hero and the picture at the top of each discipline page are the same thing:
a small three-dimensional orrery drawn on a `<canvas>`. No library, no WebGL, no images.

| On the home page | Means        | Selecting it                      |
| ---------------- | ------------ | --------------------------------- |
| The sun          | You          | Opens About                       |
| A planet         | A discipline | Flies into it, then opens its hub |
| A moon           | An entry     | Opens the entry                   |

On a hub the discipline's planet sits at the centre and each entry is a numbered, labelled moon.

The numbered list beside the orrery is the real menu. The canvas is `aria-hidden`; every link it
offers is also an ordinary link on the page, so keyboard and screen-reader users lose nothing.

## Into a subject: the transition

Selecting a planet and selecting its row in the list run the same transition
(`sites/main/src/scripts/transition.ts`):

1. The camera centres on the planet and closes in on it.
2. A disc of the planet's colour grows out of the planet until it fills the screen, and the
   subject's name settles onto the colour. (If the planet is out of sight, as on a phone where the
   list sits below the system, the disc grows out of the row instead.)
3. The subject page opens already covered in that colour with the same name on it. This cover is
   set by `src/components/OrbitArrival.astro` in `<head>`, before the first paint, so it holds on
   any connection speed. Keep it there: set later, a page that arrives in pieces paints once
   uncovered and the transition looks like it stops.
4. The name lifts away, the disc shrinks back into the same planet as the page's own system pulls
   back from it, and the page's heading rises in as the colour clears.

Timing uses quartic in-out easing (GSAP's `power4.inOut`). Lengths are `FLIGHT_MS` in
`scripts/orbital.ts` and `ARRIVAL_MS` in `scripts/system.ts`.

The site's usual cross-fade is skipped for this one navigation. Ctrl or Cmd click still opens a
new tab, and under reduced motion or "Pause motion" the link simply opens.

## Labels

Lettering never overlaps other lettering, a body, or the corner text. Each label tries the side
it used last time, then the outer side, the inner side, above and below. If its name fits nowhere
it shows only its number, and if even that does not fit it fades out until there is room. The lit
body always goes first. On subject pages moons show only their number until lit
(`orbital.json` > `hub.labelRest`: `"number"` or `"full"`).

## Files

| File                                                                | What it owns                                                       |
| ------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `sites/main/src/config/orbital.json`                                | Every setting: view angles, star count, moon limits, planet looks  |
| `sites/main/src/config/home.json`                                   | `orbit`: inner and outer radius, period of the outer planet        |
| `sites/main/src/lib/orbit.ts`                                       | Build time: turns config and entries into a JSON "scene"           |
| `sites/main/src/scripts/orrery.ts`                                  | The renderer: camera, projection, drawing, pointer, standing still |
| `sites/main/src/scripts/orbital.ts`                                 | Home page wiring: list rows, linked highlighting, fly-in           |
| `sites/main/src/scripts/system.ts`                                  | Hub wiring: entry links and moons                                  |
| `sites/main/src/scripts/transition.ts`                              | The flight from home into a subject page                           |
| `design/orbit-transition.css`                                       | The colour disc used by the transition                             |
| `sites/main/src/components/OrbitArrival.astro`                      | Covers a subject page before its first paint                       |
| `sites/main/src/components/OrbitalIndex.astro`, `SystemPlate.astro` | Markup, lettering and layout                                       |
| `design/orbit-tokens.css`                                           | Sizes used only by the orbital system                              |
| `tests/e2e/orbital.spec.ts`                                         | Tests O1 to O13                                                    |

## Recipes

**Add a planet.** Add a discipline to `disciplines.json`. It gets an orbit, a colour and a varied
default look. Nothing else to do.

**Change how a planet looks.** In `orbital.json` under `bodies`, add or edit an entry keyed by the
discipline id: `"size"` (0.5 to 2) and `"ring"` (true or false).

**Change the resting view.** `orbital.json` > `view`: `pitchDegrees` (90 is straight down, lower
is more edge-on) and `yawDegrees`. Hubs have their own pair under `hub`.

**Change speed.** `home.json` > `orbit.outerPeriodSeconds` (the outer planet's year; inner ones
follow Kepler's third law). Moons: `moonPeriodSeconds` in `orbital.json`.

**Fewer or more stars, dust, trail.** `orbital.json`: `stars`, `home.beltParticles`,
`trailDegrees`. Set any of them to 0 to remove it.

**Hide the lettering on the home planets.** `orbital.json` > `home.labels: false`. The list still
names them.

**Turn dragging off.** `orbital.json` > `view.dragToRotate: false`.

## Behaviour to keep

- Colours are never written in the scripts: the renderer reads the design tokens from the page and
  re-reads them when the theme changes.
- Under `prefers-reduced-motion`, or after the footer's "Pause motion" button, nothing moves on its
  own. The picture is drawn once at today's positions; highlighting, dragging and links still work,
  and selecting a planet opens its hub at once with no fly-in.
- The loop stops when the canvas is off screen or the tab is hidden.
- Without JavaScript a flat SVG of the same system is shown instead.
- The home entrance waits for the loading intro: it starts on the window event `intro:done`.

## Moons: the telescope

Selecting a moon on a subject page (or its entry in the list below) runs the same
shape of transition as a planet, with a different picture. The camera flies to the
moon while the dark of the page closes in around it as a round eyepiece with a fine
rim in the subject's colour; the eyepiece shuts and the entry's title is set in the
dark. The entry page opens on that same dark (`OrbitArrival.astro`, `kind: "scope"`)
and the eyepiece opens again from its title while the page comes into focus.

Code: `scopeOut` / `scopeIn` in `src/scripts/transition.ts`, called from
`src/scripts/system.ts` and `src/layouts/EntryLayout.astro`; styles in
`design/orbit-transition.css`. Reduced motion and "Pause motion" open the link at once.
Tests O16 and O17.
