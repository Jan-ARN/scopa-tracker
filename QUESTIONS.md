# Open questions and build decisions

## Analytics: no TelemetryDeck SDK, direct HTTP call instead
- Question: use `@telemetrydeck/sdk`?
- Chosen: no. Send signals with one `fetch` to TelemetryDeck's ingest API from `src/analytics.ts`.
- Why: the JS SDK was last published 2023-11-30, so it may be unmaintained. A direct call needs no dependency, and the payload stays fully under our control (allowlist, no device ID).
- If Jan disagrees: swap in the SDK behind the same `track()` function.

## Analytics: needs a TelemetryDeck app ID from Jan
- Question: which TelemetryDeck app ID to use?
- Chosen: analytics stays off until `VITE_TELEMETRYDECK_APP_ID` is set at build time. Creating the account is Jan's outward step.
- If Jan disagrees: none needed. Set the ID and rebuild.
