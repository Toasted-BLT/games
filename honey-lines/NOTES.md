# Honey Lines: working notes

## What it is

A path puzzle for one player. Guide a bee from its starting cell through every flower in a honeycomb garden, with one unbroken line of honey, then home to the hive. There are ten gardens in three styles: four to warm up, then six that are very hard. The one-line puzzle is a classic genre; the name, bee, gardens, twists, art, sound, puzzles and code are original.

Play it at https://toasted-blt.github.io/games/honey-lines/

| Style | Gardens | Twist |
|---|---|---|
| Clover Lawn, teal | 1, 5, 8 | Numbered blooms must be visited in order |
| Breezy Terrace, blue glazed tiles | 2, 6, 9 | From a breezy flower, the bee can only leave the way the arrow points |
| Moonlight Bed, purple night | 3, 4, 7, 10 | Moonflowers drop a petal at every stop and must be reached before the last one falls. There are breezes too |

Gardens 4, 8, 9 and 10 also borrow twists from the other styles. The `?` button lists the rules of the garden being played.

## How it is built

Everything the game needs is in `index.html`: styles, page, then one script. Apart from `cover.jpg`, the menu picture, there are no image or sound files. The art is drawn on a canvas and the sounds are generated. Only the two fonts load from outside (Google Fonts: Modak and Baloo 2), with fallbacks.

The script is divided by comment headings:

| Section | What it holds |
|---|---|
| the gardens | `LEVELS` (the ten puzzles) and `GARDENS` (the three styles: colours, flowers, hint) |
| saving, sound | `keep`; `pluck`, `tune` and `fanfare` |
| rules | `why` (the reason a move isn't allowed), `visit`, `check` (compares the line with the answer), `rules`, `tell` (the words on screen), `cards` and `thumb` (the menu), `show` (menu or garden), `load` |
| drawing helpers | `leaf`, `petals`, `bloom` (one flower, from bud to open) |
| the painted background | `paint`: everything that never moves, drawn once. Behind the menu it leaves out the board. `rock` draws the ponds, stones and toadstools |
| things that move | `trail` (the honey), `hive`, `drawBee`, `breeze`, `frame` |
| size, controls | `size` fits the board to the window, and turns it on its side when the window is wide (`turn`); mouse, touch and keyboard |

Cells are counted from the top left, row by row, and every second row is shifted half a cell to the right. The six directions are numbered 0 (right), then clockwise to 5 (up and right). A puzzle's `path` is its answer, and also says which cells hold flowers. Every other cell gets a pond, stone or toadstool.

`source/make-levels.mjs` makes new puzzles. It draws a random route over a big board, covers it with clues, then takes away every clue it can while there is still only one answer. It also holds `solve`, which counts a puzzle's answers and how many moves it had to look at. The tests use it too. The game itself doesn't need it.

## Where to change things

| To change | Look for |
|---|---|
| A puzzle, or the order of the gardens | `LEVELS`. The comment above it explains the lists |
| The wording of the rules | `rules` |
| How many gardens are under "Warm up" | `WARM` |
| Colours and flowers | `GARDENS`: `kinds` lists the three flowers, with the number of petals (`n`) and their width (`w`) |
| Look of the honey | `trail`: each `coat` is one layer |
| Largest size of a cell | `size`: 190 |
| Size of the leaves round the edge | `size`: `U` |
| How quickly the bee flies | `frame`: `dt * 16` |
| How a checked line is marked | `badge`, and `marked` in `frame` |
| Notes | `SCALE` and `tune` |

To add a puzzle: run a recipe, such as `node honey-lines/source/make-levels.mjs moon2 8 50` (recipe, seed, seconds), add the line it prints to the end of `LEVELS`, then run the tests. `tests/puzzles.mjs` and `tests/play.mjs` expect ten gardens, so change that number too.

## Decisions

- **The board has the whole window.** The first version kept the garden list on screen; the owner wanted to play full screen, so the list is now a menu of its own and only a slim row of buttons is left (a column on wide windows). Don't put it back.
- **The board turns on its side in a wide window,** so it fills the space on both phones and computers. Saved lines still fit, because cells keep their numbers.
- **Six gardens are very hard on purpose.** The owner finished the first version too quickly. Six of its easiest gardens were thrown away, and its gardens 4, 7, 9 and 10 stayed as 1 to 4.
- **Every puzzle has exactly one answer.** The tests check it.
- **Bright, chunky, cut-paper art.** The owner saw it in a first draft and liked it: fun, friendly and colourful. Keep it.
- **The backgrounds are all cool colours,** so the golden honey stands out.
- **Flowers start as buds and open when visited,** so solving the puzzle makes the garden bloom.
- **A moonflower's petals are its timer.** The number in the middle says the same thing.
- **Dragging back along the line undoes it.** Moonflowers get their petals back.
- **A move that isn't allowed does nothing and says why.** Nothing is ever lost, and there is no clock or score.
- **All gardens are open from the start,** so nobody gets stuck. A drop of honey marks the finished ones.
- **The light bulb checks the line instead of giving the answer.** It marks the part that is right and the first mistake, which was the owner's idea. It replaced a "Show the answer" button. It never shows the next step, and using it doesn't stop a garden from counting as finished.
- **Every right flower turns green with its own tick.** At first only the last one was outlined, and it looked as if that was the only one right.
- **The marks stay until the mistake is undone,** so going back one flower at a time doesn't lose them.
- **The cells the bee can fly to are outlined,** which also teaches the breezes.
- **Breezy Terrace is on the menu picture,** chosen by the owner.
- **With reduced motion on,** the bee moves at once and there is no fluttering, swaying or falling petals.

## Saved data

In localStorage: `honey-lines`, holding the version (`v`, now 2), sound choice, current garden (`at`), finished gardens (`done`) and the unfinished line. Gardens are saved by their position in `LEVELS`, counted from 0, so add new ones at the end or convert old saves. A saved line is checked against the rules when it loads. Saves from version 1, which had other gardens, are converted in the saving section.

## How to test

1. Open `index.html`, press **Play** and drag the bee through garden 1 and home.
2. Drag back along the line, then try the undo, start over, light bulb and `?` buttons.
3. Try a garden of each style, and break its rule on purpose.
4. Check at phone width, with the phone held sideways, and in full screen.

### Automated tests

These need Node.js, and `play.mjs` needs Playwright with its Chromium browser. Run them from the `games` folder.

| Command | What it does |
|---|---|
| `node tests/run.mjs honey-lines` | Runs both below, in well under a minute |
| `node honey-lines/tests/puzzles.mjs` | Checks each puzzle's board, its difficulty and that it has exactly one answer. Checks the solver too |
| `node honey-lines/tests/play.mjs` | Solves all ten gardens by dragging, then checks the rules, light bulb, menu, keyboard, touch, saving, old and damaged saves, and that every garden fills the window at nine screen sizes |

The tests load a copy of the page with one extra line that lets them look inside (`tests/lib/open.mjs`). `index.html` itself has nothing added for testing.

## Known limits

- Difficulty is measured by how many moves a computer has to look at: 43 to 107 for the four warm-ups, then about 3,000, 6,000, 8,000, 13,000, 39,000 and 57,000. No person had finished the six hard gardens when these notes were written.
- The light bulb can't help someone whose line is right but who can't see the next move.
- Sound, touch and smoothness had not been tried on a real phone when these notes were written, only at phone size in a desktop browser.
- The board can't be read by a screen reader. Only the messages are announced.
- iPhones don't let web pages go full screen, so the button is hidden there. The board still fills the page.
- `cover.jpg` is a screenshot, so it doesn't update when the game changes.

## Ideas

- A new puzzle every day, the same for everyone
- Hints that explain the next step, for when the line is right so far
- More styles, such as an orchard or a snowy greenhouse, each with its own twist

## Change log

- **2026-12-28:** First version, with ten gardens.
- **2026-12-28:** The board fills the window, with the garden list on its own menu screen. Six easy gardens replaced by six very hard ones. Full screen button, help and small maps in the menu. "Show the answer" replaced by a light bulb that marks the correct part of the line and the first mistake.
