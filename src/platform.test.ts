import { expect, test } from 'vitest';

const saved = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v) } });

test('on the web, the running match keeps the key web users already have, and keepAside copies before replacing', async () => {
  saved.set('scopa-tracker-v3', '{"sides":[]}');
  const { store, isApp, haptic, keepAwake } = await import('./platform');
  expect(isApp).toBe(false);
  expect(await store.read('match')).toBe('{"sides":[]}');
  await store.keepAside('match');
  await store.write('match', 'next');
  expect(saved.get('scopa-tracker-v3.corrupt')).toBe('{"sides":[]}');
  expect(saved.get('scopa-tracker-v3')).toBe('next');
  await store.write('history', '[]');
  expect(saved.get('scopa-history-v1')).toBe('[]');
  expect(() => haptic('win')).not.toThrow();
  await expect(keepAwake(true)).resolves.toBeUndefined();
});
