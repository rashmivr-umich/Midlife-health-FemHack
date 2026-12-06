// CDS theme, restyled to feel calm and editorial (mostly black and white, one warm accent).
// Contrast checked: fgMuted on bgAlternate ≈ 6:1, accent text on white ≈ 5.5:1,
// black text on the accent fill ≈ 7:1. White text on the accent fill fails, so don't use it.
import type { ThemeConfig } from '@coinbase/cds-web/core/theme';
import { defaultTheme } from '@coinbase/cds-web/themes/defaultTheme';

const ink = 'rgb(17,17,17)';
const paper = 'rgb(255,255,255)';
const warmGray = 'rgb(244,243,241)';
const muted = 'rgb(92,92,92)';
const accent = 'rgb(255,106,26)'; // fills, chart lines (use black text on it)
const accentText = 'rgb(184,67,0)'; // accent-colored text on white

export const accentColor = accent;
export const serifFont = "'Newsreader', Georgia, serif";
const sans = "'Inter Variable', system-ui, -apple-system, sans-serif";

const allFonts = (family: string) =>
  Object.fromEntries(Object.keys(defaultTheme.fontFamily).map((k) => [k, family])) as ThemeConfig['fontFamily'];

export const theme: ThemeConfig = {
  ...defaultTheme,
  id: 'midlife-health',
  lightColor: {
    ...defaultTheme.lightColor!,
    fg: ink,
    fgMuted: muted,
    fgPrimary: accentText,
    bg: paper,
    bgAlternate: warmGray,
    bgInverse: ink,
    bgPrimary: ink, // primary buttons are black pills
    bgPrimaryWash: 'rgb(255,243,235)',
    bgSecondary: 'rgb(234,232,228)',
    bgLinePrimary: accent,
    bgLine: 'rgba(17,17,17,0.12)',
  },
  darkColor: {
    ...defaultTheme.darkColor!,
    fg: paper,
    fgMuted: 'rgb(184,184,184)',
    fgPrimary: 'rgb(255,150,92)',
    bg: ink,
    bgAlternate: 'rgb(30,30,30)',
    bgInverse: paper,
    bgPrimary: paper, // on dark cards, primary buttons are white pills
    bgSecondary: 'rgb(44,44,44)',
    bgLinePrimary: accent,
  },
  fontFamily: allFonts(sans),
  fontSize: {
    ...defaultTheme.fontSize,
    display3: '2.5rem', // 40
    title1: '1.75rem', // 28
    title3: '1.25rem', // 20
    headline: '1.0625rem', // 17
    body: '1.0625rem', // 17
    label1: '0.9375rem', // 15
    label2: '0.9375rem',
    caption: '0.8125rem', // 13
  },
  lineHeight: {
    ...defaultTheme.lineHeight,
    display3: '2.875rem',
    title1: '2.125rem',
    body: '1.625rem',
    headline: '1.5rem',
  },
  fontWeight: {
    ...defaultTheme.fontWeight,
    display3: '600',
    title1: '600',
    title2: '600',
  },
  textTransform: { ...defaultTheme.textTransform, caption: 'none' },
};
