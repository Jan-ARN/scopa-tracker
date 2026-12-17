import { defineConfig, type Plugin } from 'vite';

// Safari's Smart App Banner, only when VITE_APP_STORE_ID is in the shell environment. It is read from process.env
// and not from .env files, so only the GitHub Pages workflow sets it and the iOS bundle never carries the tag.
function smartAppBanner(): Plugin {
  const appStoreId = process.env.VITE_APP_STORE_ID ?? '';
  return {
    name: 'smart-app-banner',
    transformIndexHtml() {
      if (!appStoreId) return;
      if (!/^\d+$/.test(appStoreId)) throw new Error(`VITE_APP_STORE_ID must be digits only, got "${appStoreId}"`);
      return [{ tag: 'meta', attrs: { name: 'apple-itunes-app', content: `app-id=${appStoreId}` }, injectTo: 'head' }];
    },
  };
}

export default defineConfig({
  // relative URLs, so one bundle works under jan-arn.github.io/scopa-tracker/ and at capacitor://localhost
  base: './',
  plugins: [smartAppBanner()],
  build: {
    outDir: 'dist',
    // public/sw.js reads this to precache the hashed files on install
    manifest: 'asset-manifest.json',
  },
});
