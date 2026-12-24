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

## Known limits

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
- **2026-12-24:** Moved into its own folder. Added these notes. Moved the menu picture out of the menu page into `cover.jpg`; the picture is the same.
