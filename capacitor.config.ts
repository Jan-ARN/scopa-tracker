import type { CapacitorConfig } from '@capacitor/cli';

// No server.url and no allowNavigation: the app only ever loads the bundled dist/ (threat model, boundary 6).
const config: CapacitorConfig = {
  appId: 'com.janarn.scopa',
  appName: 'Scopa',
  webDir: 'dist',
  ios: {
    // the page pads itself with env(safe-area-inset-*) (viewport-fit=cover); a native inset would pad twice
    contentInset: 'never',
    // no backgroundColor: one hex can't follow dark mode; AppViewController uses the LaunchBackground colour asset
  },
};

export default config;
