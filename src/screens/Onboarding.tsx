import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { AVATARS, RULES } from '../data';
import { haptic } from '../sound';
import { C, F, naira } from '../theme';
import { Logo } from '../brand';
import { Icon, T } from '../ui';

const PHOTOS = [
  require('../../assets/onboarding/slide1.jpg'),
  require('../../assets/onboarding/slide2.jpg'),
  require('../../assets/onboarding/slide3.jpg'),
];

type Slide = { kicker: string; title: [string, string, string]; body: string };
const SLIDES: Slide[] = [
  {
    kicker: 'Spin to become a Genius',
    title: ['Intelligence ', 'pays', ' here.'],
    body: 'We reward sharp minds. Spin the dial, answer questions and level up from Rookie to Genius.',
  },
  {
    kicker: 'Spin · Answer · Earn',
    title: ['Get paid for every\n', 'right', ' answer.'],
    body: `Free daily spins. Answer in ${RULES.qTime} seconds and win. Extra spins are just ${naira(RULES.spinCost)}.`,
  },
  {
    kicker: 'Cash out · Climb the ranks',
    title: ['Prepare for exams\nand get rewarded.', '', ''],
    body: 'Upload your course materials and let AI quiz you on what you’ve studied. Earn rewards for every correct answer.',
  },
];

// Gentle floating motion for the glass cards
function useFloat(delay: number, amp = 6) {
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

const Glass = ({ children, style }: { children: React.ReactNode; style?: object }) => (
  <View style={[s.glass, style]}>{children}</View>
);

function Float({ children, delay, style, x, w, i, depth = 0.6 }: { children: React.ReactNode; delay: number; style: object; x: Animated.Value; w: number; i: number; depth?: number }) {
  const y = useFloat(delay);
  const tx = x.interpolate({ inputRange: [(i - 1) * w, i * w, (i + 1) * w], outputRange: [w * depth, 0, -w * depth] });
  const op = x.interpolate({ inputRange: [(i - 0.6) * w, i * w, (i + 0.6) * w], outputRange: [0, 1, 0], extrapolate: 'clamp' });
  return <Animated.View style={[{ position: 'absolute', opacity: op, transform: [{ translateX: tx }, { translateY: y }] }, style]}>{children}</Animated.View>;
}

// ---- Floating UI that tells each slide's story
function Overlays({ i, x, w, h }: { i: number; x: Animated.Value; w: number; h: number }) {
  const top = h * 0.12;
  if (i === 0)
    return (
      <>
        <Float i={0} x={x} w={w} delay={500} depth={0.5} style={{ top: h * 0.33, left: 16 }}>
          <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 18 }}>
            <View style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}>
              <Svg width={46} height={46} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
                <Circle cx={23} cy={23} r={19} stroke="rgba(255,255,255,0.15)" strokeWidth={5} fill="none" />
                <Circle cx={23} cy={23} r={19} stroke={C.gold} strokeWidth={5} fill="none" strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 19} ${2 * Math.PI * 19}`} strokeDashoffset={2 * Math.PI * 19 * 0.08} />
              </Svg>
              <T v="caption" c={C.white} style={{ fontFamily: F.x }}>92%</T>
            </View>
            <View><T v="caption" c="#CFC6F5">Accuracy</T><T v="bodyStrong" c={C.white}>Top 1% this week</T></View>
          </Glass>
        </Float>
        <Float i={0} x={x} w={w} delay={900} depth={0.7} style={{ top: h * 0.47, right: 22 }}>
          <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 }}>
            <Icon n="star" c={C.gold} fill={C.gold} s={16} />
            <T v="label" c={C.white}>Rookie → Scholar → Genius</T>
          </Glass>
        </Float>
      </>
    );
  if (i === 1)
    return (
      <>
        <Float i={1} x={x} w={w} delay={0} depth={0.5} style={{ top: h * 0.36, left: 28, right: 64, transform: [{ rotate: '-8deg' }] }}>
          <Glass style={{ padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <View style={s.qn}><T v="label" c={C.white}>18</T></View>
              <T v="caption" c="#CFC6F5" style={{ flex: 1 }}>Nigeria · {RULES.qTime}s to answer</T>
              <View style={s.clock}><T v="caption" c={C.white} style={{ fontFamily: F.x }}>6</T></View>
            </View>
            <T v="bodyStrong" c={C.white}>Which city is the “Coal City”?</T>
            <View style={s.answer}><View style={s.ok}><Icon n="check" c={C.white} s={14} w={3} /></View><T v="bodyStrong" c={C.white}>Enugu</T></View>
          </Glass>
        </Float>
      </>
    );
  return (
    <>
      <Float i={2} x={x} w={w} delay={0} depth={0.6} style={{ top: top + 48, left: 16 }}>
        <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 18 }}>
          <View style={[s.tile, { backgroundColor: C.success }]}><Icon n="bank" c={C.white} s={20} /></View>
          <View style={{ minWidth: 170 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }}><T v="caption" c="#CFC6F5">Withdrawal paid</T><T v="caption" c="#CFC6F5">Just now</T></View>
            <T v="heading" c={C.white}>₦2,450 → ****3404 GTBank</T>
          </View>
        </Glass>
      </Float>
      <Float i={2} x={x} w={w} delay={700} depth={0.9} style={{ top: h * 0.4, right: 16 }}>
        <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }}>
          <View>
            <Image source={AVATARS[0]} style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: C.gold }} />
            <View style={s.rank1}><T v="caption" c={C.night} style={{ fontFamily: F.x, fontSize: 10, lineHeight: 12 }}>1</T></View>
          </View>
          <View><T v="label" c={C.white}>Amaka · #1</T><T v="caption" c={C.gold2}>{naira(41500)} this week</T></View>
        </Glass>
      </Float>
      <Float i={2} x={x} w={w} delay={1100} depth={0.5} style={{ top: h * 0.5, left: 20 }}>
        <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 }}>
          <Icon n="bolt" c={C.gold} fill={C.gold} s={16} />
          <T v="label" c={C.white}>Genius! +{naira(RULES.geniusWin)}</T>
        </Glass>
      </Float>
    </>
  );
}

export default function Onboarding({ onCreate, onLogin }: { onCreate: () => void; onLogin: () => void }) {
  const insets = useSafeAreaInsets();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const x = useRef(new Animated.Value(0)).current;
  const scroller = useRef<any>(null);
  const [page, setPage] = useState(0);
  const { w, h } = box;
  const last = page === SLIDES.length - 1;

  const goTo = (i: number) => {
    haptic.tap();
    setPage(i);
    scroller.current?.scrollTo({ x: i * w, animated: true });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.night }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {w > 0 && (
        <>
          {/* Photos with parallax + slow zoom */}
          {PHOTOS.map((src, i) => {
            const op = x.interpolate({ inputRange: [(i - 1) * w, i * w, (i + 1) * w], outputRange: [0, 1, 0], extrapolate: 'clamp' });
            const tx = x.interpolate({ inputRange: [(i - 1) * w, i * w, (i + 1) * w], outputRange: [w * 0.25, 0, -w * 0.25] });
            const sc = x.interpolate({ inputRange: [(i - 1) * w, i * w, (i + 1) * w], outputRange: [1.18, 1.04, 1.18], extrapolate: 'clamp' });
            return (
              <Animated.Image key={i} source={src} resizeMode="cover"
                style={{ position: 'absolute', top: 0, left: 0, width: w, height: h * 0.74, opacity: op, transform: [{ translateX: tx }, { scale: sc }] }} />
            );
          })}
          <LinearGradient pointerEvents="none" colors={['rgba(20,10,56,0.55)', 'rgba(20,10,56,0)']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 140 }} />
          <LinearGradient pointerEvents="none" colors={['rgba(20,10,56,0)', 'rgba(20,10,56,0.75)', C.night]} locations={[0, 0.45, 1]} style={{ position: 'absolute', left: 0, right: 0, top: h * 0.36, height: h * 0.4 }} />

          {/* Pages: floating UI + copy */}
          <Animated.ScrollView
            ref={scroller}
            horizontal pagingEnabled bounces={false} showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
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
                <View key={i} style={{ width: w, height: h }}>
                  <Overlays i={i} x={x} w={w} h={h} />
                  <Animated.View style={{ position: 'absolute', left: 24, right: 24, bottom: insets.bottom + (i === SLIDES.length - 1 ? 150 : 120), opacity: op, transform: [{ translateY: ty }] }}>
                    <View style={s.kicker}>
                      <View style={s.kdot} />
                      <T v="label" c={C.gold2}>{sl.kicker}</T>
                    </View>
                    <T v="display" c={C.white} style={{ fontSize: 34, lineHeight: 40, letterSpacing: -0.4, marginTop: 14 }}>
                      {sl.title[0]}{sl.title[1] ? <T v="display" c={C.gold} style={{ fontSize: 34, lineHeight: 40, letterSpacing: -0.4 }}>{sl.title[1]}</T> : null}{sl.title[2]}
                    </T>
                    <T v="body" c="#CFC6F5" style={{ fontSize: 16, lineHeight: 24, marginTop: 12 }}>{sl.body}</T>
                  </Animated.View>
                </View>
              );
            })}
          </Animated.ScrollView>

          {/* Top bar: brand + skip */}
          <View style={[s.top, { top: insets.top + 10 }]} pointerEvents="box-none">
            <Logo h={22} color={C.white} />
            {!last && (
              <Pressable onPress={() => goTo(SLIDES.length - 1)} hitSlop={12} style={s.skip} accessibilityRole="button">
                <T v="label" c={C.white}>Skip</T>
              </Pressable>
            )}
          </View>

          {/* Bottom: progress + Next, or the account CTAs on the last slide */}
          {last ? (
            <View style={[s.bottomLast, { paddingBottom: insets.bottom + 18 }]}>
              <Pressable onPress={() => { haptic.win(); onCreate(); }} accessibilityRole="button"
                style={({ pressed }) => [s.cta, { alignSelf: 'stretch', justifyContent: 'center', transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
                <LinearGradient colors={['#FFE7A8', C.gold, '#D99A1F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <T v="label" c={C.night} style={{ fontSize: 16 }}>Create Account</T>
                <Icon n="right" c={C.night} s={20} w={2.4} />
              </Pressable>
              <Pressable onPress={() => { haptic.tap(); onLogin(); }} hitSlop={10} accessibilityRole="button" style={{ paddingVertical: 6 }}>
                <T v="label" c={C.white} style={{ fontFamily: F.m, textAlign: 'center' }}>Not New? <T v="label" c={C.gold}>Login Here</T></T>
              </Pressable>
            </View>
          ) : (
            <View style={[s.bottom, { paddingBottom: insets.bottom + 24 }]} pointerEvents="box-none">
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }} accessibilityLabel={`Slide ${page + 1} of ${SLIDES.length}`}>
                {SLIDES.map((_, i) => {
                  const wd = x.interpolate({ inputRange: [(i - 1) * w, i * w, (i + 1) * w], outputRange: [8, 30, 8], extrapolate: 'clamp' });
                  const bg = x.interpolate({ inputRange: [(i - 1) * w, i * w, (i + 1) * w], outputRange: ['rgba(255,255,255,0.25)', C.gold, 'rgba(255,255,255,0.25)'], extrapolate: 'clamp' });
                  return <Animated.View key={i} style={{ height: 8, borderRadius: 4, width: wd, backgroundColor: bg }} />;
                })}
              </View>
              <Pressable onPress={() => goTo(page + 1)} accessibilityRole="button"
                style={({ pressed }) => [s.cta, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
                <LinearGradient colors={['#FFE7A8', C.gold, '#D99A1F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <T v="label" c={C.night} style={{ fontSize: 16 }}>Next</T>
                <Icon n="right" c={C.night} s={20} w={2.4} />
              </Pressable>
            </View>
          )}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  glass: { backgroundColor: 'rgba(20,10,56,0.55)', borderColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 12 } },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, shadowColor: C.gold, shadowOpacity: 0.6, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  qn: { width: 32, height: 32, borderRadius: 10, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  clock: { width: 32, height: 32, borderRadius: 16, borderWidth: 3, borderColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  answer: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, padding: 10, borderRadius: 12, backgroundColor: 'rgba(31,169,113,0.25)', borderWidth: 1.5, borderColor: C.success },
  ok: { width: 24, height: 24, borderRadius: 8, backgroundColor: C.success, alignItems: 'center', justifyContent: 'center' },
  tile: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rank1: { position: 'absolute', right: -3, bottom: -3, width: 16, height: 16, borderRadius: 8, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: C.night },
  top: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 30, height: 30, borderRadius: 10, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  skip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.14)' },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(245,184,61,0.14)', borderWidth: 1, borderColor: 'rgba(245,184,61,0.35)' },
  kdot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.gold },
  bottom: { position: 'absolute', left: 24, right: 24, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bottomLast: { position: 'absolute', left: 16, right: 16, bottom: 0, gap: 14 },
  cta: { height: 58, paddingHorizontal: 26, borderRadius: 18, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 8, shadowColor: C.gold, shadowOpacity: 0.5, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
});
