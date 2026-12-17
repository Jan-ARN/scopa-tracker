import { Capacitor, registerPlugin } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

/* The only module that knows whether it runs in the iOS app or a browser. */

export const isApp = Capacitor.isNativePlatform();
// History, head-to-head and Rematch series: app-only until App Store approval, then switched on for the web here.
export const historyEnabled = isApp;

type HapticKind = 'tap' | 'save' | 'win';

export function haptic(kind: HapticKind): void {
  if (!isApp) return;
  const done = kind === 'win' ? Haptics.notification({ type: NotificationType.Success })
    : Haptics.impact({ style: kind === 'save' ? ImpactStyle.Medium : ImpactStyle.Light });
  done.catch(() => {}); // a missed buzz is not worth an error
}

const KeepAwake = registerPlugin<{ set(options: { on: boolean }): Promise<void> }>('KeepAwake');
let wakeLock: WakeLockSentinel | null = null;

export async function keepAwake(on: boolean): Promise<void> {
  try {
    if (isApp) await KeepAwake.set({ on });
    else if (on && !wakeLock && 'wakeLock' in navigator) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { wakeLock = null; }
}

type StoreName = 'match' | 'history';

export interface Store {
  read(name: StoreName): Promise<string | null>;
  /** Writes to one name land in call order, so the last call wins. */
  write(name: StoreName, text: string): Promise<void>;
  /** Puts the current contents aside under a new name before the caller replaces them. Never deletes. */
  keepAside(name: StoreName): Promise<void>;
}

// 'scopa-tracker-v3' is the key the web app has always used, so a running match survives the update.
const WEB_KEYS: Record<StoreName, string> = { match: 'scopa-tracker-v3', history: 'scopa-history-v1' };

const webStore: Store = {
  async read(name) { try { return localStorage.getItem(WEB_KEYS[name]); } catch { return null; } },
  async write(name, text) { localStorage.setItem(WEB_KEYS[name], text); },
  async keepAside(name) {
    const text = localStorage.getItem(WEB_KEYS[name]);
    if (text != null) localStorage.setItem(`${WEB_KEYS[name]}.corrupt`, text);
  },
};

// Library is backed up by iOS and iCloud, is not shown in the Files app, and is not evicted like web view storage.
const DIR = Directory.Library;
const pending: Partial<Record<StoreName, Promise<void>>> = {};

async function readFile(path: string): Promise<string | null> {
  try { return (await Filesystem.readFile({ path, directory: DIR, encoding: Encoding.UTF8 })).data as string; } catch { return null; }
}

const appStore: Store = {
  // The plugin's rename deletes the target before moving (ion-ios-filesystem 2.0.1), so a crash in between
  // leaves only the finished temp file.
  async read(name) { return (await readFile(`${name}.json`)) ?? readFile(`${name}.tmp`); },
  write(name, text) {
    const path = `${name}.json`, tmp = `${name}.tmp`;
    // write a temp file and rename it over the target, so a crash mid-write leaves the old file whole
    const next = (pending[name] ?? Promise.resolve()).catch(() => {}).then(async () => {
      await Filesystem.writeFile({ path: tmp, data: text, directory: DIR, encoding: Encoding.UTF8 });
      await Filesystem.rename({ from: tmp, to: path, directory: DIR, toDirectory: DIR });
    });
    pending[name] = next;
    return next;
  },
  async keepAside(name) {
    await Filesystem.rename({ from: `${name}.json`, to: `${name}.corrupt-${Date.now()}.json`, directory: DIR, toDirectory: DIR });
  },
};

export const store: Store = isApp ? appStore : webStore;
