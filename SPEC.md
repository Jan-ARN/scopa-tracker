# Scopa Score: Segnapunti — iOS app: spec

Status: agreed · Date: 2026-12-16 · Profile: web-app (+ Capacitor iOS shell)

## Problem

People who play Scopa keep score on paper or in a generic counter app, argue about who deals and who took the primiera, and forget who won last week. The existing web tracker solves the in-game scoring, but it is not on the App Store, it forgets everything once a match ends, and iOS can wipe its browser storage.

## Verdict so far

- Prior art: no App Store scorekeeper has a live +Scopa tap, a primiera calculator, German, and free head-to-head. The closest one, "Segnapunti Carte Italiane", is Italian-only and has almost no ratings. Build.
- Council: **build** a thin Capacitor shell around the bundled web app, keeping one codebase. Strongest case still standing against it: storage in the web view is transient on iOS, and a thin app still carries a moderate risk of rejection under guideline 4.2. Both are answered in Design and Rabbit holes.

## Goals

- The app is live on the App Store as "Scopa Score: Segnapunti" (icon label "Scopa"), free, with no ads, iPhone only, in German and English.
- Every finished match is kept on the phone. Players can browse past matches and see head-to-head records.
- After 1–1 in a rematch series, the app plays "la bella" and declares the series winner at 2 wins.
- The dealer is shown and moves on every round.
- Re bello and Napola can be switched on as optional points. Targets are 11, 16, 21, 31 or a custom value.
- The phone gives haptic feedback on scoring taps and stays awake during a match.
- After opting in, the developer sees anonymous usage: app opened, match started and finished, features used.
- The GitHub Pages site stays free for Android and other browsers and gains history and head-to-head once the app is approved. Only iPhone Safari shows the App Store banner.

## Non-goals

- iCloud sync, accounts, or any backend run by the developer.
- History export or import.
- Live Activity, widgets, Siri/App Intents, Apple Watch (candidates for v1.1).
- Share result card, Scopone preset, Italian language (v1.1).
- iPad and Mac builds.
- Achievements, streaks, Game Center.
- Cirulla, Scopa a 15 scoring, and other games.
- Any App Store notice on the website other than Safari's Smart App Banner.

## Appetite

Ongoing upkeep is about 1 hour a month once the app is live: the yearly Xcode/SDK bump plus one Capacitor major. That caps native code at official Capacitor plugins plus a few lines of Swift, and keeps the dependency list short.

## Users and data

- **Who uses it:** the public, through the App Store and GitHub Pages. No login.
- **Stored on the device only:**
  - match history: player and team names, scores, rounds, dealer, date, series;
  - the running match;
  - settings: language, theme, analytics consent.
- **Sensitivity:** names are typed freely and belong to friends who are not users. Nothing leaves the device except opt-in analytics, which never include names or free text.
- **Kept** until the user deletes it. Users can delete one match, delete a player (the name is replaced by "Player N" in every match), or delete all history.
- **Backup:**
  - App: the iOS device or iCloud backup covers it, because the data sits in a backed-up app directory.
  - Web: localStorage only, with no export.
- **Accessibility:** WCAG 2.2 AA. VoiceOver labels on scores and buttons, and touch targets of at least 44 pt.

## Design

One TypeScript codebase, built by Vite into one static bundle. GitHub Pages and the Capacitor iOS app both ship that same bundle.

- **Scoring core** (`src/core/`): pure functions, unit-tested with Vitest.
  - Round scoring, primiera, scopa limits, Re bello, Napola, win and tie detection, dealer rotation.
  - Series state (la bella).
  - Head-to-head and tonight's tally, computed from history and never stored.
- **Match state** (`Match`): the single owner of the running match, saved after every change.
- **History** (`MatchHistory`): finished matches plus series links. The same API reads and writes a `Store` adapter.
  - `Store` on iOS: a JSON file in a backed-up app directory via `@capacitor/filesystem`.
  - `Store` on the web: localStorage, keeping today's keys so existing web users keep their running match.
- **Players:** identified by a normalised name (trimmed, case-folded). Setup shows recent names as chips. History has "merge players" for typos and "delete player".
- **Platform** (`src/platform.ts`): the only place that calls `Capacitor.isNativePlatform()`. It covers haptics, keep-awake, storage choice, and the web-only Smart App Banner meta tag.
- **Analytics** (`src/analytics.ts`):
  - Nothing is sent until the user says yes. The question is asked once, after the first finished match; a switch in settings changes it later.
  - Events (no names, no free text):
    - `app_opened`: language, theme, platform.
    - `match_started`: number of sides, teams, target, Re bello/Napola.
    - `match_finished`: rounds, duration rounded to 5 minutes, won or abandoned.
    - `feature_used`: primiera calculator, rules, history, head-to-head.
  - Vendor: TelemetryDeck, on app and web, only if its JS SDK passes the dependency check below. App Store Connect analytics runs on its own anyway.
- **Font:** self-hosted. No request to Google.
- **iOS shell:**
  - Capacitor 9.1.1 (core, cli, ios), pinned until 9.2.x is at least 7 days old.
  - Plugins: `@capacitor/haptics` 9.0.0 and `@capacitor/filesystem` 9.0.0. Both need core 9.x and are past the 7-day window.
  - SPM project, set up with `npx cap add ios --packagemanager SPM`.
  - Bundle ID `com.janarn.scopa`. No remote server URL.
- **Release tooling:** fastlane from the start of the iOS work: `snapshot` for DE/EN screenshots, `deliver` for store text and screenshots kept in `fastlane/`, `pilot` for TestFlight uploads. Pinned with Bundler (`Gemfile.lock`). Signing uses Xcode automatic signing, not `match`. App Store Connect API key kept outside the repo. Installing Ruby gems needs Jan's OK first.
- **Website:** deployed to GitHub Pages by a GitHub Action with pinned versions. `privacy.html` serves as both the privacy policy and the support page.
- **Feature switch:** history, head-to-head and la bella (Rematch) on the web are behind one flag in `platform.ts`, turned on after App Store approval.
- **Offline web:** Vite builds with `base: './'`, so the bundle works under `/scopa-tracker/` and at `capacitor://localhost`. `sw.js` precaches the hashed files from the build manifest and does not rely on fixed names. Installed home-screen copies update without losing the running match.

## Alternatives considered

| Option | Why not |
|---|---|
| Keep the web app only | Not in the App Store; iOS can evict its storage, so history is unsafe. |
| Native SwiftUI + SwiftData | Every feature written twice (JS and Swift) by a solo maintainer with no Swift experience; two codebases. |
| Expo / React Native | Full rewrite; five SDK majors in 2026 against an upkeep budget of about 1 hour a month. |
| Tauri 2 mobile, Skip | No shipping or maintenance evidence found. |
| Stay vanilla single-file | Grows past ~2500 lines with no types or tests once history, stats and analytics are added. |

## Threat model

Boundaries:
1. Typed names → rendered HTML.
2. Stored JSON / localStorage → app on load.
3. App → TelemetryDeck (network out).
4. npm and RubyGems registries → build.
5. GitHub Actions → GitHub Pages.
6. The Capacitor WebView → anything outside the bundle.
7. Developer secrets (App Store Connect API key) → repo.

| Boundary | Threat (STRIDE) | Decision | Control or reason | Check |
|---|---|---|---|---|
| 1 | T: a name like `<img onerror>` runs script (stored XSS through history and merge) | Mitigate | Every user string goes through `esc()` or `textContent`. No raw `innerHTML` with unescaped data. | Vitest renders a match with a hostile name and asserts it appears as text. |
| 2 | T/D: a corrupt or old-schema file crashes the app or wipes history | Mitigate | Parse with a schema at load. The format carries a version and has migrations. Writes go to a temp file and are then renamed. An unreadable file is kept aside (`history.corrupt.json`), never overwritten. | Test: a corrupt file loads as empty history and the original file still exists. |
| 3 | I: an event leaks a player name or free text | Mitigate | Event payloads are a typed allowlist of enums and numbers only. No string fields from user input. | Test: every event builder output matches the allowlist schema. |
| 3 | I: data is sent before consent, or a device ID is read | Remove | The SDK is not loaded until consent. The user ID is a random UUID created only on "yes" and deleted on "no". `identifierForVendor` is never read. | Test plus a network-log check: nothing before consent, and the ID is gone after opting out. |
| 3 | S/D: someone spams fake signals with the public TelemetryDeck app ID | Accept | Only the developer's own stats are affected. There is no user data and no cost. | — |
| 4 | T: a hijacked npm or gem release | Mitigate | Exact versions. `.npmrc` in the repo with `min-release-age=7` and `ignore-scripts=true`. Committed lockfiles. Gems pinned in `Gemfile.lock` and installed only after Jan approves. | `.npmrc` exists with both settings. `npm ci` works from the lockfile. |
| 5 | E/T: a compromised action pushes to Pages or the repo | Mitigate | Actions pinned to a commit SHA. The workflow has `permissions: contents: read, pages: write, id-token: write` and nothing more. | A grep of the workflows finds no `@v` tags and no broader `permissions`. |
| 6 | T/I: the WebView loads remote content or a link opens inside the app | Mitigate | CSP: `default-src 'self'`, `connect-src` only `'self'` and the TelemetryDeck host, no inline scripts (the theme bootstrap moves to a module). No `server.url` and no `allowNavigation`. External links open in Safari. | The built `index.html` has a CSP meta tag with no `unsafe-inline` in `script-src`. `capacitor.config` has no `server.url`. |
| 7 | I: the API key (`.p8`) or the fastlane session leaks into git | Mitigate | The key lives in `~/.appstoreconnect/`, referenced by environment variable. `*.p8`, `fastlane/report.xml` and `fastlane/*.env` are in `.gitignore`. | `git ls-files` contains no `.p8` or `.env`. |
| Store (LINDDUN) | Friends' names and win records are linkable and readable by anyone holding the unlocked phone | Accept + mitigate | Data stays on the phone. "Delete player" removes a name everywhere. The privacy page says names never leave the device. | The existing delete-player and privacy-page checks. |

Accepted risks (need Jan's agreement):
- Fake analytics signals sent with the public app ID.
- Names readable on an unlocked phone and included in the phone's own backups.

## Rabbit holes and no-gos

- **Rabbit hole: the 4.2 "just a website" rejection.** Cut down by bundling the app offline, with history, head-to-head, la bella, haptics and keep-awake as app-only features at first submission. Review notes name them. Submit to TestFlight early. If 4.2 rejects the build, the planned fallback is a read-only Live Activity (v1.1 work brought forward).
- **Rabbit hole: the Vite/TS migration of the 1550-line file.** Port the behaviour first with no visual change, then compare old and new side by side before adding features.
- **Rabbit hole: player identity.** Matching names plus merging is the whole design. No profiles and no avatars.
- **No-go:**
  - a backend;
  - accounts;
  - ads;
  - in-app purchases;
  - loading remote content in the app;
  - any analytics before opt-in;
  - an analytics SDK that reads `identifierForVendor`;
  - community Capacitor plugins without the dependency check.

## Pre-mortem

1. Apple rejects it under 4.2 as a repackaged website, and the fallback Swift work never happens.
2. The Vite/TS port breaks something subtle in scoring (primiera, ties), and players stop trusting it.
3. History is lost on a phone switch because the user had no backup, and there is no export.
4. Upkeep exceeds 1 hour a month: Capacitor or Xcode bumps, the npm cooldown blocking a fix, TelemetryDeck SDK churn.
5. Name matching splits one friend into three, so head-to-head looks wrong and nobody uses "merge".

## Decisions the build may make alone

- Exact Vite and TypeScript versions (each at least 7 days old) and the folder layout under `src/`.
- Keep-awake: a few lines of Swift in the app target (`isIdleTimerDisabled`), or an official plugin if one exists. No community plugin.
- The JSON file schema and its versioning, and which backed-up directory holds it.
- Napola's regional details beyond "A-2-3 of Denari = 3 points, +1 for each further consecutive Denari card".
- Custom target range (e.g. 5–61).
- Haptic strengths per action.
- Whether `privacy.html` is one page in two languages or two pages.

## Acceptance checks

- [ ] `npm run build` produces one bundle. GitHub Pages serves it, and `npx cap sync ios` copies the same bundle.
- [ ] The app, built in the iOS simulator, makes no network request except to the analytics host after opt-in. Checked with the Web Inspector network log.
- [ ] No request goes to fonts.googleapis.com or fonts.gstatic.com on the web or in the app.
- [ ] Vitest covers round scoring, primiera, scopa limits, Re bello, Napola, ties, dealer rotation, series and la bella, and head-to-head, and it passes.
- [ ] The primiera example in the rules has no card listed twice, in either language.
- [ ] A finished match appears in History after the app is killed and relaunched.
- [ ] A running match resumes exactly after the app is killed mid-round.
- [ ] Head-to-head for two names shows the correct win counts, matching case- and space-insensitively.
- [ ] Merging "Luca" into "luca " combines their stats. Deleting a player replaces the name in every match.
- [ ] "Delete all history" leaves History empty after relaunch.
- [ ] Rematch after a win starts the next game of a series. After 1–1 the game is labelled "La bella", and 2 wins end the series.
- [ ] The dealer is chosen at setup, moves counter-clockwise each round, and can be corrected with a tap.
- [ ] With Re bello or Napola on, the round sheet offers them and the totals include them. With them off, they don't appear.
- [ ] Targets 11, 16, 21, 31 and a custom value all end the match at the right score.
- [ ] Each tap on +Scopa and each saved round triggers a haptic in the app. On the web nothing fails.
- [ ] The screen does not lock during a match in the app.
- [ ] No analytics request leaves before consent. The consent question shows once, after the first finished match. Saying "no" sends nothing. The settings switch changes it.
- [ ] No analytics payload contains a player or team name.
- [ ] On GitHub Pages: Android Chrome shows no App Store notice. iPhone Safari shows the Smart App Banner once the app ID is set. The app never shows it.
- [ ] Before the web flag is turned on, History, head-to-head and Rematch are absent on the web and the existing web scoring still works.
- [ ] After the port, the web app loads offline. An existing home-screen install updates to the new build and keeps its running match.
- [ ] VoiceOver reads every score, button and history row meaningfully. Touch targets are at least 44 pt.
- [ ] The privacy page lists exactly what is stored on the device and what opt-in analytics sends.
- [ ] `bundle exec fastlane snapshot` produces DE and EN 6.9" screenshots, and `bundle exec fastlane beta` uploads a build to TestFlight.
- [ ] A player named `<img src=x onerror=alert(1)>` shows as text everywhere.
- [ ] A corrupt history file loads as empty history and is kept aside, not overwritten.
- [ ] Every analytics payload matches the enum and number allowlist. Nothing is sent before consent. The random ID is deleted after opting out. `identifierForVendor` is never read.
- [ ] `.npmrc` sets `min-release-age=7` and `ignore-scripts=true`. All dependency versions are exact.
- [ ] Workflow actions are pinned to a SHA, with permissions limited to contents read, pages write and id-token write.
- [ ] The built `index.html` has a CSP with no `unsafe-inline` scripts. `capacitor.config` has no `server.url`.
- [ ] `git ls-files` shows no `.p8`, `.env` or fastlane report.
- [ ] The App Store privacy label declares Usage Data as not linked to the user and not used for tracking, and nothing else.
