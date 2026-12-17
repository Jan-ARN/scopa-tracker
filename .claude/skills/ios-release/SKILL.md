---
name: ios-release
description: Build, upload and screenshot the Scopa iOS app with Apple's own command-line tools (xcodebuild, simctl), no fastlane. Use when Jan says "release", "upload to TestFlight", "new build", "make App Store screenshots", or asks what a release needs.
---

# iOS release (Apple CLI only)

The app is a Capacitor shell around the Vite build in `dist/`. Bundle ID `com.janarn.scopa`, scheme `App`, project `ios/App/App.xcodeproj`. No fastlane and no Ruby gems. Jan decided this on 2026-12-17 for supply-chain reasons, so do not suggest adding them.

## Never without Jan saying so

Uploading a build, submitting for review and changing App Store Connect are all outward-facing. Prepare everything, show what will be sent, then ask. Archiving and simulator work are fine without asking.

## Two teams: always the personal one

Jan's Apple ID is in two teams, ilert (work) and his personal one. Scopa belongs only to the **personal** team. The personal Team ID is the `teamID` in `ios/ExportOptions.plist`, and `DEVELOPMENT_TEAM` in the Xcode project must be the same value. If either is missing or they differ, stop and ask. Never pick a team yourself, and never use ilert's.

## 0. One-time setup (Jan does these, once)

- In Xcode → Settings → Accounts, add the Apple ID. In the App target → Signing & Capabilities, pick the team with "Automatically manage signing" on. This writes `DEVELOPMENT_TEAM` into the project, which gets committed.
- In App Store Connect → Apps → +, first check that the team switcher (top right) shows the personal account and not ilert, then create the app: name "Scopa Score: Segnapunti", bundle ID `com.janarn.scopa`, primary language German.
- Optional, for uploads without the Xcode account: App Store Connect → Users and Access → Integrations → create an API key with the App Manager role. Do this **while the personal account is selected** in the team switcher (top right). A key from the personal team cannot upload into ilert's account.
  - Save the `.p8` file to `~/.appstoreconnect/AuthKey_<KEYID>.p8`, outside the repo.
  - Put the key ID and issuer ID in `~/.appstoreconnect/env`.
  - Never read, print or copy the `.p8`.

## 1. Preflight

```
npm ci && npm run check      # types, tests, web build
npx cap sync ios             # copies dist/ into the app
git status                   # release from a clean, committed tree
```

Set the marketing version in `ios/App/App.xcodeproj` (`MARKETING_VERSION`, e.g. 1.0.0) when it changes.

Raise the build number (`CURRENT_PROJECT_VERSION`) by one before every upload and commit it. Xcode's automatic numbering (`manageAppVersionAndBuildNumber`) only works when it can authenticate with App Store Connect, and with Jan's Xcode account it can't ("No provider associated with App Store Connect user"). An upload with a number that was already used fails with "Redundant Binary Upload". Build 1 of 1.0 was uploaded on 2026-12-17.

```
sed -i '' 's/CURRENT_PROJECT_VERSION = [0-9]*;/CURRENT_PROJECT_VERSION = <next>;/' ios/App/App.xcodeproj/project.pbxproj
```

## 2. Archive

```
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -archivePath build/Scopa.xcarchive \
  -allowProvisioningUpdates archive
```

`build/` is git-ignored. If signing fails, the cause is usually step 0 (no team selected). Say so and stop.

Then check that the archive was signed by the personal team. Do not upload if this prints anything:

```
expected=$(plutil -extract teamID raw ios/ExportOptions.plist)
actual=$(plutil -extract ApplicationProperties.Team raw build/Scopa.xcarchive/Info.plist)
[ "$expected" = "$actual" ] || echo "WRONG TEAM: archive=$actual expected=$expected"
```

## 3. Upload to TestFlight (ask first)

With the Xcode account. Never pipe the upload's output into `head` or anything else that can close early: that kills it midway. Write the log to `build/upload.log` and grep the file afterwards.


```
xcodebuild -exportArchive -archivePath build/Scopa.xcarchive \
  -exportOptionsPlist ios/ExportOptions.plist -exportPath build/export \
  -allowProvisioningUpdates
```

With an API key, add the key flags. Source the env file without printing it:

```
set -a; . ~/.appstoreconnect/env; set +a
xcodebuild -exportArchive ... -authenticationKeyPath "$HOME/.appstoreconnect/AuthKey_$ASC_KEY_ID.p8" \
  -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID"
```

`destination: upload` in `ExportOptions.plist` sends the build straight to App Store Connect. Processing takes 5–30 minutes, and then it appears in TestFlight. Tell Jan the build number and that he can install it from the TestFlight app.

## 4. App Store screenshots

App Store Connect needs 6.9" iPhone screenshots (1320×2868), in DE and EN.

1. Boot the largest iPhone simulator (`xcrun simctl list devices available`, an iPhone Pro Max). Install a Release or Debug build of the app.
2. Clean status bar:

   ```
   xcrun simctl status_bar booted override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
   ```

3. Set the appearance per shot with `xcrun simctl ui booted appearance light|dark`.
4. Seed the state instead of tapping: write `match.json` (running match) and `history.json` into the app's Library folder, then relaunch.
   - Find the folder with `xcrun simctl get_app_container booted com.janarn.scopa data` and add `/Library/`.
   - The shapes are `MatchState` and `History` in `src/core/types.ts`. They must pass `parseHistory`.
   - Use friendly sample names (Giulia, Marco, Luca, Anna), never real people's names.
5. Take each shot with `xcrun simctl io booted screenshot <file>.png`. Screens that need a tap (History tab, head-to-head, round sheet): ask Jan to tap, then take the shot.
6. Shot list, per language:
   - the game mid-match with a scopa streak and the dealer marker;
   - the round sheet with the primiera calculator;
   - the win screen with Rematch and "La bella";
   - History;
   - head-to-head;
   - the rules tab.
7. Save to `store/screenshots/<de|en>/NN-name.png` (committed) and clear the overrides afterwards (`status_bar booted clear`).

## 5. Store listing text

Kept in `store/<de|en>/` as plain files: `name.txt`, `subtitle.txt`, `keywords.txt`, `description.txt`, `promotional.txt`, `release_notes.txt`, `review_notes.txt`. Jan pastes them into App Store Connect; there is no upload tool.

`review_notes.txt` must name the app-only features that answer guideline 4.2: on-device match history, head-to-head, rematch series with la bella, haptics, keep-awake. It must also say the app works fully offline with no login.

## 6. Privacy label (App Store Connect → App Privacy)

- Opt-in analytics live (TelemetryDeck app ID set): Usage Data → Product Interaction, not linked to the user, not used for tracking. Nothing else.
- No analytics ID set: "Data Not Collected".

## Before each submission

- Bump `MARKETING_VERSION` if user-facing things changed.
- Fill `release_notes.txt` in DE and EN.
- Have the TestFlight build on Jan's phone checked by Jan: a real game, kill and relaunch, history.
- Then Jan presses "Submit for Review".

## Launch day (only after Apple approves; every step needs Jan's go)

The website and `main` stay untouched until the app is live. Then, in this order:

1. In repo Settings → Pages, switch Source to "GitHub Actions" (Jan, in the browser).
2. Set the repo variable `VITE_APP_STORE_ID` to the app's numeric Apple ID (`gh variable set VITE_APP_STORE_ID`).
3. Flip `historyEnabled` in `src/platform.ts` to `true`, so the web gets history, head-to-head and Rematch, and commit it.
4. Merge `ios-app` into `main` through a PR. The Pages workflow builds and deploys.
5. Check the site on Android Chrome (no App Store notice) and iPhone Safari (Smart App Banner shown). Check that an existing home-screen install still has its running match.
