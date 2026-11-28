// Hand-drawn, glossy "3D" illustrations for the Study banners (react-native-svg, no image files).
import React, { useId } from 'react';
import { View, ViewStyle, StyleProp } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient as LG, Path, Polygon, RadialGradient as RG, Rect, Stop, Text as SvgText } from 'react-native-svg';

type P = { size?: number; style?: StyleProp<ViewStyle>; rotate?: number };
const useUid = () => useId().replace(/[^a-zA-Z0-9]/g, '');
const wrap = (size: number, h: number, style: StyleProp<ViewStyle>, rotate: number | undefined, el: React.ReactNode) => (
  <View pointerEvents="none" accessible={false} style={[{ width: size, height: h }, rotate ? { transform: [{ rotate: `${rotate}deg` }] } : null, style]}>{el}</View>
);

/** One shiny gold coin with an embossed star. */
export function Coin({ size = 48, style, rotate }: P) {
  const u = useUid();
  return wrap(size, size, style, rotate,
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RG id={`f${u}`} cx="38%" cy="32%" r="70%"><Stop offset="0" stopColor="#FFF1B8" /><Stop offset="0.45" stopColor="#FFC93D" /><Stop offset="1" stopColor="#E09A12" /></RG>
        <LG id={`e${u}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#D98C0B" /><Stop offset="1" stopColor="#A9670A" /></LG>
      </Defs>
      <Ellipse cx="50" cy="56" rx="44" ry="40" fill={`url(#e${u})`} />
      <Ellipse cx="50" cy="48" rx="44" ry="40" fill={`url(#f${u})`} />
      <Ellipse cx="50" cy="48" rx="33" ry="30" fill="none" stroke="#E8A21A" strokeWidth="3" />
      <Path d="M50 30 l5.4 11 12 1.7 -8.7 8.4 2 12 -10.7-5.7 -10.7 5.7 2-12 -8.7-8.4 12-1.7z" fill="#F0A91C" />
      <Path d="M50 28 l5.4 11 12 1.7 -8.7 8.4 2 12 -10.7-5.7 -10.7 5.7 2-12 -8.7-8.4 12-1.7z" fill="#FFE07A" />
      <Ellipse cx="34" cy="28" rx="10" ry="5" fill="#FFFFFF" opacity="0.55" transform="rotate(-30 34 28)" />
    </Svg>);
}

/** Stack of three coins. */
export const CoinStack = ({ size = 64, style, rotate }: P) => wrap(size, size, style, rotate,
  <View style={{ flex: 1 }}>
    <Coin size={size * 0.78} style={{ position: 'absolute', left: 0, top: size * 0.22 }} />
    <Coin size={size * 0.78} style={{ position: 'absolute', left: size * 0.04, top: size * 0.11 }} />
    <Coin size={size * 0.78} style={{ position: 'absolute', left: size * 0.1, top: 0 }} />
  </View>);

/** Violet coupon ticket with a percent sign (or a label like "Free"). */
export function Ticket({ size = 80, style, rotate = -14, label = '%', from = '#7B5BE8', to = '#5C35D5', edge = '#3B1E9E', ink = '#FFFFFF' }: P & { label?: string; from?: string; to?: string; edge?: string; ink?: string }) {
  const u = useUid();
  const w = 100, h = 66, r = 10, n = 9;
  const d = `M${r} 0 H${w - r} A${r} ${r} 0 0 1 ${w} ${r} V${h / 2 - n} A${n} ${n} 0 0 0 ${w} ${h / 2 + n} V${h - r} A${r} ${r} 0 0 1 ${w - r} ${h} H${r} A${r} ${r} 0 0 1 0 ${h - r} V${h / 2 + n} A${n} ${n} 0 0 0 0 ${h / 2 - n} V${r} A${r} ${r} 0 0 1 ${r} 0 Z`;
  return wrap(size, size * 0.8, style, rotate,
    <Svg width={size} height={size * 0.8} viewBox="-4 -6 108 86">
      <Defs><LG id={`t${u}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={from} /><Stop offset="1" stopColor={to} /></LG></Defs>
      <Path d={d} fill={edge} transform="translate(0 7)" />
      <Path d={d} fill={`url(#t${u})`} />
      <Path d={`M72 8 V${h - 8}`} stroke={ink} strokeOpacity="0.45" strokeWidth="2.5" strokeDasharray="4 5" strokeLinecap="round" />
      <Rect x="6" y="5" width="56" height="9" rx="4.5" fill="#FFFFFF" opacity="0.22" />
      <SvgText x="38" y={label === '%' ? 46 : 42} fill={ink} fontSize={label === '%' ? 34 : 18} fontWeight="800" textAnchor="middle">{label}</SvgText>
    </Svg>);
}

/** Faceted diamond — our premium mark, drawn big. */
export function Gem({ size = 72, style, rotate }: P) {
  const u = useUid();
  const T1 = '25,12', T2 = '50,12', T3 = '75,12', G0 = '4,34', G1 = '34,34', G2 = '66,34', G3 = '96,34', C = '50,94';
  const facets: [string, string][] = [
    [`${T1} ${G0} ${G1}`, '#BFE6FF'], [`${T1} ${T2} ${G1}`, '#E6F6FF'], [`${T2} ${G1} ${G2}`, '#9ED6FF'], [`${T2} ${T3} ${G2}`, '#D7EEFF'], [`${T3} ${G2} ${G3}`, '#8EC5FF'],
    [`${G0} ${G1} ${C}`, '#7FB6FF'], [`${G1} ${G2} ${C}`, '#A99CFF'], [`${G2} ${G3} ${C}`, '#7B5BE8'],
  ];
  return wrap(size, size, style, rotate,
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs><RG id={`g${u}`} cx="50%" cy="60%" r="50%"><Stop offset="0" stopColor="#B9A6FF" stopOpacity="0.55" /><Stop offset="1" stopColor="#B9A6FF" stopOpacity="0" /></RG></Defs>
      <Circle cx="50" cy="56" r="48" fill={`url(#g${u})`} />
      {facets.map(([pts, c], i) => <Polygon key={i} points={pts} fill={c} stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1" strokeLinejoin="round" />)}
      <Path d="M80 6 l2.5 6.5 6.5 2.5 -6.5 2.5 -2.5 6.5 -2.5-6.5 -6.5-2.5 6.5-2.5z" fill="#FFFFFF" />
      <Path d="M14 54 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6-4 -4-1.6 4-1.6z" fill="#FFFFFF" opacity="0.9" />
    </Svg>);
}

/** Orange hexagon badge with a white crown. */
export function CrownBadge({ size = 64, style, rotate = -10 }: P) {
  const u = useUid();
  const hex = '50,8 88,30 88,70 50,92 12,70 12,30';
  return wrap(size, size, style, rotate,
    <Svg width={size} height={size} viewBox="0 0 100 106">
      <Defs><LG id={`c${u}`} x1="0" y1="0" x2="0.6" y2="1"><Stop offset="0" stopColor="#FFC65C" /><Stop offset="1" stopColor="#FF8A1F" /></LG></Defs>
      <Polygon points={hex} fill="#D9650B" stroke="#D9650B" strokeWidth="14" strokeLinejoin="round" transform="translate(0 8)" />
      <Polygon points={hex} fill={`url(#c${u})`} stroke={`url(#c${u})`} strokeWidth="14" strokeLinejoin="round" />
      <Path d="M30 64 L26 38 L40 50 L50 32 L60 50 L74 38 L70 64 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="4" strokeLinejoin="round" />
      <Rect x="30" y="68" width="40" height="7" rx="3.5" fill="#FFFFFF" />
      <Path d="M20 30 Q30 16 50 12" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" fill="none" />
    </Svg>);
}

/** Bright two-tone flame. */
export function Flame({ size = 56, style, rotate }: P) {
  const u = useUid();
  return wrap(size, size, style, rotate,
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LG id={`o${u}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFB347" /><Stop offset="1" stopColor="#F2542D" /></LG>
        <LG id={`i${u}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFF3A8" /><Stop offset="1" stopColor="#FFC93D" /></LG>
      </Defs>
      <Path d="M50 4 C58 22 80 34 80 60 C80 80 66 96 50 96 C34 96 20 82 20 62 C20 46 30 38 34 26 C40 36 44 40 46 44 C48 30 46 16 50 4Z" fill={`url(#o${u})`} />
      <Path d="M50 46 C56 56 66 62 66 76 C66 88 58 94 50 94 C41 94 34 88 34 78 C34 68 40 64 44 56 C46 62 48 64 49 66 C50 58 48 52 50 46Z" fill={`url(#i${u})`} />
      <Ellipse cx="36" cy="58" rx="4" ry="9" fill="#FFFFFF" opacity="0.35" transform="rotate(20 36 58)" />
    </Svg>);
}

/** White envelope (used in pairs on the invite banner). */
export function Envelope({ size = 120, style, rotate }: P) {
  const u = useUid();
  return wrap(size, size * 0.72, style, rotate,
    <Svg width={size} height={size * 0.72} viewBox="0 0 140 100">
      <Defs><LG id={`v${u}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFFFFF" /><Stop offset="1" stopColor="#ECE6FB" /></LG></Defs>
      <Rect x="2" y="6" width="136" height="92" rx="12" fill="#D8CEF6" />
      <Rect x="2" y="2" width="136" height="92" rx="12" fill={`url(#v${u})`} />
      <Path d="M6 88 L58 50 M134 88 L82 50" stroke="#DCD3F5" strokeWidth="2.5" strokeLinecap="round" />
      <Path d="M8 8 L64 54 Q70 59 76 54 L132 8" fill="#F6F3FF" stroke="#E2DAF7" strokeWidth="2.5" strokeLinejoin="round" />
    </Svg>);
}

/** Laurel branch (mirror with flip). */
export function Laurel({ size = 40, color = '#E2A21A', flip, style }: P & { color?: string; flip?: boolean }) {
  const P0 = [44, 96], P1 = [4, 62], P2 = [30, 6];
  const pt = (t: number) => [0, 1].map((k) => (1 - t) ** 2 * P0[k] + 2 * (1 - t) * t * P1[k] + t * t * P2[k]);
  const tan = (t: number) => [0, 1].map((k) => 2 * (1 - t) * (P1[k] - P0[k]) + 2 * t * (P2[k] - P1[k]));
  const leaves: { x: number; y: number; a: number; s: number }[] = [];
  [0.12, 0.3, 0.48, 0.66, 0.84].forEach((t) => {
    const [x, y] = pt(t); const [dx, dy] = tan(t); const L = Math.hypot(dx, dy); const ux = dx / L, uy = dy / L;
    const deg = (Math.atan2(uy, ux) * 180) / Math.PI;
    leaves.push({ x: x - uy * 7 + ux * 3, y: y + ux * 7 + uy * 3, a: deg - 35, s: 1 }); // outer leaf
    leaves.push({ x: x + uy * 6 + ux * 3, y: y - ux * 6 + uy * 3, a: deg + 35, s: 0.8 }); // inner leaf
  });
  const [tx, ty] = pt(1);
  return wrap(size * 0.6, size, style, undefined,
    <Svg width={size * 0.6} height={size} viewBox="0 0 60 100" style={flip ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Path d={`M${P0[0]} ${P0[1]} Q${P1[0]} ${P1[1]} ${P2[0]} ${P2[1]}`} stroke={color} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      {leaves.map((l, i) => <Ellipse key={i} cx={l.x} cy={l.y} rx={10 * l.s} ry={4.6 * l.s} fill={color} transform={`rotate(${l.a} ${l.x} ${l.y})`} />)}
      <Ellipse cx={tx} cy={ty - 2} rx="4.6" ry="10" fill={color} transform={`rotate(20 ${tx} ${ty})`} />
    </Svg>);
}

/** Stack of books with a pencil — exam prep. */
export function Books({ size = 110, style, rotate }: P) {
  return wrap(size, size * 0.9, style, rotate,
    <Svg width={size} height={size * 0.9} viewBox="0 0 120 108">
      <Rect x="14" y="76" width="92" height="24" rx="6" fill="#3B1E9E" /><Rect x="14" y="72" width="92" height="24" rx="6" fill="#5C35D5" /><Rect x="20" y="78" width="80" height="6" rx="3" fill="#FFF8E7" />
      <Rect x="22" y="52" width="80" height="22" rx="6" fill="#C4561A" /><Rect x="22" y="48" width="80" height="22" rx="6" fill="#FF8A3D" /><Rect x="28" y="54" width="68" height="5" rx="2.5" fill="#FFF8E7" />
      <Rect x="18" y="30" width="84" height="20" rx="6" fill="#178A5B" /><Rect x="18" y="26" width="84" height="20" rx="6" fill="#2BC48A" /><Rect x="24" y="31" width="72" height="5" rx="2.5" fill="#FFF8E7" />
      <G transform="rotate(28 84 20)">
        <Rect x="78" y="-10" width="12" height="52" rx="3" fill="#F5B83D" /><Rect x="78" y="-14" width="12" height="8" rx="3" fill="#FF7A9A" />
        <Path d="M78 42 L84 54 L90 42Z" fill="#FBE3B6" /><Path d="M82.5 50 L84 54 L85.5 50Z" fill="#211B35" />
      </G>
    </Svg>);
}

/** Simple podium with three steps (the middle is tallest). */
export const Podium = ({ w = 120, h = 70, color = '#FBE7A6' }: { w?: number; h?: number; color?: string }) => (
  <Svg width={w} height={h} viewBox="0 0 120 70">
    <Rect x="2" y="30" width="36" height="40" rx="6" fill={color} />
    <Rect x="42" y="6" width="36" height="64" rx="6" fill={color} />
    <Rect x="82" y="22" width="36" height="48" rx="6" fill={color} />
  </Svg>
);

/** Soft rays behind a highlight (leaderboard card). */
export const Rays = ({ w, h, color = '#FFFFFF' }: { w: number; h: number; color?: string }) => {
  const cx = w / 2, cy = h * 0.25, R = Math.max(w, h);
  return (
    <Svg width={w} height={h} style={{ position: 'absolute' }} pointerEvents="none">
      {Array.from({ length: 16 }, (_, i) => {
        const a0 = (i / 16) * Math.PI * 2, a1 = a0 + Math.PI / 32;
        return <Path key={i} d={`M${cx} ${cy} L${cx + R * Math.cos(a0)} ${cy + R * Math.sin(a0)} L${cx + R * Math.cos(a1)} ${cy + R * Math.sin(a1)}Z`} fill={color} opacity={0.22} />;
      })}
    </Svg>
  );
};
