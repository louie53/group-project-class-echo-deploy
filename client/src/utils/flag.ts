import { COUNTRIES } from '../constants/countries';

const REGIONAL_INDICATOR_OFFSET = 0x1f1a5;

/**
 * Convert an ISO 3166-1 alpha-2 country code to its emoji flag using the
 * Unicode regional indicator trick. Returns '' for invalid input.
 */
export const flagFromCountryCode = (code: string | undefined | null): string => {
  if (!code || !/^[A-Za-z]{2}$/.test(code)) return '';
  return String.fromCodePoint(
    ...code
      .toUpperCase()
      .split('')
      .map((c) => REGIONAL_INDICATOR_OFFSET + c.charCodeAt(0))
  );
};

export const countryNameFromCode = (code: string | undefined | null): string => {
  if (!code) return '';
  const match = COUNTRIES.find((c) => c.code === code.toUpperCase());
  return match?.name ?? code;
};
