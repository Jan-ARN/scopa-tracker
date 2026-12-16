import type { CapacitorConfig } from '@capacitor/cli';

// No server.url and no allowNavigation: the app only ever loads the bundled dist/ (threat model, boundary 6).
const config: CapacitorConfig = {
  appId: 'com.janarn.scopa',
  appName: 'Scopa',
  webDir: 'dist',
  ios: {
    // the page pads itself with env(safe-area-inset-*) (viewport-fit=cover); a native inset would pad twice
    contentInset: 'never',
    // shown before the web view paints; the light theme's background
    backgroundColor: '#E7E9E4',
  },
};

export default config;
