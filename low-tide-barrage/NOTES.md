# Low Tide Barrage: working notes

## What it is

A turn-based artillery game for two to six crabs, each played by a person sharing the screen or by the computer. Hermit crabs with cannons on their shells fight over a sandbar that crumbles, while the wind shifts and the tide rises. The genre is the classic artillery duel; the setting, characters, art, weapons and code are original.

Play it at https://toasted-blt.github.io/games/low-tide-barrage/

## How it is built

Everything is in `index.html`: styles, page, then one script. Apart from `cover.jpg`, the menu picture, there are no image or sound files. The art is drawn on a canvas and the sounds are generated. Only the two fonts load from outside (Google Fonts: Lilita One and Nunito), with fallbacks.

The script is divided by comment headings:

| Section | What it holds |
|---|---|
| Top | Constants, colours, names, and `WARES`, the list of weapons and items |
| sound | `tone` and `noise` |
| terrain | `makeLand`, `carve` (craters), `heap` (mounds), `sandStep` (falling and sliding) |
| match flow | Rounds, turns, tide, scoring and the shop |
| save and resume | `keep` and `resume` |
| computer crabs | `trace` (flies a test shot) and `think` (picks one) |
| combat | `fire`, `stepShot` (how each weapon behaves), `boom`, `hurt` |
| drawing | `paintSky`, `drawWare` (weapon art), `drawCrab`, `draw` |
| interface | Menu, panel, drag to aim, keyboard |

The sand is one height per pixel column (`H`), plus temporary falling slabs (`slabs`). The game runs in fixed steps of 1/60 second. `phase` says what is happening: menu, shop, aim, fly, settle or over.

## Where to change things

| To change | Look for |
|---|---|
| Weapon blast, damage, price, pack size | `WARES`: `r`, `d`, `cost`, `n` |
| How a weapon behaves | `stepShot` |
| Computer accuracy | `think`: the numbers `easy:7, mid:3.4, hard:.9`. Higher means less accurate |
| How well easy crabs read the wind | `think`: `wind*.3` |
| Starting pearls and weapons | `newMatch`: 15 pearls, 1 coconut, 1 urchin |
| Pearls earned | `hurt` (1 per 10 damage), `step` (8 per knockout), `endRound` (12 for the winner, 6 for everyone, then 5% interest) |
| Points | `endRound` (3 per round win), `step` (1 per knockout) |
| Tide | `nextTurn`: starts after lap 3, rises 16 a lap, does 25 damage |
| Wind strength | `newWind`: breezy 38, gale 80 |
| Gravity and shot speed | `G` and `VEL` |
| Fall damage | `stepCrabs`: starts beyond a drop of 30 |

To add a weapon: add a line to `WARES`, draw it in `drawWare`, and add its behaviour to `stepShot`. With no special behaviour it simply explodes on landing.

## Decisions

- **Rising tide:** so rounds always end instead of dragging on.
- **Steep sand slides:** it suits the beach and stops impossible spikes. It also means sheer cliffs can't exist.
- **Buried crabs dig out at the start of their turn:** otherwise a sand bucket would make them blow themselves up.
- **Computer crabs fly real test shots, then add error:** they follow the same rules as people. Their aim tightens with each shot in a round.
- **Computer crabs never buy sand buckets or quick legs:** they have no plan for using them.
- **The beach is narrower on tall screens:** so crabs stay big enough to see on a phone.

## Saved data

In localStorage: `ltb-cfg` (setup choices) and `ltb-save` (the match, saved at the start of each turn, at the shop and after a round). Keep these names and keep old saves loading. The `window.claude` lines only matter when the game runs inside Claude and do nothing on this site.

## How to test

1. Open `index.html` in a browser and start a match.
2. Fire, use an item, buy and return something in the shop, then reload and choose **Continue saved match**.
3. Set every crab to a computer player, speed it up with the speed button, and let a 3-round match finish. Repeat for each Edges setting.
4. Check at phone width.

### Automated tests

These need Node.js and Playwright with its Chromium browser. Run them from the `games` folder. Each one prints `ok` or `FAIL` for every check.

| Command | What it does |
|---|---|
| `node tests/run.mjs low-tide-barrage` | Runs all three below, in under a minute |
| `node low-tide-barrage/tests/rules.mjs` | Checks every weapon and item, falling, wind, edges, tide, pearls and points on a flat beach |
| `node low-tide-barrage/tests/matches.mjs` | Computer crabs play whole matches with every kind of edge and wind, and each skill plays the others |
| `node low-tide-barrage/tests/play.mjs` | Plays through the menus and controls: mouse, keyboard, touch, two people, shop, saving and continuing |

The game keeps its workings private, so the tests load a copy of the page with one extra line that lets them look inside (`tests/lib/open.mjs`). `index.html` itself has nothing added for testing.

In two-crab matches, the better computer crab won 92% of rounds (mid against easy), 78% (hard against mid) and 93% (hard against easy). If you change their aim on purpose, change `SKILL` in `matches.mjs` to match.

## Known limits

- **Bug: some landings are missed.** In `stepCrabs`, a crab that comes within 1 of the sand is set down without the landing check. In 93 test falls, the parasol wasn't used up in 80, so one can last a whole match, and 18 of 93 falls without a parasol did no damage. The tests report this as a known bug.
- One screen only. Playing from different devices would need a server.
- Sound and touch had not been tried on a real phone when these notes were written, only at phone size in a desktop browser.
- Difficulty and prices are first guesses.
- `cover.jpg` is a screenshot, so it doesn't update when the game changes.

## Ideas

- Teams
- Online play between devices
- More weapons and different beaches

## Change log

- **2026-12-22:** First version.
- **2026-12-24:** Moved into its own folder. Added these notes. Moved the menu picture out of the menu page into `cover.jpg`; the picture is the same. Added automated tests in `tests/`; the game itself didn't change.
