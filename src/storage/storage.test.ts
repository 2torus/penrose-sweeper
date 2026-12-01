import { beforeEach, describe, expect, it } from 'vitest';
import {
  INTRO_VERSION,
  hasSeenIntro,
  loadIntroState,
  markIntroSeen,
} from './storage';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('Intro overlay persistence', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it('reports unseen by default', () => {
    expect(loadIntroState()).toBeNull();
    expect(hasSeenIntro()).toBe(false);
  });

  it('records version and ISO timestamp when marked seen', () => {
    const fixedDate = new Date('2026-12-01T16:30:00.000Z');
    const saved = markIntroSeen(fixedDate);
    expect(saved).toEqual({
      version: INTRO_VERSION,
      seenAt: '2026-12-01T16:30:00.000Z',
    });
    expect(loadIntroState()).toEqual(saved);
    expect(hasSeenIntro()).toBe(true);
  });

  it('handles corrupt localStorage gracefully', () => {
    localStorage.setItem('penrose-sweeper:intro:v1', '{not-valid-json');
    expect(loadIntroState()).toBeNull();
    expect(hasSeenIntro()).toBe(false);
  });

  it('treats older intro versions as unseen', () => {
    localStorage.setItem(
      'penrose-sweeper:intro:v1',
      JSON.stringify({ version: INTRO_VERSION - 1, seenAt: '2025-01-01T00:00:00.000Z' }),
    );
    expect(hasSeenIntro()).toBe(false);
  });
});
