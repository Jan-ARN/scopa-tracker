import { defineConfig } from 'vite';

export default defineConfig({
  // relative URLs, so one bundle works under jan-arn.github.io/scopa-tracker/ and at capacitor://localhost
  base: './',
  build: {
    outDir: 'dist',
    // public/sw.js reads this to precache the hashed files on install
    manifest: 'asset-manifest.json',
  },
});
