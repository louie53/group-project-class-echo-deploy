// Unit tests for the country-flag helpers. These are pure functions, so the
// suite is plain L1 — no DOM, no React, no mocks.
import { countryNameFromCode } from '../flag';

describe('countryNameFromCode', () => {
  test('returns the canonical name for a known code', () => {
    expect(countryNameFromCode('NZ')).toBe('New Zealand');
    expect(countryNameFromCode('GB')).toBe('United Kingdom');
  });

  test('matches case-insensitively (lowercase input still resolves)', () => {
    expect(countryNameFromCode('us')).toBe('United States');
  });

  test('falls back to the code itself when no match is found', () => {
    expect(countryNameFromCode('ZZ')).toBe('ZZ');
  });

  test('returns empty string for undefined / null / empty input', () => {
    expect(countryNameFromCode(undefined)).toBe('');
    expect(countryNameFromCode(null)).toBe('');
    expect(countryNameFromCode('')).toBe('');
  });
});
