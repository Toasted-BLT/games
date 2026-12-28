# Honey Lines: working notes

## What it is

A path puzzle for one player. Guide a bee from its starting cell through every flower in a honeycomb garden, with one unbroken line of honey, then home to the hive. There are ten gardens in three styles. The one-line puzzle is a classic genre; the name, bee, gardens, twists, art, sound, puzzles and code are original.

Play it at https://toasted-blt.github.io/games/honey-lines/

| Gardens | Style | Twist |
|---|---|---|
| 1 to 4 | Clover Lawn, teal | Numbered blooms must be visited in order (none in garden 1) |
| 5 to 7 | Breezy Terrace, blue glazed tiles | From a breezy flower, the bee can only leave the way the wind blows |
| 8 to 10 | Moonlight Bed, purple night | Moonflowers drop a petal at every stop and must be reached before the last one falls. Garden 9 adds breezes, and garden 10 has all three twists |

## How it is built

Everything the game needs is in `index.html`: styles, page, then one script. Apart from `cover.jpg`, the menu picture, there are no image or sound files. The art is drawn on a canvas and the sounds are generated. Only the two fonts load from outside (Google Fonts: Modak and Baloo 2), with fallbacks.

The script is divided by comment headings:

| Section | What it holds |
|---|---|
| the gardens | `LEVELS` (the ten puzzles) and `GARDENS` (the three styles: colours, flowers, hint) |
| saving, sound | `keep`; `pluck`, `tune` and `fanfare` |
| rules | `why` (the reason a move isn't allowed), `visit`, `tell` (the words on screen), `picker`, `load` |
| drawing helpers | `leaf`, `petals`, `bloom` (one flower, from bud to open) |
| the painted background | `paint`: everything that never moves, drawn once. `rock` draws the ponds, stones and toadstools |
| things that move | `trail` (the honey), `hive`, `drawBee`, `breeze`, `frame` |
| size, controls | `size` fits the board to the space; mouse, touch and keyboard |

Cells are counted from the top left, row by row, and every second row is shifted half a cell to the right. The six directions are numbered 0 (right), then clockwise to 5 (up and right). A puzzle's `path` is its answer, and also says which cells hold flowers. Every other cell gets a pond, stone or toadstool.

`source/make-levels.mjs` makes new puzzles and also holds `solve`, which counts a puzzle's answers. The tests use it too. The game itself doesn't need it.

## Where to change things

| To change | Look for |
|---|---|
| A puzzle, or the order of the gardens | `LEVELS`. The comment above it explains the lists |
| The first line of help in one garden | `tip` in `LEVELS`. Otherwise the garden style's `tip` is used |
| Colours and flowers | `GARDENS`: `kinds` lists the three flowers, with the number of petals (`n`) and their width (`w`) |
| Look of the honey | `trail`: each `coat` is one layer |
| Largest size of a cell | `size`: 92 on small screens, 124 on large ones |
| How quickly the bee flies, and "Show me" plays | `frame`: `dt * 16`, and `now + .13` |
| Notes | `SCALE` and `tune` |

To add a puzzle: change the recipes at the bottom of `source/make-levels.mjs`, run it, paste a line into `LEVELS`, then run the tests. `tests/puzzles.mjs` and `tests/play.mjs` expect ten gardens, so change that number too.

## Decisions

- **Every puzzle has exactly one answer,** so it can be reasoned out and never needs a guess. The tests check it.
- **Bright, chunky, cut-paper art.** The owner saw it in a first draft and liked it: fun, friendly and colourful. Keep it.
- **The backgrounds are all cool colours,** so the golden honey stands out.
- **Flowers start as buds and open when visited,** so solving the puzzle makes the garden bloom.
- **A moonflower's petals are its timer.** The number in the middle says the same thing.
- **Dragging back along the line undoes it.** Moonflowers get their petals back.
- **A move that isn't allowed does nothing and says why.** Nothing is ever lost, and there is no clock or score.
- **All gardens are open from the start,** so nobody gets stuck. A drop of honey marks the finished ones.
- **"Show me" doesn't count as finishing.** Starting over and solving it does.
- **The cells the bee can fly to are outlined,** which also teaches the breezes.
- **Gardens 4, 7 and 9 are the three puzzles from the first draft.** The other seven were made afterwards, with smaller boards early on.
- **Breezy Terrace is on the menu picture,** chosen by the owner.
- **With reduced motion on,** the bee moves at once and there is no fluttering, swaying or falling petals.

## Saved data

In localStorage: `honey-lines`, holding the version (`v`), sound choice, current garden (`at`), finished gardens (`done`) and the unfinished line. Gardens are saved by their position in `LEVELS`, counted from 0, so add new ones at the end or convert old saves. A saved line is checked against the rules when it loads.

## How to test

1. Open `index.html` and drag the bee through garden 1 and home.
2. Drag back along the line, then try **Undo**, **Start over** and **Show me**.
3. Try a garden of each style, and break its rule on purpose.
4. Check at phone width.

### Automated tests

These need Node.js, and `play.mjs` needs Playwright with its Chromium browser. Run them from the `games` folder.

| Command | What it does |
|---|---|
| `node tests/run.mjs honey-lines` | Runs both below, in well under a minute |
| `node honey-lines/tests/puzzles.mjs` | Checks each puzzle's board and that it has exactly one answer |
| `node honey-lines/tests/play.mjs` | Solves all ten gardens by dragging, then checks the rules, keyboard, touch, saving, damaged saves and the layout at eight screen sizes |

The tests load a copy of the page with one extra line that lets them look inside (`tests/lib/open.mjs`). `index.html` itself has nothing added for testing.

## Known limits

- The order of difficulty is a judgement based on board size, twists and how many moves a computer has to search. By that measure garden 9 is harder than garden 10. Real people may disagree.
- "Show me" gives the whole answer. There are no smaller hints.
- Sound, touch and smoothness had not been tried on a real phone when these notes were written, only at phone size in a desktop browser.
- The board can't be read by a screen reader. Only the messages are announced.
- `cover.jpg` is a screenshot, so it doesn't update when the game changes.

## Ideas

- A new puzzle every day, the same for everyone
- Hints that explain the next step
- More styles, such as an orchard or a snowy greenhouse, each with its own twist

## Change log

- **2026-12-28:** First version, with ten gardens.
