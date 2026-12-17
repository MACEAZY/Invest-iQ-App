import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Text as SvgText } from 'react-native-svg';
import { AVATARS } from '../data';
import { haptic } from '../sound';
import { C, F, naira } from '../theme';
import { Logo } from '../brand';
import { Icon, T } from '../ui';
import ForgotPassword from './ForgotPassword';
import LoginModal from './Login';

// Figma "New User" section (125:6233): three onboarding slides. Pixel values below are the
// design's, drawn on a 412×892 frame. The login card opens over the slides as a modal.
const W0 = 412;
const PHOTOS = [
  require('../../assets/onboarding/slide1.jpg'),
  require('../../assets/onboarding/slide2.jpg'),
  require('../../assets/onboarding/slide3.jpg'),
];
type Slide = { title: [string, string, string]; body: string; cta: string };
const SLIDES: Slide[] = [
  { title: ['Intelligence ', 'pays ', 'here.'], body: 'Turn your lecture notes and materials into practice quizzes. Every five correct answers earn you a bonus spin.', cta: 'Next' },
  { title: ['Daily Free Spins', '', ''], body: 'You get free spins everyday. Spin to answer a question and get rewards. Review your course notes and earn extra spins.', cta: 'Next' },
  { title: ['Rookie to Genius', '', ''], body: 'Every correct answer brings you closer to the next rank. Keep studying and see how far you can climb.', cta: 'Create Account' },
];
const FADE_STOPS = ['rgba(20,10,56,0)', 'rgba(20,10,56,0.78)', C.night] as const;

// Gentle floating motion for the glass cards
function useFloat(delay: number, amp = 5) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1800, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  return v.interpolate({ inputRange: [0, 1], outputRange: [0, -amp] });
}

function Float({ children, delay, style, x, w, i, depth = 0.6, rotate, ox = 0, oy = 0 }: { children: React.ReactNode; delay: number; style: object; x: Animated.Value; w: number; i: number; depth?: number; rotate?: string; ox?: number; oy?: number }) {
  const y = useFloat(delay);
  const tx = x.interpolate({ inputRange: [(i - 1) * w, i * w, (i + 1) * w], outputRange: [w * depth, 0, -w * depth] });
  const op = x.interpolate({ inputRange: [(i - 0.6) * w, i * w, (i + 0.6) * w], outputRange: [0, 1, 0], extrapolate: 'clamp' });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', opacity: op, transform: [{ translateX: ox }, { translateY: oy }, { translateX: tx }, { translateY: y }, ...(rotate ? [{ rotate }] : [])] }, style]}>{children}</Animated.View>;
}

const Glass = ({ children, style }: { children: React.ReactNode; style?: object }) => <View style={[s.glass, style]}>{children}</View>;

// ---- Slide 2 hero art: the dial's rings and numerals (Figma "Hero art", 70% opacity)
function DialArt() {
  const W = 412, H = 430, cx = 255, cy = 335;
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0.5, top: 0, opacity: 0.7 }}>
      {[[300, 0.1], [240, 0.16]].map(([r, o]) => <Circle key={r} cx={cx} cy={cy} r={r} stroke="#fff" strokeOpacity={o} strokeWidth={1.5} fill="none" />)}
      {Array.from({ length: 30 }, (_, i) => {
        const deg = i * 12 - 150, a = (deg * Math.PI) / 180, hl = i === 12;
        const dx = cx + 240 * Math.cos(a), dy = cy + 240 * Math.sin(a);
        const x = cx + 275 * Math.cos(a), y = cy + 275 * Math.sin(a);
        if (y < -40 || y > H + 40) return null;
        return (
          <G key={i}>
            <Circle cx={dx} cy={dy} r={hl ? 5 : 3} fill={hl ? C.gold : '#fff'} fillOpacity={hl ? 1 : 0.5} />
            <SvgText x={x} y={y + 10} transform={`rotate(${deg + 90} ${x} ${y})`} textAnchor="middle" fontFamily={F.b} fontWeight="700" fontSize={28} letterSpacing={-0.28} fill="#fff" fillOpacity={0.22}>
              {String(i + 1).padStart(2, '0')}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

// ---- Photo layers, per slide (positions from the design)
function Backdrop({ i, w }: { i: number; w: number }) {
  const photo = i === 0 ? { left: 0, top: 0, width: w, height: 660 } : i === 1 ? { left: -0.5, top: 0, width: w, height: 635 } : { left: -8.75, top: -4, width: w + 15, height: 496 };
  const fade = i === 0 ? { top: 300, height: 380 } : i === 1 ? { top: 472, height: 177 } : { top: 367, height: 133 };
  return (
    <>
      <Image source={PHOTOS[i]} resizeMode="cover" style={[{ position: 'absolute' }, photo]} />
      {i === 1 && <DialArt />}
      <LinearGradient pointerEvents="none" colors={['rgba(20,10,56,0.55)', 'rgba(20,10,56,0)']} style={s.topFade} />
      {i === 2 && <LinearGradient pointerEvents="none" colors={['rgba(20,10,56,0.55)', 'rgba(20,10,56,0)']} style={s.topFade} />}
      <LinearGradient pointerEvents="none" colors={[...FADE_STOPS]} locations={[0, 0.45, 1]} style={{ position: 'absolute', left: 0, right: 0, ...fade }} />
    </>
  );
}

// ---- Floating UI that tells each slide's story
// Cards are placed from the 412x917 design frame. Copy is bottom-anchored, so shift the
// cards by the same amount the screen is shorter/taller, and centre them across width.
const DESIGN_W = 412;
const DESIGN_H = 917;
function Overlays({ i, x, w, h }: { i: number; x: Animated.Value; w: number; h: number }) {
  const oy = Math.max(-150, Math.min(40, h - DESIGN_H));
  const ox = Math.max(-20, Math.min(40, (w - DESIGN_W) / 2));
  if (i === 0)
    return (
      <Float ox={ox} oy={oy} i={0} x={x} w={w} delay={500} depth={0.5} style={{ top: 374, left: 120 }}>
        <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingRight: 18, paddingVertical: 12 }}>
          <View style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={46} height={46} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
              <Circle cx={23} cy={23} r={20.5} stroke="rgba(255,255,255,0.15)" strokeWidth={5} fill="none" />
              <Circle cx={23} cy={23} r={20.5} stroke={C.gold} strokeWidth={5} fill="none" strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 20.5} ${2 * Math.PI * 20.5}`} strokeDashoffset={2 * Math.PI * 20.5 * 0.08} />
            </Svg>
            <T v="caption" c={C.white} style={{ fontFamily: F.b }}>92%</T>
          </View>
          <View>
            <T v="caption" c={C.lav}>Accuracy</T>
            <T v="bodyStrong" c={C.white} style={{ lineHeight: 26 }}>Top 1% this week</T>
          </View>
        </Glass>
      </Float>
    );
  if (i === 1)
    return (
      <Float ox={ox} oy={oy} i={1} x={x} w={w} delay={0} depth={0.5} style={{ top: 282, left: 29.5 }}>
        <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingRight: 18, paddingVertical: 12 }}>
          <View style={[s.tile, { backgroundColor: C.success }]}><Icon n="bank" c={C.white} s={20} /></View>
          <View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T v="caption" c={C.lav}>Study Reward</T>
              <T v="caption" c={C.lav}>Just now</T>
            </View>
            <T v="heading" c={C.white} style={{ lineHeight: 26 }}>{naira(1500)} → ****3404 GTBank</T>
          </View>
        </Glass>
      </Float>
    );
  return (
    <>
      <Float ox={ox} oy={oy} i={2} x={x} w={w} delay={0} depth={0.6} rotate="-7.5deg" style={{ top: 272.4, left: 47.7, width: 196 }}>
        <View style={s.qcard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4.027 }}>
            <T v="caption" c={C.white} style={{ fontFamily: F.s, fontSize: 8.053, lineHeight: 12.08 }}>Who studied conditioning in dogs?</T>
            <View style={{ width: 21.475, height: 21.475, alignItems: 'center', justifyContent: 'center' }}>
              <Svg width={21.475} height={21.475} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
                <Circle cx={10.74} cy={10.74} r={9.2} stroke="rgba(255,255,255,0.15)" strokeWidth={2.7} fill="none" />
                <Circle cx={10.74} cy={10.74} r={9.2} stroke={C.gold} strokeWidth={2.7} fill="none" strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 9.2} ${2 * Math.PI * 9.2}`} strokeDashoffset={2 * Math.PI * 9.2 * 0.36} />
              </Svg>
              <T v="caption" c={C.white} style={{ fontFamily: F.b, fontSize: 8.053, lineHeight: 12.08 }}>6</T>
            </View>
          </View>
          <View style={s.qanswer}>
            <View style={s.qtick}><Icon n="check" c={C.white} s={9.395} w={3} /></View>
            <T v="caption" c={C.white} style={{ fontFamily: F.s, fontSize: 8.053, lineHeight: 12.08 }}>Ivan Pavlov</T>
          </View>
        </View>
      </Float>
      <Float ox={ox} oy={oy} i={2} x={x} w={w} delay={700} depth={0.9} rotate="-8.39deg" style={{ top: 405.5, left: 205.3 }}>
        <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 12, paddingRight: 16, paddingVertical: 10 }}>
          <View>
            <Image source={AVATARS[0]} style={{ width: 38, height: 38, borderRadius: 19 }} />
            <View style={s.rank1}><T v="caption" c={C.night} style={{ fontFamily: F.b, fontSize: 10, lineHeight: 14 }}>1</T></View>
          </View>
          <View>
            <T v="label" c={C.white}>Amaka</T>
            <T v="caption" c={C.gold}>{naira(2400)} this week</T>
          </View>
        </Glass>
      </Float>
    </>
  );
}

export default function Onboarding({ onCreate, startLogin }: { onCreate: () => void; startLogin?: boolean }) {
  const insets = useSafeAreaInsets();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const x = useRef(new Animated.Value(0)).current;
  const scroller = useRef<any>(null);
  const [page, setPage] = useState(0);
  const [loginOpen, setLoginOpen] = useState(!!startLogin);
  const [forgot, setForgot] = useState<string | null>(null); // phone typed so far, while Forget Password is open
  const { w } = box;
  const last = page === SLIDES.length - 1;
  const homeInset = Math.max(insets.bottom, 34);
  const topInset = Math.max(insets.top, 59);

  const goTo = (i: number) => {
    haptic.tap();
    setPage(i);
    scroller.current?.scrollTo({ x: i * w, animated: true });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.night }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {w > 0 && (
        <>
          {/* Photos + fades, cross-fading with a light parallax */}
          {SLIDES.map((_, i) => {
            const op = x.interpolate({ inputRange: [(i - 1) * w, i * w, (i + 1) * w], outputRange: [0, 1, 0], extrapolate: 'clamp' });
            const tx = x.interpolate({ inputRange: [(i - 1) * w, i * w, (i + 1) * w], outputRange: [w * 0.2, 0, -w * 0.2] });
            return (
              <Animated.View key={i} pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: op, transform: [{ translateX: tx }] }]}>
                <Backdrop i={i} w={w} />
              </Animated.View>
            );
          })}

          {/* Pages: floating UI + progress + copy */}
          <Animated.ScrollView
            ref={scroller}
            horizontal pagingEnabled bounces={false} showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            scrollEnabled={!loginOpen}
            onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], { useNativeDriver: false })}
            onMomentumScrollEnd={(e) => {
              const p = Math.round(e.nativeEvent.contentOffset.x / w);
              if (p !== page) haptic.tick();
              setPage(p);
            }}
            onScrollEndDrag={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / w))}
          >
            {SLIDES.map((sl, i) => {
              const ty = x.interpolate({ inputRange: [(i - 1) * w, i * w, (i + 1) * w], outputRange: [40, 0, 40], extrapolate: 'clamp' });
              const op = x.interpolate({ inputRange: [(i - 0.5) * w, i * w, (i + 0.5) * w], outputRange: [0, 1, 0], extrapolate: 'clamp' });
              return (
                <View key={i} style={{ width: w, height: box.h }}>
                  <Overlays i={i} x={x} w={w} h={box.h} />
                  <Animated.View style={{ position: 'absolute', left: 24, right: 24, bottom: homeInset + 38 + 132 + 32, gap: 12, opacity: op, transform: [{ translateY: ty }] }}>
                    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }} accessibilityLabel={`Slide ${i + 1} of ${SLIDES.length}`}>
                      {SLIDES.map((_, d) => {
                        const on = d === page;
                        return <View key={d} style={{ height: 8, borderRadius: 4, width: on ? 30 : 8, backgroundColor: on ? C.gold : 'rgba(255,255,255,0.25)' }} />;
                      })}
                    </View>
                    <View style={{ gap: 8 }}>
                      <T v="display" c={C.white} style={s.h1}>
                        {sl.title[0]}{sl.title[1] ? <T v="display" c={C.gold} style={s.h1}>{sl.title[1]}</T> : null}{sl.title[2]}
                      </T>
                      <T v="body" c={C.lav} style={{ lineHeight: 26 }}>{sl.body}</T>
                    </View>
                  </Animated.View>
                </View>
              );
            })}
          </Animated.ScrollView>

          {/* Top bar: wordmark + skip (hidden on the last slide) */}
          <View style={[s.top, { top: topInset + 25 }]} pointerEvents="box-none">
            <Logo h={21.21} color={C.white} />
          </View>
          {!last && (
            <Pressable onPress={() => goTo(SLIDES.length - 1)} hitSlop={12} style={[s.skip, { top: topInset + 12 }]} accessibilityRole="button">
              <T v="label" c={C.white} style={{ lineHeight: 24 }}>Skip</T>
            </Pressable>
          )}

          {/* Bottom: gold CTA + "Not New? Login Here" */}
          <View style={[s.bottom, { bottom: homeInset + 38 }]}>
            <Pressable onPress={() => { if (last) { haptic.win(); onCreate(); } else goTo(page + 1); }} accessibilityRole="button"
              style={({ pressed }) => [s.cta, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
              <LinearGradient colors={['#FFE8A8', C.gold, '#D9991F', '#D9991F']} locations={[0, 0.357, 0.714, 1]} start={{ x: 0.475, y: -0.474 }} end={{ x: 0.525, y: 1.474 }} style={StyleSheet.absoluteFill} />
              <T v="heading" c={C.night} style={{ lineHeight: 26 }}>{SLIDES[page].cta}</T>
            </Pressable>
            <Pressable onPress={() => { haptic.tap(); setLoginOpen(true); }} accessibilityRole="button" style={s.login}>
              <T v="heading" c={C.white} style={{ lineHeight: 26 }}>Not New? <T v="heading" c={C.gold} style={{ lineHeight: 26 }}>Login Here</T></T>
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
  glass: { backgroundColor: 'rgba(20,10,56,0.55)', borderColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderRadius: 18, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 12 } },
  tile: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rank1: { position: 'absolute', right: -3, bottom: -3, width: 16, height: 16, borderRadius: 8, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: C.night },
  qcard: { backgroundColor: 'rgba(20,10,56,0.55)', borderColor: 'rgba(255,255,255,0.18)', borderWidth: 0.671, borderRadius: 14, padding: 9.395, gap: 6.711, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 13.4, shadowOffset: { width: 0, height: 8 } },
  qanswer: { flexDirection: 'row', alignItems: 'center', gap: 5.369, padding: 4.027, borderRadius: 8.053, backgroundColor: 'rgba(31,168,112,0.25)', borderWidth: 1.007, borderColor: 'rgba(31,169,113,0.2)' },
  qtick: { padding: 2.684, borderRadius: 5.369, backgroundColor: C.success },
  topFade: { position: 'absolute', top: 0, left: 0, right: 0, height: 140 },
  top: { position: 'absolute', left: 20 },
  skip: { position: 'absolute', right: 23, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.14)' },
  h1: { fontSize: 36, lineHeight: 46, letterSpacing: -0.36 },
  bottom: { position: 'absolute', left: 24, right: 24, gap: 20 },
  cta: { height: 58, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26 },
  login: { height: 54, borderRadius: 16, backgroundColor: C.night, alignItems: 'center', justifyContent: 'center' },
});
