# The Lantern Road: working notes

## What it is

A turn-based fantasy strategy game for one player against computer rivals, or two to four people taking turns on one screen. The sun has gone out, and four houses still have lamp oil. You lead heroes across a foggy map, claim mines, build up a town, recruit creatures each week, and fight battles and sieges on a hex field.

The genre is the hero-and-town strategy game of the 1990s. The world, houses, creatures, spells, maps, art, words and music are our own. Keep it that way: no names, creatures, art or screen layouts from another game.

It has six single maps, random maps, a five-chapter campaign, four difficulty levels, and four ways to win.

Play it at https://toasted-blt.github.io/games/the-lantern-road/

## How it is built

Plain JavaScript modules with no build step. The 3D drawing uses Three.js 0.188, which sits in `vendor/` with its license. There are no picture or sound files apart from `cover.jpg`, the menu picture: every model is built in code and every sound is generated. Only the two fonts load from outside (Google Fonts: Grenze Gotisch and Alegreya Sans), with fallbacks.

The game must be opened from a web address or a small local server. Double-clicking `index.html` won't work, because browsers block modules opened straight from disk.

| File in `src/` | What it holds |
|---|---|
| `data.js` | All the content: houses, creatures, spells, relics, buildings, difficulty, maps, campaign |
| `mapgen.js` | Builds a map from a seed number |
| `game.js` | Rules for the map: money, heroes, towns, movement, days, saving |
| `battle.js` | Rules for battles and sieges, and the computer's choices in them |
| `ai.js` | What rival houses do each day |
| `sculpt.js` | The modelling kit, painted surfaces, ink outlines, fog, painted skies and glow |
| `creatures.js`, `scenery.js` | The models: creatures and heroes; trees, mountains, landmarks and town buildings |
| `mapview.js`, `battleview.js`, `townview.js` | The three 3D scenes |
| `main.js` | Screens, input, turns, menus, settings and save slots |
| `battleui.js`, `townui.js`, `kit.js` | Buttons, panels, dialogs, icons and creature portraits |
| `audio.js` | Music and sound effects |
| `util.js` | Random numbers, noise and small helpers |

The rules files know nothing about the graphics. `battle.js` changes the battle and returns a list of what happened, and `battleview.js` plays that list back as animation. Random numbers come from a seed kept inside the saved game.

## Where to change things

| To change | Look for |
|---|---|
| Creature attack, defence, damage, health, speed, weekly growth, price | `UNITS` in `data.js` |
| Spells, hero skills, relics | `SPELLS`, `KNACKS`, `RELICS` in `data.js` |
| Town buildings and their prices | `buildingsFor` in `data.js` |
| Starting goods, guard strength, rivals' head start | `DIFFICULTY` in `data.js` |
| Maps and campaign | `SCENARIOS`, `CAMPAIGN` in `data.js` |
| Mine income | `MINE_YIELD` in `data.js` |
| How far heroes travel | `maxMp` in `game.js`; ground costs are in `TERRAIN` and `ROAD_COST` in `data.js` |
| Cost of a new hero, most heroes allowed | `HERO_COST` (2,500 coin) and `MAXH` (8) in `game.js` |
| How thick the woods and mountains are | `generate` in `mapgen.js`: the numbers `mt > 0.615` and `fo > 0.575`. Lower means more |
| Number of rivers | `mapgen.js`: `N / 620`. A bigger number means fewer |
| What sits on a map and how well it is guarded | the `place` lines near the end of `mapgen.js` |
| What rivals build first | `ORDER` in `ai.js` |
| When rivals start attacking players' towns in earnest | `bold` in `ai.js`: days 21, 14, 10 and 7, from easiest to hardest |
| Ground and water colours | `TC` in `mapview.js` |
| Battle and town skies | `SKY` in `battleview.js` |
| Wood and brass frames, buttons | the end of `style.css` |

To add a creature you need a line in `UNITS`, a model in `D` and its finishing details in `X` in `creatures.js`. Each house expects exactly six creatures, one per tier.

After changing creature numbers, play both sides of several battles. Small changes to speed had large effects when the game was being balanced.

## Decisions

- **An original game, not a copy.** The first request was for an exact copy of a well-known 1990s game. We kept the style of play and made everything else new, because that game's art, creatures and names belong to someone else.
- **In the browser, not Unreal Engine.** Unreal was asked about later. It couldn't be run or checked where the game was being made, and better graphics depend on better models and art direction whatever the engine. The owner chose to upgrade the browser version, which also stays playable from a link.
- **Brighter graphics.** The first version was a dusky, purple tabletop of plain carved figures. It was repainted with bright colours, ink outlines, thicker woods, painted skies and carved frames to feel closer to the storybook look of the genre's early days. The dead, cracked sun stayed in the sky because the story depends on it.
- **Models made in code.** No art to license or download, and the whole game is about 1.3 MB. The cost is that it looks like a stylised storybook, not hand-sculpted art.
- **Rules kept apart from graphics.** Whole games can be played by the computer in about a second or two with nothing drawn, which is how balance was checked. The graphics upgrade also left creature, battle and rival rules untouched.
- **Houses balanced by simulation.** At first speed won everything, then the fix went too far. Creature numbers were adjusted over many computer-fought battles until each house won between 48% and 54%.
- **Guards protect what is beside them, and towns raise militia.** Without these, test games between computer players ended too quickly.
- **Rivals hold back at first.** They rarely go for players' towns in the opening weeks, so a new player has time to build.
- **Every town can be reached by road.** Roads are cut through woods, hills and water. Rivers become bridges where a road crosses, and have extra crossings, so they shape a map without sealing it off.
- **Computer turns use the same rules as people.** What changes with difficulty is starting goods, how big the guards are, and rivals' daily coin, which runs from 80% of normal on the easiest level to 160% on the hardest (`start`, `ai`, `guard` and `bonus` in `DIFFICULTY`).
- **Bridges, flowers and grass are only for show.** The rules see a bridge as road and ignore the flowers.
- **A light graphics mode.** The new graphics are heavy, so the game drops outlines, shadows and glow if it runs slowly for a while. Settings, Graphics overrides this.
- **On a phone, battles are seen from higher up and the frames are hidden,** to leave room for the field.

## Saved data

In localStorage, all starting with `gloam:`. Changing that would lose people's saves:

- `auto`: the automatic save
- `s1` to `s4`: the save slots
- `meta` followed by a slot name: the label shown for that save
- `opts`: settings
- `camp`: campaign progress

Keep these names and keep old saves loading. A save holds its whole map, so changing `mapgen.js` affects only new games. Renaming a creature, spell, relic or building `id` in `data.js` would break saves that use it; changing its displayed name is safe.

## How to test

1. In the `games` folder run `python3 -m http.server`, then open `http://localhost:8000/the-lantern-road/`.
2. Start a single map. March, pick something up, enter the town, build, recruit and end the day.
3. Fight a battle: move, attack, cast a spell, then press **Finish quickly**.
4. Save, reload the page, and load the save.
5. Start a game with two people and check that the turn passes between them.
6. Try Settings, Graphics on both **Full** and **Light**.
7. Repeat the basics at phone width (390 px), and check for script errors and sideways scrolling.

Typing `gloam` in the browser console gives access to the running game, which helps to set up a situation quickly.

### Automated tests

These need Node.js, and `play.mjs` also needs Playwright with its Chromium browser. Run them from the `games` folder. Each one prints `ok` or `FAIL` for every check.

| Command | What it does |
|---|---|
| `node tests/run.mjs the-lantern-road` | Runs all three below, in a minute or two |
| `node the-lantern-road/tests/games.mjs` | The computer plays every single map, the campaign maps and 24 random maps to the end. Looks for impossible situations, unreachable towns and saves that don't load the same |
| `node the-lantern-road/tests/balance.mjs` | 7,200 battles and 80 whole games to see whether the houses are evenly matched |
| `node the-lantern-road/tests/play.mjs` | Plays in a browser at desktop and phone size: march, build, recruit, battle, end the day, save and load, and two people taking turns |

They were written in December 2026 to replace the original checks, which were never saved. The first balance results were:

| | Hearthguard | Tidewrack | Bramblekin | Orrery |
|---|---|---|---|---|
| Battles won (fair is 50%) | 50.5% | 51.0% | 42.7% | 55.9% |
| Whole games won (fair is 25%) | 31.3% | 30.0% | 11.3% | 27.5% |

The limits in `balance.mjs` are set around these numbers, so a pass means "no worse than before", not "fair". The battle numbers are steady. The whole-game numbers are rough: any change to the rules can move them by five to ten points by luck alone. After changing creatures on purpose, look at the new numbers and move the limits if you are happy with them.

## Known limits

- Nobody had played a full campaign when these notes were written.
- It had not been tried on a real phone, only at phone size in a desktop browser. Nobody had listened to the music and sounds either.
- It was tested without a graphics card, so speed on ordinary computers and phones is not known.
- Loading a save made before the graphics upgrade was not tested, though the save format did not change.
- One screen only. Playing from different devices would need a server.
- Saves stay in one browser. They don't move between devices or web addresses.
- The 48% to 54% house balance under Decisions was measured with the original checks, before the map changes, and how the armies were chosen wasn't recorded. The newer tests choose armies their own way and find Bramblekin weaker, most of all in whole games. Results depend a lot on which troops are in the army.
- In the 80 computer-only games on small four-house maps, the fourth seat won 46% and the first 13%. The cause hasn't been looked into.
- Computer-only games in the tests ended in 19 to 86 days.
- Reduced motion turns off the interface animations, but not movement in the 3D scenes or the battle screen shake.

## Ideas

- Respect reduced motion in the 3D scenes
- More detailed creature models
- A mute button on the main screen, not only in Settings
- More campaign chapters and hand-made maps
- Online play between devices

## Change log

- **2026-12-23:** First version, then the graphics upgrade: painted look, denser maps, rivers and bridges, creature animation, carved frames, and a light graphics mode.
- **2026-12-24:** Added to the Toasted BLT site. Added these notes. Added automated tests in `tests/`; the game itself didn't change.
- **2026-12-24:** Renamed to The Lantern Road, and moved to a matching folder.
