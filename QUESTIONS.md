# Open questions and build decisions

## Analytics: no TelemetryDeck SDK, direct HTTP call instead
- Question: use `@telemetrydeck/sdk`?
- Chosen: no. Send signals with one `fetch` to TelemetryDeck's ingest API from `src/analytics.ts`.
- Why: the JS SDK was last published 2023-11-30, so it may be unmaintained. A direct call needs no dependency, and the payload stays fully under our control (allowlist, no device ID).
- If Jan disagrees: swap in the SDK behind the same `track()` function.

## Analytics: TelemetryDeck app ID
- Question: where does the TelemetryDeck app ID live?
- Chosen: Jan's app ID is a constant in `src/analytics.ts`. `VITE_TELEMETRYDECK_APP_ID` overrides it at build time, and an empty value turns analytics off. No `.env` file is tracked.
- If Jan disagrees: change the constant, or set the variable in the build environment.

## Series: who counts as the same side
- Question: how does a rematch know it continues the same series?
- Chosen: sides are matched by normalised name, so a rematch with the same names in any order continues it. A blank name falls back to its position. Three sides at 1–1–1 play on, still as a bella.
- If Jan disagrees: match by position instead (one line in `series.ts`).

## Re bello and Napola fields are optional on old rounds
- Question: how do rounds saved before these fields existed score?
- Chosen: missing, null or 'none' all score 0, so saved matches still load and score as before.

## iOS shell settings
- Chosen: no native inset (`contentInset: 'never'`), because the CSS pads for the safe area. Scrolling stays on. Portrait only, iPhone only, iOS 16+. Keep-awake is a few lines of Swift (`KeepAwakePlugin.swift`), not a community plugin.
- Swift Package Manager also fetched `ion-ios-filesystem` 2.0.1 from GitHub for the filesystem plugin. It is pinned in `Package.resolved`, but the npm cooldown does not cover it.
- `npm audit` reports a high-severity `tar` advisory through `@capacitor/cli`, which only runs at dev time. Left alone, because `audit fix` would move pinned versions past the cooldown. Revisit when Capacitor 9.2 clears the 7-day window.

## History and setup UI
- Dealer: the match stores the *first* dealer, and the current one is computed per round, so undo and edits can't make it drift. Tap a side's suit tile to correct it.
- The running match is linked to its history entry by `startedAt`.
- The web keeps its existing plain "Revanche" restart (the dealer now moves on). Only the app's Rematch builds a series. Removing the web button is one branch in `main.ts`.
- Re bello and Napola don't count toward the round sheet's "all scored" progress bar.
- Known edge case: deleting a match from History while its win screen is open, then editing a round, brings it back. Accepted as rare.
- A crash between saving the match and saving history can lose that one entry. Re-adding on load would resurrect deleted matches, so it isn't done.

## Analytics details
- Closing the consent sheet without answering counts as "no", so the question is asked only once. The sheet shows 5 s after the first win, so the undo toast doesn't cover it.
- Sent to ingest API v2 under the organisation's namespace (`/v2/namespace/com.janarn/`). The docs recommend v3 (`/v3/com.janarn/`, flat keys, `receivedAt` required), but they promise CORS answers only for v3's web endpoint, and our JSON fetch from the web view needs one. Switching only touches `track()`.
- The TelemetryDeck app ID isn't secret, because it ships inside the app anyway. The App Store ID comes from a repo variable on launch day.
- Not yet verified: whether WKWebView sends to TelemetryDeck (CORS with keepalive), and whether the privacy link opens Safari from the app. Check both on the first TestFlight build.
