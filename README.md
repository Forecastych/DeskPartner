<p align="center">
  <img src="docs/img/cat.svg" width="102" height="120" alt="A grey pixel cat">
  <img src="docs/img/penny/sit.png" width="66" height="48" alt="Penny the pixel rat">
</p>

<h1 align="center">DeskPartner</h1>

<p align="center">
  A pixel pet for the Windows desktop. Choose a cat or Penny the rat to keep you company along screen edges and window frames.
</p>

<p align="center">
  <a href="https://forecastych.github.io/DeskPartner/">Website</a> ·
  <a href="https://github.com/Forecastych/DeskPartner/releases/latest">Download</a> ·
  <a href="https://forecastych.itch.io/deskpartner">itch.io</a> ·
  <a href="README.ru.md">По-русски</a>
</p>

## Cats

- **Walks and naps** on the taskbar, screen edges and the frames of your windows. She never sits in the middle of the screen.
- **Eats** from a bowl you can drag anywhere, and gets hungry a couple of hours after a meal.
- **Sleeps** on her bed.
- **Sulks** if you annoy her, and remembers it.
- **Watches films** with you and hides during calls.
- **Hunts** a pixel mouse and a laser pointer: hold `Ctrl` on its own for a moment and the cursor turns into a red dot.
- **Plays with yarn** now and then.
- **Talks rarely**: a speech bubble every 10 to 30 minutes, with a fact, a "this day in history" note or a headline on the topics you picked.
- **Has a coat and a character**: grey tabby, ginger, black, tuxedo or calico. Each one sleeps, chats, plays and takes offence a little differently.
- **Grows up**: she starts as a kitten, becomes a teen after 15 days together and a grown cat after a month. Days count only while she is on screen with you. Once she is grown, you can pick any of the three looks in Settings.
- **Keeps you company while you focus**: pick "Focus for 25 minutes" in her menu or the tray, and she naps next to an hourglass without bothering you. The "Timer" slider right in the menu sets any length from 1 minute to 3 hours, and the last one is remembered. When time is up, she stretches and calls you for a break (a fifth of the focus time), with a laser game if you like.
- **Earns awards and outfits**: milestones like the first ten pets or ten kilometres of mouse travel unlock a bow, a bandana, a bell, a beanie and a crown. Pick what she wears in Stats.
- **Keeps a diary**: every evening a short entry about the day in her own words, in Stats. Save an entry as a PNG; program names are left out unless you choose to include them.
- **Makes cards for you**: in Stats → Cards, preview and save a portrait with her current coat and outfit, or a recap of a completed Monday–Sunday week. Missing diary days and unavailable older metrics are marked explicitly. Images stay on your computer until you share them yourself.
- **Remembers your anniversary**: once a calendar year together has passed, she waits for a quiet moment and asks whether you are there. Accept for a tiny firework and a keepsake card; ignore her or choose “Later” and she will ask another day, without taking offence. The keepsake records totals for your whole friendship.
- **Brings you a present** after 100 days together: a mouse, whole and clean. Accept it and it stays as a trophy, or turn it down and she takes it away, offended.

The bed, auto-feeder and pointer chase are optional and can be enabled in Settings.

## Penny the rat

Choose Penny under **Settings → Choose a pet → Special**. Her diary, stats and belongings are saved separately. Switch back to the cat from the same section.

- **Explores** screen edges and window frames, pausing to sniff around.
- **Eats, drinks and naps**. Give her a bowl, a water bottle, a little house or a hammock.
- **Plays with paper** and **nibbles window frames**. Start either game from her menu, or let her start them herself in Settings.
- **Chases and stashes treats**. Hold `Ctrl` to show one on the pointer, or offer one from her menu and see what she stashes in Stats.
- **Comes when called**. Choose “Penny!” three times in her menu while she is free.
- **Can steal the pointer** if you enable the prank in Settings. Click twice to get it back.

Clicks pass through everything except the pet, interactive items and speech bubbles. The pet leaves keyboard focus in your app and hides during exclusive fullscreen. By default it stays out of screenshots and screen recordings, too. You can change the capture setting.

## Install

1. Download `DeskPartner_<version>_x64-setup.exe` from [Releases](https://github.com/Forecastych/DeskPartner/releases/latest) or [itch.io](https://forecastych.itch.io/deskpartner).
2. Run it. It installs into your user profile, no administrator rights needed.
3. On first launch, name your cat and choose a data folder. You can switch pets in Settings after setup.

Works on Windows 10 and 11.

To start DeskPartner when you sign in, turn on **Settings → Startup and help → Start when I sign in to Windows**.

> [!WARNING]
> **Windows SmartScreen will warn you about the installer.** The installer is not code-signed: a code signing certificate costs money every year, and this is a free hobby project. To install anyway, click **More info → Run anyway**. If you would rather not trust a binary, [build it from source](#build-from-source), it takes a few commands.

**Updates.** Every few hours DeskPartner asks GitHub whether a new version is out. If there is one, “Update to …” appears in the pet menu and the tray. Click to install and restart the app. The installer is checked against a signing key. You can turn the check off in Settings.

To uninstall, use "Installed apps" in Windows Settings. Your data folder stays where you put it; delete it by hand if you want it gone.

## Controls

| What | How |
| --- | --- |
| Menu | Right-click the pet or the tray icon |
| Laser for the cat / treat for Penny | Hold `Ctrl` alone (`Esc` ends the game). You can also start the cat’s laser from her menu. |
| Click through the pet | Hold `Alt` while clicking |
| Pick up the pet on the move | Hold `Shift`, then drag with the left mouse button |
| Hide / show | `Ctrl+Alt+H` |
| Call your pet back | Tray → “Call your pet” |
| Settings and stats | Tray → "Settings…" / "Stats…" |

Change the size of the pet and its items or open the quick guide from Settings. Your pet hides in fullscreen games. A switch in Settings lets it stay in borderless fullscreen games.

## Privacy

- **No analytics, no accounts, no telemetry.**
- **Window titles are not read.** The one exception is an opt-in checkbox for websites in your browser: the title is compared with your list and forgotten right away.
- **Microphone and camera are not recorded.** The app checks whether they are busy to tell when you are on a call.
- **The screen is not saved.** The pointer game uses a few pixels in memory without storing or sending them.
- **What goes over the network, and only when the feature is on:**
  - update check: a request to GitHub Releases for the latest version number (on by default, off in Settings);
  - "This day in history" from Wikipedia: today's date and the language;
  - news headlines: RSS feeds of the topics you picked (The Guardian, BBC and others);
  - film reviews: the film title goes to Wikidata and Wikipedia;
  - TMDB: only with your own API key;
  - game patches: the Steam app IDs of the five games you play most go to Steam. DeskPartner recognises games by their program files. The list stays on your computer and is wiped when you turn the feature off;
  - new anime episodes: the titles you typed in Settings go to AniList.

"Look" under a game or anime bubble opens only Steam Store and AniList pages in your browser.

Pet data lives in the folder you chose, as plain JSON files.

## Build from source

You need [Node.js](https://nodejs.org/) (LTS), [Rust](https://rustup.rs/) and the [Tauri prerequisites for Windows](https://v2.tauri.app/start/prerequisites/).

```bash
npm install
npm run app
```

`npm run app` starts the app in development mode. `npm run release` builds the installer into `src-tauri/target/release/bundle/nsis/`.

For the IRIS release, `npm run release:installers` bundles the same app into the standard updater installer and the separate IRIS gift installer.

Checks:

```bash
npm run check
npm test
cd src-tauri && cargo test
```

Every pose at once: run `npm run dev` and open `http://localhost:1432/sprite-preview.html`. Pick an age, coat, season and outfit, and check both directions on light and dark backgrounds, with the click mask on top if you like.

Built with [Tauri 2](https://tauri.app/), Rust and [Svelte 5](https://svelte.dev/). All pixel art is drawn in code.

## Feedback

- No GitHub account? Use the [form on the website](https://forecastych.github.io/DeskPartner/#reviews).
- Found a bug or have an idea? [Open an issue](https://github.com/Forecastych/DeskPartner/issues/new/choose). English or Russian, both are fine.

## Thanks

People who helped make DeskPartner better:

- **[makedev102](https://github.com/makedev102)** made Penny in the [DeskRat](https://github.com/makedev102/DeskRat) fork. Her sprites are adapted with permission. The pose preview, sprite checks and a fix for the folder write check also come from DeskRat.

## License

[PolyForm Noncommercial 1.0.0](LICENSE). Use it, change it, share it, but not for money. Selling or monetizing DeskPartner or its parts needs the author's permission.

© 2026 Forecastych
