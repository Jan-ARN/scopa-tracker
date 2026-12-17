<p align="center"><img src="banner.svg" alt="Scopa" width="100%"></p>

Score tracker for **Scopa**, the Italian card game. Tap **+ Scopa** during the round, then pick who took Carte, Denari, Settebello and Primiera.

**[Open the app →](https://jan-arn.github.io/scopa-tracker/)** · on iPhone: Safari → Share → *Add to Home Screen*

German & English · works offline · Vite + TypeScript (`npm run dev`, `npm run check`)

Build-time overrides (shell environment):

- `VITE_TELEMETRYDECK_APP_ID`: TelemetryDeck app ID for opt-in analytics; defaults to the app's own ID, empty turns analytics off.
- `VITE_APP_STORE_ID`: App Store ID for Safari's Smart App Banner; unset means no banner.
