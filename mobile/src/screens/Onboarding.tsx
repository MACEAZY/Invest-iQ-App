import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { haptic } from '../sound';
import { C, F } from '../theme';
import { T } from '../ui';
import ForgotPassword from './ForgotPassword';
import LoginModal from './Login';

// Figma "New User" section (125:6233): three slides on a grey field. Each has an illustration
// on top and a dark rounded panel with the copy, a pager and "Get Started", which opens
// sign-up. Pixel values are the design's, on a 408×892 frame, and scale down on short screens.
const DW = 408;
const DH = 892;
const PANEL = '#1C1C1C';
const BODY = '#EDEEFF'; // Brand/Tint
const PIP = '#F5EDDA';

type Slide = { title: string; body: string; art: number; size: [number, number]; top: number };
const SLIDES: Slide[] = [
  { title: 'Study. Learn.\nEarn Rewards', body: 'Turn your lecture notes and course materials into quick quizzes. Answer right & get rewarded', art: require('../../assets/splash/study.webp'), size: [330, 330], top: 84 },
  { title: 'Challenge Your\nBrain To Work', body: 'Quizzes built from your own course materials. Score high, climb the board & earn as you go.', art: require('../../assets/splash/challenge.webp'), size: [342, 342], top: 69 },
  { title: 'Free Spins\nEvery Day', body: 'Spin to answer a question and get rewards. The more you study and review your course notes, the more extra spins you unlock!', art: require('../../assets/splash/spins.webp'), size: [330, 361], top: 84 },
];

// The little tab where the panel meets the illustration (Figma "Frame 2121454024")
const Notch = () => (
  <Svg width={73} height={13} viewBox="0 0 73 13">
    <Path d="M1.03028 5.54967C-1.10277 3.56898 0.298732 0 3.20959 0H69.6577C72.6677 0 73.8706 3.88843 71.3864 5.58814C70.5524 6.15879 70.0537 7.10425 70.0537 8.11481V8.57191C70.0537 10.7413 68.295 12.5 66.1256 12.5H6.23178C3.9243 12.5 2.05371 10.6294 2.05371 8.32193V7.89661C2.05371 7.00603 1.68289 6.15567 1.03028 5.54967Z" fill={C.fill} />
    <Rect x={22.0537} y={4.5} width={28} height={2} rx={1} fill={PANEL} />
  </Svg>
);

export default function Onboarding({ onCreate, startLogin }: { onCreate: () => void; startLogin?: boolean }) {
  const insets = useSafeAreaInsets();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const x = useRef(new Animated.Value(0)).current;
  const scroller = useRef<any>(null);
  const [page, setPage] = useState(0);
  const [loginOpen, setLoginOpen] = useState(!!startLogin);
  const [forgot, setForgot] = useState<string | null>(null); // phone typed so far, while Forget Password is open
  const { w, h } = box;

  // Scale: the frame's height drives the layout; width caps it on narrow phones.
  const k = Math.min(1, h / DH, w / DW);
  const bottomGap = Math.max(17, insets.bottom - 8);
  const panelH = Math.min(437 * Math.max(k, 0.82), h * 0.56);
  const panelTop = h - bottomGap - panelH;
  const titleSize = Math.round(48 * Math.max(k, 0.78));

  const goTo = (i: number) => {
    haptic.tap();
    setPage(i);
    scroller.current?.scrollTo({ x: i * w, animated: true });
  };
  const start = () => { haptic.win(); onCreate(); };

  // Auto-advance every 8s, looping back to the first slide. Restarts after every swipe
  // (page changes) and pauses while the login card or Forget Password is open.
  const AUTO_MS = 8000;
  useEffect(() => {
    if (!w || loginOpen || forgot !== null) return;
    const t = setTimeout(() => {
      const next = (page + 1) % SLIDES.length;
      setPage(next);
      scroller.current?.scrollTo({ x: next * w, animated: true });
    }, AUTO_MS);
    return () => clearTimeout(t);
  }, [page, w, loginOpen, forgot]);

  return (
    <View style={{ flex: 1, backgroundColor: C.fill, overflow: 'hidden' }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {w > 0 && (
        <>
          {/* Illustrations cross-fade with a light parallax above the panel */}
          {SLIDES.map((sl, i) => {
            const op = x.interpolate({ inputRange: [(i - 1) * w, i * w, (i + 1) * w], outputRange: [0, 1, 0], extrapolate: 'clamp' });
            const tx = x.interpolate({ inputRange: [(i - 1) * w, i * w, (i + 1) * w], outputRange: [w * 0.25, 0, -w * 0.25] });
            const room = panelTop - Math.max(insets.top, 20) - 8; // space between status bar and panel
            const sc = Math.min(k, room / (sl.size[1] + 10));
            const aw = sl.size[0] * sc, ah = sl.size[1] * sc;
            const top = Math.max(Math.max(insets.top, 20), panelTop - ah - (438 - sl.top - sl.size[1]) * sc);
            return (
              <Animated.View key={i} pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: op, transform: [{ translateX: tx }] }]}>
                <Image source={sl.art} style={{ position: 'absolute', top, left: (w - aw) / 2, width: aw, height: ah }} resizeMode="contain" accessibilityIgnoresInvertColors />
              </Animated.View>
            );
          })}

          {/* Dark panel + notch */}
          <View pointerEvents="none" style={[s.panel, { top: panelTop, height: panelH }]} />
          <View pointerEvents="none" style={[s.notch, { top: panelTop - 5, left: (w - 73) / 2 }]}><Notch /></View>

          {/* Copy pages (swipe) */}
          <Animated.ScrollView
            ref={scroller}
            horizontal pagingEnabled bounces={false} showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            scrollEnabled={!loginOpen}
            style={StyleSheet.absoluteFill}
            onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], {
              useNativeDriver: false,
              listener: (e: { nativeEvent: { contentOffset: { x: number } } }) => {
                const p = Math.max(0, Math.min(SLIDES.length - 1, Math.round(e.nativeEvent.contentOffset.x / w)));
                setPage((cur) => { if (cur !== p) haptic.tick(); return p; });
              },
            })}
          >
            {SLIDES.map((sl, i) => {
              const op = x.interpolate({ inputRange: [(i - 0.6) * w, i * w, (i + 0.6) * w], outputRange: [0, 1, 0], extrapolate: 'clamp' });
              const ty = x.interpolate({ inputRange: [(i - 1) * w, i * w, (i + 1) * w], outputRange: [24, 0, 24], extrapolate: 'clamp' });
              return (
                <View key={i} style={{ width: w, height: h }}>
                  <Animated.View style={{ position: 'absolute', top: panelTop + 40 * Math.max(k, 0.7), left: 24, right: 24, gap: 6, opacity: op, transform: [{ translateY: ty }] }}>
                    <T v="display" c={C.white} style={[s.title, { fontSize: titleSize, lineHeight: Math.round(titleSize * 1.21), letterSpacing: -titleSize * 0.01 }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75} accessibilityRole="header">
                      {sl.title}
                    </T>
                    <T v="body" c={BODY} style={s.body}>{sl.body}</T>
                  </Animated.View>
                </View>
              );
            })}
          </Animated.ScrollView>

          {/* Pager + Get Started (same on every slide) */}
          <View style={[s.bottom, { bottom: bottomGap + 50 * Math.max(k, 0.7) }]} pointerEvents="box-none">
            <View style={s.pager} accessibilityRole="adjustable" accessibilityLabel={`Slide ${page + 1} of ${SLIDES.length}`}>
              {SLIDES.map((_, d) => (
                <Pressable key={d} onPress={() => goTo(d)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Go to slide ${d + 1}`}>
                  <View style={[s.pip, { width: d === page ? 30 : 14 }]} />
                </Pressable>
              ))}
            </View>
            <Pressable onPress={start} accessibilityRole="button" style={({ pressed }) => [s.cta, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
              <T v="bodyStrong" c={C.ink} style={s.ctaText}>Get Started</T>
            </Pressable>
          </View>

          <LoginModal visible={loginOpen} onClose={() => setLoginOpen(false)} onSignUp={onCreate} onForgot={(ph) => setForgot(ph)} />
          {forgot !== null && <ForgotPassword initialPhone={forgot} onClose={() => setForgot(null)} />}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { position: 'absolute', left: 12, right: 12, borderRadius: 36, backgroundColor: PANEL },
  notch: { position: 'absolute' },
  title: { fontFamily: F.b, textAlign: 'center' },
  body: { fontFamily: F.r, fontSize: 15, lineHeight: 22, textAlign: 'center', paddingHorizontal: 12 },
  bottom: { position: 'absolute', left: 36, right: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pager: { flexDirection: 'row', gap: 4, padding: 6, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,232,168,0.05)' },
  pip: { height: 6, borderRadius: 3, backgroundColor: PIP },
  cta: { width: 160, height: 54, borderRadius: 12, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 16, lineHeight: 21 },
});
