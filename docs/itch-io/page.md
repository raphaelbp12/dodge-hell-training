# The itch.io page

The game is published at https://gaguera.itch.io/dodge-hell-training (itch.io user `gaguera`). This file records how the page is deployed and configured, and what code must respect because itch.io runs the game inside an iframe. The page's settings live on itch.io, not in this repository: a setting changed on the site after 2026-12-14 may not be reflected here.

## Deployment

- `.github/workflows/pages.yml` deploys GitHub Pages and itch.io on every push to `main` (and on a manual run on `main`). Job order: `deploy` (Pages), then `deploy-itch`, which also needs `build-itch`.
- `build-itch` runs `npm run build -- --base ./ --outDir dist-itch` and uploads it as the `itch-build` artifact. The relative base is required: itch.io serves the files from a changing path on `html-classic.itch.zone`, so the Pages build's absolute `/dodge-hell-training/` base would break every asset URL.
- `deploy-itch` holds the key and runs no project code. It downloads the artifact, installs butler 15.32.0 (pinned, SHA-256 checked) and runs `butler push dist-itch gaguera/dodge-hell-training:html5 --userversion <short sha>`.
- The key is the `BUTLER_API_KEY` secret of the `itch-io` GitHub environment, which only `main` may deploy to. There is no repository-level copy. An itch.io API key has full access to the account: never move it back to a repository secret or print it.
- Each push replaces the file in the `html5` channel. The upload is marked "This file will be played in the browser" on itch.io; that mark and the embed settings survive later pushes.
- A local itch build for testing: from `app/`, `npm run build -- --base ./ --outDir dist-itch.local`, then zip the folder's contents with `index.html` at the zip root (`*.local` is git-ignored).

## Page settings (set 2026-12-14)

| Setting | Value |
| --- | --- |
| Kind of project | HTML |
| Pricing | No payments (the game uses Realm of the Mad God content; see the disclaimer in the description) |
| Viewport | 1280 × 720 |
| Embed mode | Click to launch in fullscreen (set 2026-12-15): "Run game" opens the frame in a window-sized overlay, not monitor fullscreen |
| Mobile friendly | Off: the game needs a keyboard |
| Automatically start on page load | Off: clicking "Run game" gives the frame keyboard focus |
| Fullscreen button | On |
| Enable scrollbars | Off, which makes the iframe `scrolling="no"`; `<main>` scrolls instead (see Constraints) |
| Genre | Action |
| Tags | bullet-hell, rotmg, realm-of-the-mad-god, boss-battle, top-down, arcade, difficult, 2d, singleplayer, fangame |
| Theme colours | background `#15111B`, inner column `#1E1A26`, text `#EFE6D8`, link `#F2A91E`, button `#E5482F` (from `app/src/game/config/palette.ts`) |

## Description

- The page description is [`description.html`](description.html). itch.io has no API for it: a person opens the file in a browser, selects all, copies and pastes it into the itch.io description editor, then puts the GIF back at the top.
- Update `description.html` in the same change as anything that alters what a player sees or does: bosses, modes, Challenge rules, controls, features, the Discord invite. After the change is merged, tell the user to paste the new description into the page, because the deploy does not touch it.
- Its wording follows the game's own labels (tab and button names, goal texts in `app/src/ui/challenge/goal.ts`); keep them in step when those labels change.

## Media

The cover (630 × 500), banner (960 × 240), GIFs and screenshots are not in the repository; the user keeps them locally. They were captured from the bot replays (`docs/bot.md`, "Replay files for the app's Load replay") played in the itch build with Playwright on a paused clock, one screenshot per frame. A GIF must stay under itch.io's 3 MB limit: 480 px wide, about 5 s, 256 colours. Fewer colours drop rare ones such as the green health bar and tint the whole GIF yellow.

## Constraints of the iframe

Read from the live page's iframe tag on 2026-12-14: no `sandbox` attribute, `allowfullscreen`, `scrolling="no"`, and `allow="autoplay; fullscreen *; …; web-share"` without `clipboard-write`.

- **Links:** a link that navigates in place replaces the game inside the frame (GitHub refuses to load in a frame). Every link that leaves the game opens a new tab with `target="_blank" rel="noopener noreferrer"`, as in `app/src/ui/Footer.tsx` and `app/src/ui/DiscordLink.tsx`.
- **Scrolling:** the frame's document never scrolls (`scrolling="no"`), and fullscreen shows only `<main>`. So `<main>` (`.shell` in `app/src/App.module.css`) is the scroll container: `height: 100svh; overflow-y: auto`. Never move the page's scroll back to the document; `app/tests/itch-frame.spec.ts` checks the Home footer can be scrolled into view inside a `scrolling="no"` frame ([issue #162](https://github.com/raphaelbp12/dodge-hell-training/issues/162)).
- **Clipboard:** `navigator.clipboard.writeText` fails inside the frame. Only the video tagger uses it.
- **Storage:** every itch.io game shares the `html-classic.itch.zone` origin, so every localStorage key starts with `dodge-hell-training.`. Browsers may partition or clear storage in a third-party frame (Safari), so saves can be lost there.
- **Paths and URLs:** asset paths must stay relative to `index.html`. Query parameters on the itch.io page are not passed into the frame, so `?encounter=` and `?seed=` links work only on GitHub Pages.
- **Allowed:** downloads (replay export), popups, fullscreen and file inputs (Load replay) work.
