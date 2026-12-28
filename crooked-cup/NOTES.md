# The Crooked Cup: working notes

## What it is

A mini golf arcade game for one to four players on one screen. Three courses of 18 holes, from simple par 1s to harder par 3s. The owner asked for unique styles for each course, unusual physics, names and ball colours for the players, and one press-and-drag for aim and power. The name, courses, holes, art, sound and code are original.

Play it at https://toasted-blt.github.io/games/crooked-cup/

| Course | Look | What is special |
|---|---|---|
| Toadstool Hollow, par 35 | Sunny garden | Springy toadstools, streams, mounds and dips, windmills, hedgehogs, ramps over water |
| The Tick-Tock Works, par 36 | Inside a giant clock | Conveyor belts, turntables, pistons, timed doors, magnets that switch on and off, oil |
| Low Orbit, par 35 | Space station | Planets that pull or push, wormholes, black holes, boosters, asteroids, greens with no walls, balls that roll further |

## How it is built

Everything is in `index.html`: styles, page, then one script. Apart from `cover.jpg`, the menu picture, there are no image or sound files. The art is drawn on a canvas, and the sounds and tunes are generated. Only the two fonts load from outside (Google Fonts: Bowlby One and Figtree), with fallbacks.

The script is divided by comment headings:

| Section | What it holds |
|---|---|
| physics | `FEEL`, `buildHole` (turns a map into walls), `step` (moves the ball), `nudged` |
| the holes | `COURSES`: all 54 holes, with the key to the map letters |
| sound | `NOISES`, `TUNES` |
| the view | `fit`: size, and the quarter turn on tall screens |
| the look of each course | `LOOK` colours, `scenery`, and `paint`, which draws everything that never moves once |
| things that move | `draws`, `flat`, the flag, the club and the ball |
| playing | Turns, strokes, lost balls and the end of a hole |
| controls, menus and cards | Mouse, touch, keyboard, menu, scorecards |

Each hole is a small text map, one letter for each tile, plus a list of the things on it. The part between `sim:start` and `sim:end` never touches the page, so the tests can run it by itself. The physics runs in fixed steps of 1/180 second, and the same shot at the same moment always does the same thing.

`mode` says what is happening: menu, aim, swing, roll, sunk, wait, or between (the card after a hole).

## Where to change things

| To change | Look for |
|---|---|
| How far balls roll, and the hardest shot | `FEEL`: `mu`, `drag`, `top` |
| How fast a ball can be going and still drop in | `FEEL`: `catch` |
| A hole, its par or its hint | `COURSES`. The letters and lists are explained above it |
| Most strokes on a hole | `LIMIT` |
| Ball colours | `BALLS`. Add new ones at the end, because saves store the position in the list |
| Course colours | `LOOK`, and `body.clock` and `body.space` in the styles |
| Length of the dotted line | `preview`: `far` |
| How far to drag for a full shot, and the small ring with no power | `reach`, `NEAR` |

After changing a hole or the physics, run `node crooked-cup/tests/lib/solve.mjs garden:7` (course and hole number, or nothing for all of them). It measures how hard the hole is and finds new shots for the tests.

## Decisions

- **One press-and-drag does everything.** The way you drag is the aim, how far you drag is the power, and letting go putts. The first draft had the player aim and then pull back the club; the owner tried it and didn't like it, so don't bring it back.
- **The drag is measured from where you pressed, not from the ball,** so a ball near the edge still has room and a finger needn't cover it.
- **The small ring where you pressed has no power.** Letting go inside it cancels, and gentle putts still get a steady aim.
- **The strip at the bottom only shows the power.** The ring round the ball shows it too. The club moves back by itself.
- **The dotted line shows only the start of the shot.** It bends with planets, streams and wormholes, but ignores things that move, so timing is left to the player.
- **Pars were measured, not guessed.** A computer player with slightly shaky hands was tried on every hole. Several holes were rebuilt because they were too easy or impossible. Every hole can be played in par.
- **Each player finishes a hole before the next one starts,** so a phone isn't passed after every stroke. The best score on a hole plays first on the next.
- **A lost ball costs one stroke and goes back to where it was hit from.** Eight strokes is the most on a hole, so nobody is stuck.
- **After nine seconds a rolling ball starts to calm down,** so belts, turntables and planets can't keep it going for ever.
- **On a tall screen the hole is turned a quarter,** so the tee is at the bottom and the holes are as large as possible.
- **Moving things can knock a resting ball.** It costs nothing.
- **Practice allows any hole,** and doesn't count towards the best round.
- **With reduced motion on,** water, belts and flags stand still and there are fewer sparks. Things that affect the ball still move.

## Saved data

In localStorage: `crooked-cup`, holding the version, sound choice, chosen course, players (name and ball colour), best round for each course (score and name), and the unfinished round from the start of its current hole. Keep the course ids `garden`, `clock` and `space`, or convert old saves.

## How to test

1. Open `index.html`, type a name, choose a ball and press **Tee off**.
2. Press, drag and let go. Try gentle and hard putts, and cancel one.
3. Use **Practise one hole** to go straight to any hole.
4. Check at phone width.

### Automated tests

These need Node.js, and `play.mjs` needs Playwright with its Chromium browser. Run them from the `games` folder.

| Command | What it does |
|---|---|
| `node tests/run.mjs crooked-cup` | Runs both below, in under a minute |
| `node crooked-cup/tests/holes.mjs` | Checks every map, replays shots that play each hole in par, and hits 150 wild shots on each |
| `node crooked-cup/tests/play.mjs` | Menus, names, colours, mouse, keyboard, touch, turns, saving, drawing all 54 holes and three whole rounds |
| `node crooked-cup/tests/lib/solve.mjs` | Not a test. Measures how hard every hole is, in about five minutes |

The tests load a copy of the page with one extra line that lets them look inside (`tests/lib/open.mjs`). `index.html` itself has nothing added for testing.

## Known limits

- Difficulty was set using a computer player. Real people may find some holes easier or harder.
- Many par 2 holes, and a few par 3s, have a difficult hole in one.
- Sound, touch and smoothness had not been tried on a real phone when these notes were written, only at phone size in a desktop browser.
- `cover.jpg` is made from screenshots, so it doesn't update when the game changes.

## Ideas

- A fourth course, such as ice or a haunted pier
- Computer opponents
- Things to collect that unlock new balls and clubs

## Change log

- **2026-12-28:** First version.
