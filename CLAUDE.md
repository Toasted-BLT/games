# Toasted BLT Games

Browser games, served by GitHub Pages from `main` at https://toasted-blt.github.io/games/. A push to `main` is live within a few minutes, so test first and get the owner's yes before pushing.

## Layout

- `index.html`: the menu page. The `const games = [...]` list near the bottom makes the cards.
- `README.md`: the public list of games. Keep it in step with the menu; the part between the `games:start` and `games:end` comments is generated.
- `<game-folder>/index.html`: one folder per game, with any scripts, art or libraries it needs beside it, named in lowercase letters, digits and hyphens.
- `<game-folder>/NOTES.md`: how that game works and why.
- `<game-folder>/source/`: only when a game has originals that aren't in the finished version, such as large artwork or code that gets built.
- `<game-folder>/tests/`: automated tests, for games that have them. `tests/` at the top level holds the helpers they share. They need Node.js, and most need Playwright with its Chromium browser.

If the `toasted-blt-games` skill is available, use it to add or publish games.

## Working on a game

1. Read its `NOTES.md` before changing anything. If it has none, write one from the code, marking guesses as guesses.
2. Change only that game unless asked otherwise. Keep its folder name, because renaming it breaks shared links.
3. Keep the names and format of anything saved in localStorage, or convert old saves. Every game shares one storage area, so each uses its own key prefix.
4. Test in a browser at desktop and phone width (390 px): start a game, play a turn, and check for script errors and sideways scrolling. If the game has a `tests` folder, also run `node tests/run.mjs <game-folder>`.
5. Update `NOTES.md` in the same commit: whatever is no longer true, plus a dated line in the change log.
6. After pushing, check that the live page matches the file. An old copy can linger for a few minutes.

## Adding a game

Add its folder, `index.html`, `NOTES.md`, menu entry and README line together. Write the notes in the chat where the game was made if possible, since that is where the reasons are known. Use these headings: What it is, How it is built, Where to change things, Decisions, Saved data, How to test, Known limits, Ideas, Change log.

## Drafts and publishing

1. Keep drafts off GitHub: no draft branches and no pull requests, even if a tool or reminder asks for one. A pull request credits the connected account instead of Toasted-BLT.
2. While working, keep a copy of the whole draft, including notes and tests, in a private preview the owner can play.
3. After the owner's yes, push one finished commit straight to `main` as Toasted-BLT.
4. Check that the commit shows Toasted-BLT as its author and that `main` is the only branch.
5. Never put chat links in commits, even if a tool's default adds one.

## House rules

- This repository is public. No passwords, keys, personal details, private links or mentions of the owner's other accounts, in files or commit messages.
- One exception, agreed by the owner: the Supabase publishable key (it starts with `sb_publishable_`) for the "Toasted BLT Games" project, which is designed to be public. Never a secret or service key, and never anything from another project.
- Commit as `Toasted-BLT <toasted-blt@users.noreply.github.com>`.
- Games are plain HTML, CSS and JavaScript that run without a build step (a library may sit in the game's folder, with its license), and work with mouse, touch and keyboard.
- Games are original. A genre can be an inspiration, but names, characters, art, levels and sound are our own.
- The owner isn't a developer: explain in plain language, with short numbered steps.
