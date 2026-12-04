import { describe, expect, it, vi } from 'vitest';
import { readStoredValue, writeStoredValue } from './storage';

describe('browser storage helpers', () => {
  it('reads valid JSON values', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: vi.fn(() => JSON.stringify({ count: 2 }))
      }
    });

    expect(readStoredValue('test-key', { count: 0 })).toEqual({ count: 2 });
    vi.unstubAllGlobals();
  });

  it('returns fallback for malformed JSON', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: vi.fn(() => '{bad-json')
      }
    });

    expect(readStoredValue('test-key', ['fallback'])).toEqual(['fallback']);
    vi.unstubAllGlobals();
  });

  it('writes JSON values', () => {
    const setItem = vi.fn();
    vi.stubGlobal('window', {
      localStorage: { setItem }
    });

    writeStoredValue('test-key', { count: 3 });
    expect(setItem).toHaveBeenCalledWith('test-key', '{"count":3}');
    vi.unstubAllGlobals();
  });
});
