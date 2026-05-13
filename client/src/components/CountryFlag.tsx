import 'flag-icons/css/flag-icons.min.css';

interface CountryFlagProps {
  /** ISO 3166-1 alpha-2 country code (e.g. "KR", "US"). Case-insensitive. */
  cc: string | undefined | null;
  /** Render the 1:1 square variant instead of the default 4:3. */
  square?: boolean;
  /** Extra classes for layout/positioning. */
  className?: string;
  /** Override the default aria-label (uppercased ISO code). */
  ariaLabel?: string;
}

/**
 * Country flag rendered via flag-icons CSS sprite — local SVG, no CDN, no
 * dependency on the OS emoji font. Width is `1.333em` (4:3) by default,
 * scale by setting `font-size` on a parent. Returns null for invalid input
 * so callers don't need to guard.
 */
export default function CountryFlag({ cc, square, className, ariaLabel }: CountryFlagProps) {
  if (!cc || !/^[A-Za-z]{2}$/.test(cc)) return null;
  const code = cc.toLowerCase();
  const classes = ['fi', `fi-${code}`, square ? 'fis' : '', className].filter(Boolean).join(' ');
  return <span className={classes} role="img" aria-label={ariaLabel ?? code.toUpperCase()} />;
}
