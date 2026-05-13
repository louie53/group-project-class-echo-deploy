import { COUNTRIES } from '../constants/countries';

export const countryNameFromCode = (code: string | undefined | null): string => {
  if (!code) return '';
  const match = COUNTRIES.find((c) => c.code === code.toUpperCase());
  return match?.name ?? code;
};
