// Design tokens — mirror the Figma color variables and the Typography/* scale (DM Sans).
export const C = {
  bg: '#F8F7FC',
  surface: '#FFFFFF',
  ink: '#211B35',
  ink2: '#6F687E',
  ink3: '#A39DB2',
  line: '#ECE9F3',
  primary: '#5C35D5',
  primary2: '#7B5BE8',
  soft: '#EEE8FC',
  deep: '#2A1670',
  night: '#140A38',
  gold: '#F5B83D',
  gold2: '#FFD77A',
  goldSoft: '#FFF4DC',
  success: '#1FA971',
  successSoft: '#E3F6EE',
  danger: '#E5484D',
  dangerSoft: '#FDECEC',
  white: '#FFFFFF',
  fill: '#F2F2F7', // Backgrounds (grouped)/tertiary — the pill phone field
  lav: '#CFC7F5', // body copy on night backgrounds (onboarding)
};

export const F = {
  r: 'DMSans_400Regular',
  m: 'DMSans_500Medium',
  s: 'DMSans_600SemiBold',
  b: 'DMSans_700Bold',
  x: 'DMSans_700Bold', // the Typography scale tops out at Bold
};

// Type ramp, mapped onto Figma's Typography/* styles
export const TY = {
  display: { fontFamily: F.b, fontSize: 28, lineHeight: 36, letterSpacing: -0.28 }, // Website Heading 5 - 28 / Bold
  title: { fontFamily: F.b, fontSize: 20, lineHeight: 28, letterSpacing: -0.2 }, // Website Heading 7 - 20 / Bold
  heading: { fontFamily: F.b, fontSize: 16, lineHeight: 24 }, // Text Medium - 16 / Bold
  body: { fontFamily: F.r, fontSize: 16, lineHeight: 24 }, // Text Medium - 16 / Regular
  bodyStrong: { fontFamily: F.s, fontSize: 16, lineHeight: 24 }, // Text Medium - 16 / Semi Bold
  label: { fontFamily: F.b, fontSize: 14, lineHeight: 20 }, // Text Small - 14 / Bold
  caption: { fontFamily: F.m, fontSize: 12, lineHeight: 18 }, // Text XS - 12 / Medium
} as const;

export const naira = (n: number, dp = 0) =>
  '₦' + Number(n).toLocaleString('en-NG', { minimumFractionDigits: dp, maximumFractionDigits: dp });
