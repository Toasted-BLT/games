# Sundown Swoop: working notes

## What it is

A one-button arcade game for one player. A bird rides rolling hills: hold to dive, let go to soar. It leaves at sunrise and must reach the nest at the end of the route before sunset, or the game ends. The owner asked for a game inspired by Tiny Wings. The genre and the hold-to-dive idea are the inspiration; the name, birds, art, routes, power-ups, clock, sound and code are original.

Play it at https://toasted-blt.github.io/games/sundown-swoop/

## How it is built

Everything is in `index.html`: styles, page, then one script. Apart from `cover.jpg`, the menu picture, there are no image or sound files. The art is drawn on a canvas and the sounds and music are generated. Only the two fonts load from outside (Google Fonts: Caprasimo and Alegreya Sans), with fallbacks.

The script is divided by comment headings:

| Section | What it holds |
|---|---|
| numbers to tune | Gravity, drag, volley bonus, `POWERS`, and `ROUTES` with their colours |
| sound | `pluck`, `puff`, and `music`, which speeds up as volleys are chained |
| the birds | `wing` (the jointed wing), `BIRDS` (the seven models), Nugget's `helmet`, `animate` (chooses the pose) |
| the hills | `buildRoute`, `ground` (height at a point), `slope` |
| the flight | `gravity` and `wobble` (Planet Wobble only), `step` (all the physics), `grab`, `volley`, `pilot`, `roost`, `nightfall`, `finish` |
| drawing the world | Camera, sky, hills, crops, trees, Planet Wobble's own scenery (its own heading), the bird, and the day ticket at the top |
| the shadow and the leaderboard | `rivalAt` and `shadow` (the fastest flight, replayed), `lead` (seconds ahead or behind), `post` and `showBoard` |
| menu, controls | Choosing, mouse, touch and keyboard |

The physics runs in fixed steps of 1/120 second. `state` says what is happening: menu, fly, home (gliding into the nest), night (sunset came first) or done.

A **perfect volley** needs all of these: the bird was in the air, the player dived, it landed on a downhill nearly in line with the slope (`CLEAN`), and it then left the ground from the next uphill. The bonus is added as it takes off. A bad landing, or rolling over a crest without taking off, ends the run of volleys.

**Taking off:** diving stores up a spring (`charge`). When the player lets go, the bird kicks off the next uphill at its steepest part, or straight away if they let go after that. Without this, only a fast bird could leave the ground.

**Weather** is on Whistling Ridge, Puddle Fen and Thunder Tops. It comes in stretches (`zones`) with calm gaps:

| Weather | What it does | What the player should do |
|---|---|---|
| Headwind | Slows open wings, much less near the ground | Hold to tuck in |
| Wind behind you | Pushes open wings along | Let go and stay up |
| Rain | Soaks the wings, so the bird is heavier and springs less | Fly a perfect volley to shake dry |
| Puddles, in rain | Drag hard on a diving bird | Let go before the puddle and skim it |
| Thunderclouds | Take away most of the speed, and the dive for a moment | Dive sooner to pass under, or go over |

The cloud cushion protects from all of it, but one thundercloud uses it up. The day ticket shows the coming weather as coloured stretches.

**Planet Wobble** is the space route (`space: true` in `ROUTES`). It has no weather. In its place:

| Thing | What it does | What the player should do |
|---|---|---|
| Gravity + (pink weight) | Doubles gravity for 4.5 seconds | Dive: downhill is very fast |
| Gravity − (blue balloon) | About a third of the gravity for 4.5 seconds | Let go and float |
| Floating cows | Bounce the bird upward, once each | Aim for them, or enjoy the surprise |
| Flying saucers | The beam pulls up open wings | Let go for a lift, or dive to slip out |

Heavy bubbles hang mostly over the crests and light ones lie mostly in the dips, so taking both in turn works like a slingshot. `pull` is what gravity is multiplied by, and is exactly 1 on every other route. `feel` is only for show: a wobbly spring that swells the bird like a balloon, squashes it like a pancake, lifts or flattens the scenery and bends the music. Cherries are drawn as moon cheese there but count the same.

**Nugget** the space chicken has `only: 'wobble'`. Nugget is the only bird that can fly Planet Wobble, and flies nowhere else (`allowed`). Going there brings in Nugget; leaving brings back the bird used before (`choose`).

**The menu is two screens** (`screen`): first the route, each with a small picture drawn from its own colours (`views`), then the bird, with the leaderboard and shadow for that route. Birds that can't fly the chosen route are greyed out.

Each bird model is drawn facing right around the middle of its body. The wings have a shoulder and a wrist worked out in three dimensions and then flattened, so flapping, gliding and the tucked dive are all the same wing at different angles.

**Leaderboard:** `board.js` answers three questions (`load`, `send`, `rename`; described above `online` in `index.html`). The scores are in a Supabase database that belongs to these games only; `source/leaderboard.sql` is everything in it. The browser can only call three functions there. Each flight sent is checked (possible speeds, the finish reached, the clock adding up, no more sun bonus than the route holds), and only a player's best per route is kept. If `board.js` is missing or fails, the game plays as normal. The tests use made-up rivals from `tests/lib/pretend-board.js`.

To take someone off the board, set `hidden` to true in `private.players`.

**Shadow:** every flight is recorded as the bird's position, dive and clock ten times a second (`track`). Positions are kept, not button presses, because browsers round sums slightly differently and a replay from presses could drift off course.

## Where to change things

| To change | Look for |
|---|---|
| How floaty or heavy flight feels | `G_SOAR` and `G_DIVE` |
| How hard the bird springs off an uphill | `SPRING` |
| Speed kept after a clumsy landing | `KEEP` |
| How a bird flies | `TRAITS`. Its menu sentence is `about` in `BIRDS` |
| The bars in the menu | `RATINGS` |
| Weather strength | `WEATHER` (`push`), `TUCKED`, `SOAK`, `DRY`, `HEAVY`, `SPLASH`, `ZAP` |
| Which weather a route has | `weather` and `puddles` in `ROUTES` |
| How long weather lasts, and where clouds hang | `buildWeather` |
| Strength and length of the gravity bubbles, and what is said | `light` and `heavy` in `POWERS`; `heft` in `TRAITS` for one bird |
| Where bubbles, cows and saucers go | `buildSpace` |
| How bouncy cows are, and the saucer's beam | `COW`, `BEAM` |
| The first hills | `START` and the first loop in `buildRoute` |
| Reward for a perfect volley | `VOLLEY` |
| How strict a perfect landing is | `CLEAN`. Lower is easier |
| Length of the day, route length, hill size and steepness | `ROUTES` |
| Time added by a sundrop | `grab`: the 6 |
| Cherries needed for a second of daylight | `CHERRIES_PER_SECOND` |
| How often power-ups and cherries appear | `buildRoute` |
| Time left needed for two or three suns | `sunsFor` |
| Sky colours through the day | `EARTH_SKY`, `SPACE_SKY` |

To add a bird: add an entry to `TRAITS`, and one to `BIRDS` with an `about` sentence, wing sizes and colours, a `back` (tail and legs) and a `body`. It appears in the menu by itself. `only` keeps a bird to one route. The database has its own list of birds.

## Decisions

- **Letting go always gets you airborne.** On the first version the owner spent the first three or four hills on the ground. The spring, a high first hilltop, three even opening hills and softer clumsy landings fix that. `opening.mjs` guards it.
- **Weather changes when to hold, not just how hard it is.** The owner found the first routes easy and asked for more to think about, not an earlier sunset. Each kind of weather has a right answer using the one button. `balance.mjs` checks that reacting beats ignoring it.
- **Planet Wobble is meant to be silly.** The owner asked for a space level with gravity power-ups that is "really weird and an absolute funny blast". Jokes come first there, and the day is generous.
- **Nugget and Planet Wobble belong only to each other.** The owner asked for this in both directions. The database checks it too.
- **Nugget has full marks for everything** and is far faster than any other bird. The owner asked for "wicked fast" and "fly high". It is fair because nobody else can fly there. The route is about two and a half times as long as the others to match, and the view zooms out further. The leaderboard's speed check has its own, higher limits for this route.
- **Choose the route first, then the bird.** With seven of each on one screen the menu was cluttered, so the owner asked for it to be split.
- **Gravity bubbles are kept out of the other routes** (`space: true` in `POWERS`), because adding them to the shuffle would move every power-up and make old scores unfair. `wobble.mjs` checks the older routes against a fingerprint.
- **Far above Planet Wobble gravity returns,** so a floating bird can't drift off for ages.
- **The first three routes stay calm,** so beginners can learn and old best times stay fair. Weather has its own random numbers, so changing it never moves the hills.
- **A puddle can't slow a bird below 320,** so nobody ends up crawling again.
- **Thunderclouds show a badge at the edge of the screen before they appear,** because a phone can't show far enough ahead at full speed.
- **Each bird flies differently, and none is best at everything.** The birds first only looked different; the owner then asked for variety with balance. Each has one route that suits it: Mabel Barley Downs, Florence Violet Steps (Mango matches Florence there), Mango Copper Coast, Gus Whistling Ridge, Biscuit Puddle Fen, Pip Thunder Tops. Every bird can still win every route. Nugget is outside this comparison.
- **Traits were set by measuring, not guessing.** Some surprises: easy landings and low drag are very strong, while extra height or spring alone costs time. After changing a trait, run `birds.mjs`.
- **The menu bars are worked out from the traits** (`RATINGS`), so they can't go out of date. The players aren't told which route suits which bird; finding out is part of the fun.
- **The leaderboard time is the daylight used,** so sundrops and cherries take time off. The owner asked for the sun power-up to count.
- **The leaderboard is open to everyone, without accounts.** The owner chose this over a friends-only link. Names are 2 to 12 characters, unique, and checked against a list of blocked words.
- **The shadow flies its real path, but "ahead" and "behind" compare the clocks.** So a bird that has just taken a sundrop can be ahead while flying behind.
- **The shadow is off until switched on,** and never touches power-ups or weather.
- **The hills are the same every time.** Each route has a fixed `seed`, so players can learn it and best times are fair. Changing the seed or the order of random calls in `buildRoute` changes the route.
- **The sun in the sky is the clock.** The ticket at the top shows the same thing: if the bird is ahead of the sun, it is on time.
- **Cherries and sundrops give daylight, not points,** so everything collected helps with the one goal.
- **A bird never stops or goes backwards.** A missed valley costs time, not the game.
- **All routes are open from the start,** so nobody is stuck behind one they can't finish.
- **The bird is drawn larger when the view zooms out,** so it can still be seen on a phone.
- **Hints show until eight perfect volleys have been flown,** then never again.
- **With reduced motion on,** the flight behind the menu, screen shake, speed trail and most sparks are off, and nothing on Planet Wobble spins, sways or hops.

## Saved data

In localStorage: `sds-save`, holding the bird, route, sound choice, volleys flown (for the hints), leaderboard `name`, `shadow` on or off, `usual` (the bird to go back to after Nugget), and the best result for each route with the bird that flew it (results from before the birds differed have no bird). `sds-key` is a random secret that marks this browser as the owner of its leaderboard name. Keep both names and the route and bird ids, or convert old saves.

## How to test

1. Open `index.html`, choose a route, then a bird, and press **Fly**.
2. Hold on a downhill, let go on the uphill, and look for "Perfect volley".
3. Finish a route, and let the sun set on another.
4. Check at phone width.

### Automated tests

These need Node.js and Playwright with its Chromium browser. Run them from the `games` folder.

| Command | What it does |
|---|---|
| `node tests/run.mjs sundown-swoop` | Runs all six below, in about a minute |
| `node sundown-swoop/tests/balance.mjs` | Six kinds of computer player fly every route with an ordinary bird. Skilled ones must win; never diving and always holding must lose. Then many flights with and without reacting to the weather |
| `node sundown-swoop/tests/birds.mjs` | Every bird flies every route many times, skilled and clumsy. No bird may dominate, and what the menu says about them must be true |
| `node sundown-swoop/tests/board.mjs` | The leaderboard, names and the shadow at three screen sizes |
| `node sundown-swoop/tests/opening.mjs` | A clumsy beginner flies the first hills 30 times per route, and must be in the air more than half the time |
| `node sundown-swoop/tests/play.mjs` | The two menu screens, the birds, mouse, keyboard, touch, power-ups, volleys, pausing, winning, losing and saving |
| `node sundown-swoop/tests/wobble.mjs` | Planet Wobble: gravity, cows, saucers, Nugget's rules and speed, flights within the leaderboard's limits, `leaderboard.sql` matching the route, and the older routes unmoved |

The tests load a copy of the page with one extra line that lets them look inside (`tests/lib/open.mjs`). `index.html` itself has nothing added for testing.

## Known limits

- **After changing a route, bird or the physics,** update `private.sundown_routes` and consider clearing the old flights, which may no longer be possible or fair.
- Someone technical could still fake a believable flight. The checks only stop impossible ones.
- A leaderboard name can't be moved to another browser or device.
- The free database pauses after about a week with little use, until the owner resumes it.
- On rainy routes a clumsy player does much better with Biscuit than with any other bird.
- The day lengths and the birds' balance were set using computer players. Real people may find them too easy or too hard.
- Sound, touch and smoothness had not been tried on a real phone when these notes were written, only at phone size in a desktop browser.
- `cover.jpg` is a screenshot, so it doesn't update when the game changes.

## Ideas

- Snow or fog
- A new route each day

## Change log

- **2026-12-24:** First version.
- **2026-12-24:** Easier to get flying: letting go on an uphill springs the bird off it, the first hills are faster and even, clumsy landings cost less speed, and the hints come a little earlier. Days are slightly shorter to match.
- **2026-12-24:** Added three routes with weather: Whistling Ridge (wind), Puddle Fen (rain and puddles) and Thunder Tops (storms).
- **2026-12-26:** Gave each bird its own strengths and weaknesses, shown as bars in the menu. Best times now remember the bird.
- **2026-12-27:** The menu shows a route's best time under its description instead of in place of it.
- **2026-12-28:** Added a leaderboard for each route, and the shadow of the fastest flight to race.
- **2026-12-28:** Added Planet Wobble, a silly space route with gravity bubbles, floating cows and flying saucers, and Nugget the space chicken, the only bird that flies there. The menu now asks for the route first and then the bird.
