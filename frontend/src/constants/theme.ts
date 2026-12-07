/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

/**
 * Spark's own colours (dark style), used by the sign-in, onboarding and profile screens.
 * Contrast is measured against Brand.background unless noted (WCAG: text 4.5:1, controls 3:1).
 */
export const Brand = {
  background: '#0E0E10', // page background, almost black
  surface: '#1C1C1F', // cards, input boxes, tab bar
  surfaceRaised: '#2A2A2E', // buttons and pills sitting on a card
  border: '#34343A', // quiet edges on cards (decoration only)
  controlBorder: '#636369', // edges of inputs and pills: 3.2:1, so the control is visible
  text: '#FFFFFF',
  textMuted: '#9A9AA2', // 6.9:1, 6.1:1 on surface
  placeholder: '#86868E', // 4.7:1 on surface
  pink: '#D92A63', // main buttons: white text on it is 4.7:1
  pinkPressed: '#C22258',
  pinkSoft: 'rgba(217, 42, 99, 0.18)',
  yellow: '#F5B829', // progress bars, 10.8:1
  error: '#FF6B6B', // 6.9:1, 6.1:1 on surface
  photoOutline: 'rgba(255, 255, 255, 0.1)', // thin edge around photos
} as const;

/**
 * Apple's font: SF Pro. iPhones use it automatically, so no font is set there.
 * On the web it asks for the Apple system font first (SF Pro on Mac and iPhone browsers),
 * then the closest system font on other devices. Apple's licence doesn't allow
 * bundling the SF font files inside the app, so the system font is the right way to use it.
 */
const appleFont = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", system-ui, "Segoe UI", Roboto, sans-serif',
  default: undefined,
});

/** Apple's iOS text styles (size / line height in points), so text matches the rest of the iPhone. */
export const Type = {
  largeTitle: { fontFamily: appleFont, fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: -0.4 },
  title1: { fontFamily: appleFont, fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.3 },
  title3: { fontFamily: appleFont, fontSize: 20, lineHeight: 25, fontWeight: '600' },
  headline: { fontFamily: appleFont, fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontFamily: appleFont, fontSize: 17, lineHeight: 22, fontWeight: '400' },
  callout: { fontFamily: appleFont, fontSize: 16, lineHeight: 21, fontWeight: '400' },
  subheadline: { fontFamily: appleFont, fontSize: 15, lineHeight: 20, fontWeight: '400' },
  footnote: { fontFamily: appleFont, fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontFamily: appleFont, fontSize: 12, lineHeight: 16, fontWeight: '400' },
} as const;

/** Spacing steps on a 4-point grid. */
export const Space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

/** Corner radii. A surface holding another keeps them concentric: outer = inner + padding. */
export const Radius = { control: 16, photo: 20, card: 28, pill: 999 } as const;

/** Every tappable control is at least this tall (Apple's recommended touch target). */
export const MinTouch = 44;

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: appleFont,
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80, web: 80 }) ?? 0;
export const MaxContentWidth = 800;
