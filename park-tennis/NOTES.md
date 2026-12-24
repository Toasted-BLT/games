# Park Tennis: working notes

## What it is

A one-on-one cartoon tennis game on a sunny court in a tree-filled park. Make a player (gender, outfit, hair, hair colour, skin tone, name), then play the computer on Easy, Medium or Hard, or a friend in split screen on one keyboard. Run to the ball, point at a spot on the far court, and time the swing.

The inspiration is the friendly look of living-room console sports games. The characters, park, art, sounds and code are our own.

Play it at https://toasted-blt.github.io/games/park-tennis/

## How it is built

Plain scripts with no build step. The 3D drawing uses Three.js 0.160 (`three.min.js`, MIT licence). Apart from `cover.jpg`, the menu picture, there are no image or sound files: models are built in code, textures are painted on small canvases and sounds are generated. Only the font loads from outside (Google Fonts: M PLUS Rounded 1c), with fallbacks. Double-clicking `index.html` works, so no server is needed.

| File | What it holds |
|---|---|
| `index.html` | Styles, menus, scoreboard and pause screen. Loads the scripts in the order below |
| `three.min.js` | The 3D library. Don't edit |
| `three-LICENSE.txt` | The 3D library's licence. Keep it beside the library |
| `world.js` | The park: light, sky, court, net, hedge, trees, benches, clouds, kite. Also `COURT`, the court measurements |
| `character.js` | The players and crowd: looks, body, face, hair, racket and animation |
| `game.js` | Everything else: saving, sound, ball, scoring, serving, strokes, computer player, input, cameras, menus |

Useful to know before changing `game.js`:

- Distances are in metres and times in seconds. The net is at `z = 0`. Player 1 (`players[0]`) is on the positive `z` side and player 2 on the negative side. Each player's `s` (1 or -1) flips directions, so the same code serves both ends.
- The game runs in fixed steps of 1/120 second (`step`). `g.state` says what is happening: walk, ready, toss, rally, fault or point. `g.screen` says which screen is up: title, setup, play or end.
- `stepBall` moves the ball. `predict` and `plan` run it ahead on a copy to find when the ball will reach a player and where to stand. The yellow spot, the timing ring and the computer player all rely on these.
- `launch` works out the flight that lands the ball on the target, raising the arc until it clears the net.
- Forehand or backhand isn't a button. `tapSwing` picks it from the side the ball is on.
- The match behind the title screen is the real game with two computer players and `g.demo` on.

## Where to change things

| To change | Look for |
|---|---|
| Computer skill | `LEVELS` in `game.js`: `spd` running speed, `pow` shot power, `react` delay in seconds, `perfect` and `bad` chance of a perfect or mistimed shot, `edge` how often it aims away from you, `err` chance of a plain mistake |
| How forgiving the swing is | `tapSwing`, the line starting `const q = lead`: perfect is 0.07 to 0.24 seconds before contact, good is 0.02 to 0.38. The green ring uses the same numbers in `markers`, so change both |
| How far a mistimed shot strays | `contact`: `e` (spread) and `pull` (sideways) |
| Shot speed | `contact`: `perfect: 25.5, good: 19, early: 15, late: 15` |
| Serve toss | `toss`: `vy: 5.25`. The best moment to hit is 0.54 seconds, used in `strike` and `serveHit`. The ring in `markers` and the computer in `runCpu` use 0.47, to allow for the swing. Change them together |
| Serve speed and accuracy | `serveHit` |
| Running speed | `5.9`, in both `onHit` and `step` |
| How far a player can reach | `REACH` |
| Games in a match | the `games` buttons in `index.html` |
| Computer names | `NAMES` |
| Outfits, skin tones, hair colours, hairstyles | `OUTFITS`, `SKINS`, `HAIR_COLORS`, `HAIRS` in `character.js` |
| Swing and celebration poses | `POSES` in `character.js` |
| Trees near the court, court colours, sunlight | the `tree(...)` list, `courtTex` and `sun` in `world.js` |

To add an outfit, add a line to the end of `OUTFITS`. To add a hairstyle, add its name to the end of a list in `HAIRS` and its shape under "Hair" in `character.js`. Add at the end, because saved players store positions in these lists.

## Decisions

What the owner asked for:

- **One-on-one, cartoon, outdoors:** a sunny park with trees.
- **Simple character selection:** gender, style and a name.
- **Simple shots:** move around the court, forehand and backhand, and a way to aim.

Choices made while building it:

- **"1v1" covers both the computer and a friend.** The request didn't say which, so the game has both. Two players get split screen so that each sees the court from behind their own player.
- **Real 3D.** It suits the look asked for, and a view from behind the player makes it easier to judge the ball and aim.
- **The player does the running.** Some console tennis games move the character for you, but moving around the court was part of the request. There is some help: a short slide toward the ball during a swing, and a slow shuffle while aiming with a held key.
- **Aim is a target on the far court.** You see exactly where a good shot will land. The mouse points at it; keyboard and touch steer it.
- **On a keyboard, hold to aim and let go to swing.** The same keys run and aim, so holding the swing key switches them over. It also means two people can share a keyboard.
- **Forehand or backhand is automatic.** It keeps the controls to move, aim and swing.
- **Timing decides quality.** Perfect shots are fast and land on the target. Early and late ones are slower and drift sideways, so aiming near a line is a risk.
- **The yellow spot and the timing ring.** Depth is hard to judge on a flat screen, so the spot shows where to stand and the ring turns green when to swing.
- **The computer makes deliberate mistakes.** At first it hardly ever missed, and test rallies between computer players ran to hundreds of shots. `err` fixed that. Mistakes are more likely when it is rushed or facing a perfect shot.
- **Difficulty was tuned with an automated player.** The first version was far too easy: the test player won 36 points to 1 on Medium. The timing window was narrowed, players were slowed a little and the computer was sharpened. Medium then proved too hard and was eased.
- **Easy is the default,** so a first match is winnable.
- **The serve toss was lowered.** The first one went higher than the racket could reach.
- **The character screen uses the real court and the real model,** so what you choose is what you play with.
- **Orange around a blue court.** It stands out from the green park, and the yellow ball shows up on both.
- **First to 1, 3 or 6 games, with no two-game lead and no tie-break,** to keep matches short. Points within a game follow normal tennis scoring, with deuce and advantage.
- **Players don't change ends,** so your view stays the same.

## Saved data

In localStorage, one entry named `park-tennis`: both players' looks and names, mode, computer skill, match length and sound. Matches in progress aren't saved. Keep the name and format, or convert old saves.

## How to test

1. Open `index.html`, choose a player and start a match.
2. Serve, then play a few points with the mouse, and again with the keyboard only.
3. Start a two-player match. Check that WASD with Space and the arrows with Enter each move the right player.
4. Play a 1-game match to the end and check the results screen, **Play again** and **Main menu**.
5. Pause with the button and with Escape, and turn the sound off and on.
6. Repeat the basics at phone width (390 px) with touch, and check for script errors and sideways scrolling.

Typing `parkTennis` in the browser console gives access to the running game. `parkTennis.step(1/120)` moves it on by one step, which is how whole matches were tested quickly.

### Automated tests

These need Node.js and Playwright with its Chromium browser. Run them from the `games` folder. Each one prints `ok` or `FAIL` for every check.

| Command | What it does |
|---|---|
| `node tests/run.mjs park-tennis` | Runs both below, in under a minute |
| `node park-tennis/tests/difficulty.mjs` | An automated player plays 12 matches at each level, to see how hard they are |
| `node park-tennis/tests/play.mjs` | Plays through the menus and controls: mouse, keyboard, touch, two players, pause, scoring, results and saved choices |

After changing `LEVELS` or the timing, run `difficulty.mjs`, because small changes had large effects. The automated player won 89% of points on Easy, 73% on Medium and 35% on Hard. If you change the difficulty on purpose, change `EXPECT` in that file to match.

The scripts were written in December 2026 to replace the original ones, which were never saved. The new player's reactions, timing and aim were set so that its results came out close to the old ones (84%, 67% and 34%, from two short matches per level). So it is good for spotting changes, but it doesn't show how hard the game is for people. It always knows the right place to run to, so people may find every level harder.

## Known limits

- No person's feedback on the difficulty had been recorded when these notes were written.
- Touch was only simulated, not tried on a real phone. Nobody had listened to the sounds.
- It was tested without a graphics card, so speed on ordinary computers and phones is not known. If it runs slowly, the game lowers its sharpness by itself.
- Two players need a keyboard. Playing from different devices would need a server.
- Rallies can still be long: up to 106 shots in the last tests.
- No aces came up in the test matches, so serves may be too easy to return.
- A person's rally shots always clear the net, so their mistakes go wide or long. Only the computer hits the net.
- Everyone is right-handed.
- Sound can only be turned off from the pause screen.
- Reduced motion stops the title screen camera and the message animations, but not the rest of the 3D scene.
- Three.js 0.160 is the last version with a file that loads as a plain script. A newer one would mean switching to modules, and then double-clicking `index.html` would no longer work.

## Ideas

- A mute button on the title screen
- Lobs and other shot types
- Stronger serves, so aces happen
- Left-handed players
- A tournament against a run of computer players
- Other parks, times of day or court surfaces
- Online play between devices

## Change log

- **2026-12-22:** First version.
- **2026-12-24:** Added automated tests in `tests/`; the game itself didn't change.
- **2026-12-24:** Added to the Toasted BLT site. Added these notes. Added the 3D library's licence file.
