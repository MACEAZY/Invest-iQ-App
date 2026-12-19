import { LinearGradient } from 'expo-linear-gradient';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Easing, Image, Keyboard, Platform, Pressable, ScrollView, ScrollViewProps, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextProps,
  TextStyle, useWindowDimensions, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { AVATARS } from './data';
import LIBRARY from './icons.json';
import { C, F, TY } from './theme';

// ---------- Icons (same paths as the Figma Icon/* components) ----------
const P = {
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
  gift: 'M3 8h18v4H3zM12 8v13M5 12v9h14v-9M12 8S10.5 3 8 3.5 7 8 12 8zm0 0s1.5-5 4-4.5S17 8 12 8z',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  bell: 'M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0',
  brain: 'M9.5 2A2.5 2.5 0 0 0 7 4.5v.5a3 3 0 0 0-3 3 3 3 0 0 0 1 2.2A3 3 0 0 0 6 16a3 3 0 0 0 3.5 3A2.5 2.5 0 0 0 12 21V4.5A2.5 2.5 0 0 0 9.5 2zM14.5 2A2.5 2.5 0 0 1 17 4.5v.5a3 3 0 0 1 3 3 3 3 0 0 1-1 2.2A3 3 0 0 1 18 16a3 3 0 0 1-3.5 3A2.5 2.5 0 0 1 12 21',
  chevDown: 'M7 10l5 5 5-5',
  back: 'M15 18l-6-6 6-6',
  right: 'M9 18l6-6-6-6',
  x: 'M18 6 6 18M6 6l12 12',
  check: 'M20 6 9 17l-5-5',
  bolt: 'M13 2 3 14h9l-1 8 10-12h-9l1-8z',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  wallet: 'M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14h.01',
  bank: 'M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10l10-6 10 6z',
  up: 'M12 19V5M5 12l7-7 7 7',
  down: 'M12 5v14M19 12l-7 7-7-7',
  plus: 'M12 5v14M5 12h14',
  crown: 'M3 7l4 4 5-7 5 7 4-4-2 12H5z',
  flame: 'M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-5 5-5 8-1-1-2-2-2-4-2 2-2 5-2 8 0 4 3 7 7 7z',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',
  share: 'M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  camera: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  slides: 'M2 3h20v14H2zM8 21h8M12 17v4',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35',
  sparkle: 'M12 3l1.9 5.8L20 10.7l-6.1 1.9L12 18.4l-1.9-5.8L4 10.7l6.1-1.9z',
  school: 'M22 10L12 5 2 10l10 5 10-5zM6 12v5c3 2 9 2 12 0v-5',
  eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  calendar: 'M3 4h18v18H3zM16 2v4M8 2v4M3 10h18',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  alert: 'M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  refresh: 'M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15',
};
// Library ("sl-") icons that replaced ours in Figma: filled outline glyphs on a 24 grid.
// Each entry is "E" (even-odd) or "N" (non-zero) + path data, exported from the Icon/* components.
const LIB = LIBRARY as Record<string, string[]>;
export type IconName = keyof typeof P | keyof typeof LIBRARY;
// Library icons exported on a grid other than 24 (Figma's own frame size).
const VB: Record<string, number> = { fileCopy: 22, clockS: 18, chevBig: 16, xs: 16 };
export const Icon = ({ n, c = C.ink, s = 24, w = 1.8, fill }: { n: IconName; c?: string; s?: number; w?: number; fill?: string }) => {
  const lib = LIB[n];
  const vb = VB[n] ?? 24;
  return (
    <Svg width={s} height={s} viewBox={`0 0 ${vb} ${vb}`} fill="none">
      {lib
        ? lib.map((d, i) => <Path key={i} d={d.slice(1)} fill={c} fillRule={d[0] === 'E' ? 'evenodd' : 'nonzero'} clipRule={d[0] === 'E' ? 'evenodd' : 'nonzero'} />)
        : <Path d={P[n as keyof typeof P]} stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill={fill ?? 'none'} />}
    </Svg>
  );
};

/** Two-tone streak flame from the Figma week strip ("withicons-anime:flame"); keeps its own colours. */
export const Flame = ({ s = 16 }: { s?: number }) => (
  <Svg width={s} height={s} viewBox="0 0 16 16" fill="none">
    <Path d="M9.13333 1.46657L8.46667 1.96657L8 2.40657L7.51333 2.9999L7.26 3.3999L7 3.9399L6.77333 4.66657L6.66667 5.33324L6.63333 5.93324L6.53333 5.9399L6.2 5.8199L5.73333 5.5599L5.44667 5.33324L4.8 4.69324L4.6 4.67324L4.4 4.7999L3.85333 5.7999L3.48 6.73324L3.21333 7.73324L3.06 8.73324L3 10.1332L3.11333 10.9999L3.38 11.7999L3.95333 12.7999L4.26 13.1999L4.6 13.5532L5.06 13.9332L5.46667 14.1999L6 14.4732L6.6 14.6999L7.13333 14.8332L7.66667 14.9066L8.6 14.9199L9.53333 14.7732L10.4 14.4732L10.82 14.2666L11.2667 13.9866L11.9333 13.4266L12.4867 12.7332L12.6867 12.3999L12.9 11.9332L13.1 11.2666L13.1667 10.8666L13.2 10.3332L13.18 9.5999L13.04 8.1999L12.76 6.86657L12.4133 5.7999L12.1467 5.13324L11.8533 4.53324L11.3533 3.66657L10.66 2.66657L9.95333 1.86657L9.53333 1.46657L9.33333 1.3999L9.13333 1.46657Z" fill="#2B2148" />
    <Path d="M9.26634 1.78007L8.70634 2.20007L8.21301 2.66673L7.77967 3.20007L7.45967 3.7334L7.19301 4.40007L7.04634 5.00007L6.97967 5.66673L6.99967 6.3334L6.39967 6.24673L5.79967 5.9934L5.23967 5.60006L4.66634 5.00007L4.35967 5.5334L3.95301 6.40007L3.66634 7.26673L3.52634 7.86673L3.39301 8.80007L3.33301 10.1334L3.45301 11.0001L3.57967 11.4001L3.78634 11.8667L4.01967 12.2667L4.27301 12.6001L4.59967 12.9534L5.05967 13.3334L5.46634 13.6001L5.93301 13.8334L6.53301 14.0534L6.99967 14.1734L7.99967 14.2667L8.86634 14.1934L9.73301 13.9667L10.4663 13.6401L11.133 13.1867L11.733 12.5934L11.9997 12.2334L12.2797 11.7334L12.4863 11.2001L12.573 10.8667L12.6663 10.0001L12.6463 9.26673L12.5197 8.00006L12.2463 6.66673L11.8863 5.5334L11.3797 4.40007L10.7863 3.40007L10.393 2.86673L9.73301 2.1134L9.33301 1.7334L9.26634 1.78007Z" fill="#FF5D78" />
    <Path d="M10.5334 3.05322L10.4934 3.06656L10.5067 3.13322L10.8201 3.86656L11.1934 5.06656L11.4467 6.26656L11.5267 6.93322L11.5801 7.59989L11.5934 8.59989L11.5067 9.19989L11.3001 9.86656L10.9934 10.4666L10.7334 10.8066L10.6867 10.3999L10.5801 10.0666L10.3334 9.58656L10.2801 9.59989L10.3867 10.0666L10.4001 10.5332L10.3667 10.7999L10.2667 11.1332L10.0667 11.5066L9.78008 11.7332L9.33341 11.9999L8.73341 12.2732L8.33341 12.3999L7.86674 12.3599L7.46674 12.2332L7.13341 12.0532L6.86674 11.8332L6.83341 11.8666L6.99341 12.1332L7.40008 12.5332L7.33341 12.5799L6.46674 12.5732L5.86674 12.4866L5.20008 12.2999L4.66674 12.0732L4.00008 11.6666L3.60008 11.3532L3.58008 11.3999L3.68675 11.6666L4.00008 12.2332L4.27341 12.5999L4.58008 12.9332L5.00008 13.2866L5.40008 13.5599L6.00008 13.8666L6.53341 14.0532L7.00008 14.1732L8.00008 14.2666L8.86674 14.1932L9.73341 13.9666L10.4067 13.6666L10.8001 13.4332L11.4667 12.8866L11.9801 12.2666L12.3734 11.5332L12.5734 10.8666L12.6667 9.99989L12.5934 8.59989L12.3867 7.26656L12.0534 5.99989L11.6401 4.93322L11.0667 3.83989L10.5334 3.05322Z" fill="#4B2C8F" />
    <Path d="M8.53344 7.39301L7.32677 8.39967L6.8001 8.92634L6.44677 9.46634L6.32677 9.79967L6.27344 10.133V10.5997L6.33344 10.933L6.49344 11.333L6.66677 11.6063L6.93344 11.893L7.33344 12.173L7.73344 12.3263L8.06677 12.393H8.6001L8.93344 12.3263L9.2001 12.233L9.6001 11.9997L9.86677 11.7597L10.1734 11.333L10.3334 10.933L10.4001 10.533L10.3934 10.133L10.3334 9.79967L10.2201 9.46634L10.0468 9.13301L9.83344 8.79967L9.30677 8.13301L8.6001 7.33301L8.53344 7.39301Z" fill="#FFC740" />
    <Path d="M9.86655 8.84668L9.84655 8.93335L9.90655 9.20001L9.93322 9.66668L9.85988 10.1333L9.66655 10.6L9.33322 11.0333L8.99988 11.2933L8.66655 11.46L8.26655 11.5733L7.86655 11.6L7.39988 11.56L6.99988 11.4333L6.66655 11.2467L6.39988 11.0333L6.37988 11.0667L6.53322 11.4L6.83322 11.8L7.13322 12.0533L7.46655 12.2333L7.86655 12.36L8.33322 12.4L8.73322 12.3733L9.13322 12.26L9.46655 12.0933L9.79988 11.8333L10.0065 11.6L10.2066 11.2667L10.3465 10.8667L10.3999 10.5333L10.3932 10.1333L10.3332 9.80001L10.2199 9.46668L9.86655 8.84668Z" fill="#FF5D78" />
    <Path d="M8.00038 10.0663L7.82038 10.1997L7.63371 10.4663L7.55371 10.733V11.133L7.70704 11.533L7.86704 11.713L8.06704 11.8263L8.33371 11.8597L8.53371 11.7997L8.66704 11.713L8.82704 11.533L8.98038 11.133V10.733L8.82704 10.333L8.63371 10.133L8.53371 10.0663L8.33371 10.0063L8.00038 10.0663Z" fill="#FFF5EC" />
    <Path d="M13.3333 2L13.2133 2.4L12.9799 2.73333L12.6666 2.94667L12.2666 3.06667L12.6666 3.18667L12.9799 3.4L13.2133 3.73333L13.3333 4.13333L13.4533 3.73333L13.6666 3.42L13.9999 3.18667L14.3999 3.06667L13.9999 2.94667L13.6666 2.71333L13.4533 2.4L13.3333 2Z" fill="#FFC740" />
  </Svg>
);

// ---------- Text ----------
type V = keyof typeof TY;
export const T = ({ v = 'body', c = C.ink, style, ...p }: TextProps & { v?: V; c?: string; style?: StyleProp<TextStyle> }) => (
  <Text {...p} style={[TY[v], { color: c }, style]} />
);

// ---------- Button (Primary / Secondary / Gold / Dark / Outline — matches Figma Button) ----------
type BtnKind = 'primary' | 'secondary' | 'gold' | 'dark' | 'outline' | 'white' | 'ghostLight' | 'outlineGreen';
const BTN: Record<BtnKind, { bg: string; fg: string; border?: string }> = {
  primary: { bg: C.primary, fg: C.white },
  secondary: { bg: C.soft, fg: C.primary },
  gold: { bg: C.gold, fg: C.night },
  dark: { bg: C.night, fg: C.white },
  outline: { bg: C.white, fg: C.ink, border: C.line },
  white: { bg: C.white, fg: C.ink },
  ghostLight: { bg: 'rgba(255,255,255,0.14)', fg: C.white, border: 'rgba(255,255,255,0.35)' },
  outlineGreen: { bg: C.white, fg: '#137A51', border: '#A8E2C8' },
};
export function Btn({
  kind = 'primary', label, onPress, icon, lead, small, disabled, loading, style,
}: { kind?: BtnKind; label: string; onPress?: () => void; icon?: IconName; lead?: React.ReactNode; small?: boolean; disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle> }) {
  const k = BTN[kind];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height: small ? 42 : 54, borderRadius: small ? 12 : 16, backgroundColor: k.bg, flexDirection: 'row',
          alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: small ? 16 : 20,
          borderWidth: k.border ? 1 : 0, borderColor: k.border, opacity: disabled ? 0.45 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        kind === 'primary' && styles.btnShadow,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={k.fg} /> : icon ? <Icon n={icon} c={k.fg} s={18} w={2} /> : lead ?? null}
      <T v="label" c={k.fg} style={{ fontSize: small ? 14 : 16 }}>{label}</T>
    </Pressable>
  );
}

// ---------- Small pieces ----------
export const Avatar = ({ i, size = 48, name, style }: { i: number | string | null | undefined; size?: number; name?: string; style?: StyleProp<ViewStyle> }) =>
  i != null ? (
    <Image source={typeof i === 'string' ? { uri: i } : AVATARS[i]} style={[{ width: size, height: size, borderRadius: size / 2 }, style as object]} />
  ) : (
    <View style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: [C.primary, '#E0794A', C.success, '#C4840F', '#D14A8B', '#2D7BE0'][(name?.length ?? 0) % 6] }, style]}>
      <T v="label" c={C.white}>{(name ?? '?').split(' ').map((w) => w[0]).join('')}</T>
    </View>
  );

// ---------- Keyboard ----------
// A ScrollView that keeps whichever field is focused visible above the keyboard (and footer).
const RevealCtx = createContext<((node: any) => void) | null>(null);
export function KeyboardScroll({ children, onScroll, style, ...props }: ScrollViewProps) {
  const sv = useRef<any>(null);
  const box = useRef<any>(null);
  const y = useRef(0);
  const reveal = useCallback((node: any) => {
    if (!node?.measureInWindow || !box.current) return;
    setTimeout(() => {
      node.measureInWindow((_x: number, ny: number, _w: number, nh: number) => {
        box.current?.measureInWindow((_sx: number, sy: number, _sw: number, sh: number) => {
          const below = ny + nh + 16 - (sy + sh); // hidden under keyboard / footer
          const above = sy + 8 - ny; // scrolled off the top
          if (below > 0) sv.current?.scrollTo({ y: y.current + below, animated: true });
          else if (above > 0) sv.current?.scrollTo({ y: Math.max(0, y.current - above), animated: true });
        });
      });
    }, 80);
  }, []);
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => reveal(TextInput.State.currentlyFocusedInput()));
    return () => sub.remove();
  }, [reveal]);
  return (
    <RevealCtx.Provider value={reveal}>
      <View ref={box} style={[{ flex: 1 }, style]} collapsable={false}>
        <ScrollView ref={sv} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} scrollEventThrottle={16}
          onScroll={(e) => { y.current = e.nativeEvent.contentOffset.y; onScroll?.(e); }} {...props}>
          {children}
        </ScrollView>
      </View>
    </RevealCtx.Provider>
  );
}

// True while the on-screen keyboard is up (both platforms).
export function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const [s, h] = Platform.OS === 'ios' ? ['keyboardWillShow', 'keyboardWillHide'] as const : ['keyboardDidShow', 'keyboardDidHide'] as const;
    const a = Keyboard.addListener(s, () => setOpen(true));
    const b = Keyboard.addListener(h, () => setOpen(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  return open;
}

// iOS keyboard height (Android resizes the window itself, so it reports 0 there).
function useIosKeyboard() {
  const h = useRef(new Animated.Value(0)).current;
  const [open, setOpen] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillShow', (e) => {
      setOpen(e.endCoordinates.height);
      Animated.timing(h, { toValue: e.endCoordinates.height, duration: e.duration || 250, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    });
    const hide = Keyboard.addListener('keyboardWillHide', (e) => {
      setOpen(0);
      Animated.timing(h, { toValue: 0, duration: e.duration || 250, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    });
    return () => { show.remove(); hide.remove(); };
  }, [h]);
  return { h, open };
}

// ---------- Input Field (Figma "Input Field", from FirstHome, restyled) ----------
// Type Normal | Phone Number · State Default/Focused/Filled/Disabled/Error · Size Large (52) | Small (44)
type InputProps = Omit<TextInputProps, 'style' | 'editable'> & {
  title?: string; hint?: string; error?: string | boolean; disabled?: boolean;
  left?: IconName; right?: IconName; onRight?: () => void;
  phone?: boolean; small?: boolean; onPress?: () => void; // onPress turns it into a select (opens a sheet)
  style?: StyleProp<ViewStyle>; inputRef?: React.Ref<any>;
};
export function Input({ title, hint, error, disabled, left, right, onRight, phone, small, onPress, style, inputRef, value, placeholder, onFocus, onBlur, ...rest }: InputProps) {
  const [focus, setFocus] = useState(false);
  const own = useRef<any>(null);
  const reveal = useContext(RevealCtx);
  const bad = !!error;
  const H = small ? 44 : 52, R = small ? 12 : 16, isz = small ? 20 : 22;
  const ring = bad ? 'rgba(229,72,77,0.12)' : focus ? 'rgba(53,66,213,0.14)' : 'transparent';
  const border = bad ? C.danger : focus ? C.primary : C.line;
  const box = (
    <View style={{ borderRadius: R + 4, borderWidth: 4, borderColor: ring, margin: -4 }}>
      <View style={[inS.box, { height: H, borderRadius: R, borderColor: border, backgroundColor: disabled ? C.bg : C.surface }]}>
        {phone && (
          <>
            <View style={inS.flag}><View style={{ flex: 1, backgroundColor: '#008751' }} /><View style={{ flex: 1, backgroundColor: '#fff' }} /><View style={{ flex: 1, backgroundColor: '#008751' }} /></View>
            <T v="bodyStrong" c={disabled ? C.ink3 : C.ink2}>+234</T>
            <Icon n="chevDown" c={C.ink2} s={16} />
            <View style={inS.div} />
          </>
        )}
        {left && <Icon n={left} c={focus ? C.primary : C.ink3} s={isz} />}
        {onPress ? (
          <T v="body" c={value ? C.ink : C.ink3} style={{ flex: 1 }} numberOfLines={1}>{value || placeholder}</T>
        ) : (
          <TextInput ref={(r) => { own.current = r; if (inputRef && typeof inputRef === 'object') (inputRef as any).current = r; }} value={value} placeholder={placeholder} placeholderTextColor={C.ink3} editable={!disabled}
            onFocus={(e) => { setFocus(true); reveal?.(own.current); onFocus?.(e); }} onBlur={(e) => { setFocus(false); onBlur?.(e); }}
            style={[inS.text, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]} {...rest} />
        )}
        {right && (onRight
          ? <Pressable onPress={onRight} hitSlop={10} accessibilityRole="button"><Icon n={right} c={C.ink3} s={isz} /></Pressable>
          : <Icon n={right} c={C.ink2} s={isz} />)}
      </View>
    </View>
  );
  return (
    <View style={[{ gap: 6 }, style]}>
      {!!title && <T v="label" style={{ fontFamily: F.m }}>{title}</T>}
      {onPress ? <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={rest.accessibilityLabel ?? placeholder}>{box}</Pressable> : box}
      {(typeof error === 'string' || !!hint) && <T v="label" c={bad ? C.danger : C.ink2} style={{ fontFamily: F.r }}>{typeof error === 'string' ? error : hint}</T>}
    </View>
  );
}
// Pill phone field used on the login card (Figma "Input" component set, node 132:4792):
// grouped-fill pill, white country chip (flag + +234 + chevron), then the number.
export function PhoneField({ value, onChangeText, placeholder = 'Phone Number', onSubmitEditing, ...rest }: TextInputProps) {
  const [focus, setFocus] = useState(false);
  const own = useRef<any>(null);
  const reveal = useContext(RevealCtx);
  return (
    <View style={[pS.pill, { borderColor: focus ? C.primary : 'transparent' }]}>
      <View style={pS.country} accessible accessibilityLabel="Country code plus 234, Nigeria">
        <View style={pS.flag}>
          <View style={{ flex: 1, backgroundColor: '#008751' }} /><View style={{ flex: 1, backgroundColor: '#fff' }} /><View style={{ flex: 1, backgroundColor: '#008751' }} />
        </View>
        <T v="bodyStrong" c={C.ink2} style={{ lineHeight: 26 }}>+234</T>
        <Icon n="chevDown" c={C.ink2} s={16} />
      </View>
      <TextInput ref={own} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={C.ink3} onSubmitEditing={onSubmitEditing}
        onFocus={() => { setFocus(true); reveal?.(own.current); }} onBlur={() => setFocus(false)}
        style={[pS.text, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]} {...rest} />
    </View>
  );
}
const pS = StyleSheet.create({
  pill: { height: 52, borderRadius: 100, backgroundColor: C.fill, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 3, paddingRight: 14 },
  country: { height: 44, borderRadius: 1000, backgroundColor: C.white, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6 },
  flag: { width: 20, height: 20, borderRadius: 10, overflow: 'hidden', flexDirection: 'row', borderWidth: 1, borderColor: C.line },
  text: { flex: 1, height: '100%', ...TY.body, lineHeight: 26, color: C.ink },
});
const inS = StyleSheet.create({
  box: { borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  text: { flex: 1, height: '100%', ...TY.body, color: C.ink },
  flag: { width: 20, height: 20, borderRadius: 10, overflow: 'hidden', flexDirection: 'row', borderWidth: 1, borderColor: C.line },
  div: { width: 1, height: 22, backgroundColor: C.line },
});

export const Pips = ({ res, active, dark, w = 26, n = 3 }: { res: (0 | 1 | undefined)[]; active?: number; dark?: boolean; w?: number; n?: number }) => (
  <View style={{ flexDirection: 'row', gap: 5 }}>
    {Array.from({ length: n }, (_, i) => i).map((i) => {
      const r = res[i];
      const bg = r === 1 ? (dark ? C.success : C.success) : r === 0 ? C.danger : i === active ? (dark ? C.gold : C.primary) : dark ? 'rgba(255,255,255,0.16)' : C.line;
      return <View key={i} style={{ width: w, height: 8, borderRadius: 4, backgroundColor: bg }} />;
    })}
  </View>
);

export const Chip = ({ label, on, onPress }: { label: string; on?: boolean; onPress?: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }}
    style={{ height: 40, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1.5, borderColor: on ? C.ink : C.line, backgroundColor: on ? C.ink : C.surface, justifyContent: 'center' }}>
    <T v="label" c={on ? C.white : C.ink}>{label}</T>
  </Pressable>
);

export const Tile = ({ n, bg, fg, size = 42, r = 14 }: { n: IconName; bg: string; fg: string; size?: number; r?: number }) => (
  <View style={{ width: size, height: size, borderRadius: r, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
    <Icon n={n} c={fg} s={size > 38 ? 22 : 20} />
  </View>
);

export const GoldFace = ({ size, children, style }: { size: number; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) => (
  <LinearGradient colors={['#FFF2C9', C.gold, '#C4840F']} start={{ x: 0.25, y: 0.1 }} end={{ x: 0.85, y: 1 }}
    style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }, styles.goldShadow, style]}>
    {children}
  </LinearGradient>
);

export const Emoji = ({ e, size = 80 }: { e: string; size?: number }) => (
  <Text style={{ fontSize: size, lineHeight: size * 1.2, textAlign: 'center', alignSelf: 'center' }} accessibilityElementsHidden importantForAccessibility="no">{e}</Text>
);

export const Medal = ({ kind, text, icon }: { kind: 'win' | 'lose' | 'neutral' | 'ok'; text?: string; icon?: IconName }) => {
  const inner = icon ? <Icon n={icon} s={40} w={2.4} c={kind === 'lose' ? C.danger : kind === 'ok' ? C.success : kind === 'win' ? C.night : C.primary} />
    : <T v="title" c={kind === 'win' ? C.night : kind === 'lose' ? C.danger : C.primary}>{text}</T>;
  if (kind === 'win') return <GoldFace size={96} style={{ alignSelf: 'center' }}>{inner}</GoldFace>;
  return (
    <View style={{ width: 96, height: 96, borderRadius: 48, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: kind === 'lose' ? C.dangerSoft : kind === 'ok' ? C.successSoft : C.soft }}>
      {inner}
    </View>
  );
};

export const Card = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 14, paddingHorizontal: 16 }, style]}>{children}</View>
);

// ---------- Bottom sheet host ----------
type SheetOpts = { locked?: boolean; onClose?: () => void };
type SheetCtx = { open: (node: React.ReactNode, o?: SheetOpts) => void; close: () => void; isOpen: () => boolean };
const SheetContext = createContext<SheetCtx>(null as unknown as SheetCtx);
export const useSheet = () => useContext(SheetContext);

type ToastCtx = (m: string) => void;
const ToastContext = createContext<ToastCtx>(() => {});
export const useToast = () => useContext(ToastContext);

export function Overlays({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [node, setNode] = useState<React.ReactNode>(null);
  const [visible, setVisible] = useState(false);
  const opts = useRef<SheetOpts>({});
  const openRef = useRef(false);
  const anim = useRef(new Animated.Value(0)).current;
  const kb = useIosKeyboard();
  const { height: winH } = useWindowDimensions();

  const open = useCallback((n: React.ReactNode, o: SheetOpts = {}) => {
    opts.current = o;
    setNode(n);
    openRef.current = true;
    setVisible(true);
    Animated.timing(anim, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [anim]);
  const close = useCallback(() => {
    if (!openRef.current) return;
    openRef.current = false;
    const cb = opts.current.onClose;
    Animated.timing(anim, { toValue: 0, duration: 260, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
      setVisible(false);
      setNode(null);
      cb?.();
    });
  }, [anim]);

  const [msg, setMsg] = useState('');
  const tAnim = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = useCallback((m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    Animated.spring(tAnim, { toValue: 1, useNativeDriver: true }).start();
    timer.current = setTimeout(() => Animated.timing(tAnim, { toValue: 0, duration: 250, useNativeDriver: true }).start(), 2400);
  }, [tAnim]);

  return (
    <SheetContext.Provider value={{ open, close, isOpen: () => openRef.current }}>
      <ToastContext.Provider value={toast}>
        {children}
        {visible && (
          <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(9,14,57,0.5)', opacity: anim }]}>
              <Pressable style={{ flex: 1 }} accessibilityLabel="Close" onPress={() => !opts.current.locked && close()} />
            </Animated.View>
            <Animated.View
              style={[styles.sheet, {
                paddingBottom: kb.open ? 16 : 28 + insets.bottom,
                maxHeight: kb.open ? winH - kb.open - insets.top - 12 : '92%',
                transform: [{ translateY: Animated.subtract(anim.interpolate({ inputRange: [0, 1], outputRange: [700, 0] }), kb.h) }],
              }]}
            >
              <View style={styles.grab} />
              {node}
            </Animated.View>
          </View>
        )}
        <Animated.View pointerEvents="none" style={[styles.toast, { top: insets.top + 8, opacity: tAnim, transform: [{ translateY: tAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }] }]}>
          <T v="label" c={C.white}>{msg}</T>
        </Animated.View>
      </ToastContext.Provider>
    </SheetContext.Provider>
  );
}

// ---------- Tab bar (Study / Course Notes / Spin & Earn / My Profile) — Figma "Tab Bar 4" on Study/Home (216:8853) ----------
export type Tab = 'study' | 'notes' | 'play' | 'profile';
export function TabBar({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const insets = useSafeAreaInsets();
  const items: [Tab, IconName, string, number][] = [['study', 'book', 'Study', 22], ['notes', 'fileCopy', 'Course Notes', 22], ['play', 'gift', 'Spin & Earn', 22], ['profile', 'userCircle', 'My Profile', 24]];
  return (
    <View style={[styles.tabs, { bottom: Math.max(insets.bottom - 2, 16) }]} accessibilityRole="tablist">
      {items.map(([k, ic, label, size]) => {
        const on = tab === k;
        return (
          <Pressable key={k} onPress={() => onTab(k)} style={styles.tab} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }}>
            <View style={[styles.tabPill, on && styles.tabPillOn]}><Icon n={ic} c={on ? C.white : C.ink2} s={size} /></View>
            <T v="caption" c={on ? C.primary : C.ink2} style={[styles.tabLabel, on && { fontFamily: F.b }]} numberOfLines={1}>{label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}
export const TAB_SPACE = 120;

export const Gap = ({ h = 12 }: { h?: number }) => <View style={{ height: h }} />;

export function useInterval(cb: () => void, ms: number | null) {
  const saved = useRef(cb);
  useEffect(() => { saved.current = cb; }, [cb]);
  useEffect(() => {
    if (ms == null) return;
    const id = setInterval(() => saved.current(), ms);
    return () => clearInterval(id);
  }, [ms]);
}

const styles = StyleSheet.create({
  btnShadow: { shadowColor: C.primary, shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  goldShadow: { shadowColor: C.gold, shadowOpacity: 0.55, shadowRadius: 20, shadowOffset: { width: 0, height: 14 }, elevation: 8 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.bg, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 22, paddingTop: 10, maxHeight: '92%' },
  grab: { width: 42, height: 5, borderRadius: 3, backgroundColor: '#D8D3E6', alignSelf: 'center', marginBottom: 14 },
  toast: { position: 'absolute', alignSelf: 'center', backgroundColor: C.ink, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14, zIndex: 99 },
  tabs: { position: 'absolute', left: 16, right: 16, height: 76, backgroundColor: C.white, borderRadius: 26, flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 8, paddingVertical: 10, shadowColor: '#262D85', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 14 }, elevation: 10 },
  tab: { flex: 1, alignItems: 'center', gap: 4 },
  tabPill: { width: 48, height: 32, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  tabPillOn: { backgroundColor: C.primary },
  tabLabel: { fontFamily: F.m, fontSize: 12, lineHeight: 18 },
});
