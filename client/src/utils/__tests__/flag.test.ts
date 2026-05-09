// Unit tests for the country-flag helpers. These are pure functions, so the
// suite is plain L1 — no DOM, no React, no mocks.
import { countryNameFromCode, flagFromCountryCode } from '../flag';

describe('flagFromCountryCode', () => {
  test('returns the emoji flag for a valid uppercase 2-letter code', () => {
    // 🇳🇿 == U+1F1F3 U+1F1FF (regional indicators for "NZ")
    expect(flagFromCountryCode('NZ')).toBe('\u{1F1F3}\u{1F1FF}');
  });

  test('upper-cases lowercase codes before mapping', () => {
    expect(flagFromCountryCode('nz')).toBe(flagFromCountryCode('NZ'));
  });

  test('returns empty string for codes that are not exactly 2 letters', () => {
    expect(flagFromCountryCode('NZL')).toBe('');
    expect(flagFromCountryCode('N')).toBe('');
    expect(flagFromCountryCode('12')).toBe('');
  });

  test('returns empty string for undefined / null / empty input', () => {
    expect(flagFromCountryCode(undefined)).toBe('');
    expect(flagFromCountryCode(null)).toBe('');
    expect(flagFromCountryCode('')).toBe('');
  });
});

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
