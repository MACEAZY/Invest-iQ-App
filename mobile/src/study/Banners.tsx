// Smart banner for the Study home.
// - Mandatory banners (setup steps, due check-ins, a streak about to break) stay pinned until the
//   student does the thing, taps "Do this later" or swipes the card away to the left. A snoozed
//   banner comes back the next day.
// - Everything else lives in a swipeable carousel that also auto-advances every 5 minutes.
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, LayoutAnimation, PanResponder, Platform, Pressable, ScrollView, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useNav } from '../nav';
import { State, useStore } from '../store';
import { C, F } from '../theme';
import { Avatar, Btn, Icon, IconName, T } from '../ui';
import { Books, Coin, CrownBadge, Envelope, Flame, Gem, Laurel, Podium, Rays, Ticket } from './Art';
import { STUDY } from './content';
import { liveStreak, practisedToday } from './logic';
import { PremiumIcon, usePaywall } from './Paywall';

export const ROTATE_MS = 5 * 60 * 1000;
const dayKey = () => new Date().toDateString();
const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' });

export type BannerId =
  | 'courses' | 'firstUpload' | 'checkin' | 'streakRisk' // mandatory
  | 'outOfUploads' | 'spinPromo' | 'rank' | 'proStrip' | 'examPrep' | 'invite' | 'spinStrip' | 'weekly' | 'proGlow' | 'laurel'
  | 'pro' | 'spinReady' | 'nearSpin' | 'practiseDeck' | 'genius' | 'photoTip';

export const MANDATORY: BannerId[] = ['courses', 'checkin', 'streakRisk', 'firstUpload'];

/** "Ahead of X% of students" — a stand-in until the leaderboard has real cohort data. */
export const aheadPct = (s: State) => Math.max(12, Math.min(96, 35 + Math.round(s.life.correct * 0.8)));

/** Which banners apply right now, mandatory ones first (in priority order). */
export function bannersFor(s: State, now = Date.now()) {
  const acad = s.acad;
  const streak = liveStreak(s);
  const snoozed = (id: BannerId) => s.bannerLater?.[id] === dayKey();
  const m: BannerId[] = [];
  if (acad && acad.courses.length === 0) m.push('courses');
  if (s.reviews.some((r) => r.status !== 'passed' && r.dueAt <= now)) m.push('checkin');
  if (streak > 0 && !practisedToday(s) && new Date(now).getHours() >= 18) m.push('streakRisk');
  if (acad && acad.courses.length > 0 && s.decks.length === 0 && (s.pro || s.freeUploads > 0)) m.push('firstUpload');

  const r: BannerId[] = [];
  if (!s.pro && s.freeUploads <= 0) r.push('outOfUploads');
  r.push('spinPromo', 'rank');
  if (!s.pro) r.push('proStrip');
  r.push('examPrep', 'invite', 'spinStrip', 'weekly');
  if (!s.pro) r.push('proGlow');
  if (!s.pro && s.freeUploads > 0 && s.decks.length > 0) r.push('pro');
  if (s.bonusSpins > 0) r.push('spinReady');
  else if (s.correctBank > 0) r.push('nearSpin');
  r.push('laurel');
  if (s.decks.some((d) => d.attempts === 0)) r.push('practiseDeck');
  if (streak > 0 && streak < STUDY.discountFrom) r.push('genius');
  r.push('photoTip');
  return { mandatory: m.filter((id) => !snoozed(id)), rotating: r };
}

export default function SmartBanner() {
  const { s, set } = useStore();
  const { width: screenW } = useWindowDimensions();
  const [W, setW] = useState(Math.min(screenW, 440));
  const { mandatory, rotating } = bannersFor(s);
  const pinned = mandatory[0];

  // ---- pinned: swipe left (or tap "Do this later") to put it off until tomorrow
  const slide = useRef(new Animated.Value(0)).current;
  const pinnedRef = useRef(pinned);
  pinnedRef.current = pinned;
  const later = () => {
    const id = pinnedRef.current;
    Animated.timing(slide, { toValue: -(W + 40), duration: 300, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      set((p) => ({ ...p, bannerLater: { ...(p.bannerLater ?? {}), [id]: dayKey() } }));
      slide.setValue(0);
    });
  };
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
    onPanResponderMove: (_, g) => slide.setValue(g.dx < 0 ? g.dx : g.dx * 0.15),
    onPanResponderRelease: (_, g) => {
      if (g.dx < -W * 0.3 || g.vx < -0.7) later();
      else Animated.spring(slide, { toValue: 0, useNativeDriver: true, bounciness: 8 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(slide, { toValue: 0, useNativeDriver: true }).start(),
  }), [W]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- carousel
  const ref = useRef<any>(null);
  const [idx, setIdx] = useState(0);
  const [hs, setHs] = useState<Record<string, number>>({});
  const n = rotating.length;
  const cur = Math.min(idx, n - 1);
  const go = (i: number, animated = true) => {
    const k = ((i % n) + n) % n;
    ref.current?.scrollTo({ x: k * W, animated });
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIdx(k);
  };
  // advance every 5 minutes (aligned to the clock, so it feels the same across app opens)
  const slotRef = useRef(Math.floor(Date.now() / ROTATE_MS));
  useEffect(() => {
    const t = setInterval(() => {
      const now = Math.floor(Date.now() / ROTATE_MS);
      if (now !== slotRef.current) { slotRef.current = now; if (!pinnedRef.current) go(cur + 1); }
    }, 15000);
    return () => clearInterval(t);
  });

  return (
    <View style={{ marginTop: 20 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {pinned ? (
        <Animated.View {...pan.panHandlers} style={{ paddingHorizontal: 20, transform: [{ translateX: slide }] }}>
          <Banner id={pinned} later={later} />
        </Animated.View>
      ) : (
        <>
          <ScrollView
            ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} decelerationRate="fast"
            scrollEventThrottle={64}
            onScroll={Platform.OS === 'web' ? (e) => { const k = Math.round(e.nativeEvent.contentOffset.x / W); if (k !== cur && k >= 0 && k < n) setIdx(k); } : undefined}
            onMomentumScrollEnd={(e) => { const k = Math.round(e.nativeEvent.contentOffset.x / W); if (k !== cur) { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setIdx(k); } }}
            style={{ height: hs[rotating[cur]] ?? undefined }}
            contentContainerStyle={{ alignItems: 'flex-start' }}
          >
            {rotating.map((id) => (
              <View key={id} style={{ width: W, paddingHorizontal: 20, paddingBottom: 6 }} onLayout={(e) => { const h = e.nativeEvent.layout.height; setHs((p) => (p[id] === h ? p : { ...p, [id]: h })); }}>
                <Banner id={id} />
              </View>
            ))}
          </ScrollView>
          {n > 1 && (
            <View style={st.dots} accessibilityRole="tablist">
              {rotating.map((r, i) => (
                <Pressable key={r} onPress={() => go(i)} hitSlop={5} accessibilityRole="tab" accessibilityState={{ selected: i === cur }} accessibilityLabel={`Banner ${i + 1} of ${n}`}>
                  <View style={[st.dot, i === cur && st.dotOn]} />
                </Pressable>
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------
export function Banner({ id, later }: { id: BannerId; later?: () => void }) {
  const { s } = useStore();
  const nav = useNav();
  const paywall = usePaywall();
  const streak = liveStreak(s);
  const pct = aheadPct(s);
  const upload = (kind?: 'pdf' | 'slides' | 'photos') =>
    !s.pro && s.freeUploads <= 0 ? paywall(() => nav.push({ name: 'upload', kind })) : nav.push({ name: 'upload', kind });
  const practise = () => (s.decks[0] ? nav.push({ name: 'practice', id: s.decks[0].id }) : upload());
  const LaterBtn = later ? <Btn kind="outline" label="Do this later" onPress={later} style={{ flex: 1 }} /> : null;

  switch (id) {
    // ---------- Mandatory ----------
    case 'courses':
      return (
        <View style={[st.card, st.white]}>
          <View style={st.rowBetween}>
            <Pill icon="school" text="Finish setup" />
            <T v="caption" c={C.ink2} style={{ fontFamily: F.b }}>1 step left</T>
          </View>
          <View style={st.steps}>
            <Step done label="Account" /><Step done label="School" /><Step label="Courses" active />
          </View>
          <T v="title" style={st.h}>Add your courses for this semester</T>
          <T v="body" c={C.ink2} style={st.p}>We use them to sort your uploads and build questions that match your exams.</T>
          <View style={st.ctaRow}>{LaterBtn}<Btn label="Add courses" onPress={() => nav.push({ name: 'courses' })} style={{ flex: 1 }} /></View>
        </View>
      );
    case 'checkin': {
      const due = s.reviews.filter((r) => r.status !== 'passed' && r.dueAt <= Date.now());
      const first = due[0];
      return (
        <View style={[st.card, { backgroundColor: C.goldSoft, borderColor: '#F3DDA6', borderWidth: 1 }]}>
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <View style={st.calendar}>
              <View style={st.calTop}><T v="caption" c={C.white} style={{ fontFamily: F.b, fontSize: 10 }}>{new Date().toLocaleDateString('en-GB', { month: 'short' }).toUpperCase()}</T></View>
              <T v="display" style={{ fontSize: 24, lineHeight: 30 }}>{new Date().getDate()}</T>
            </View>
            <View style={{ flex: 1 }}>
              <T v="caption" c="#8A5A00" style={{ fontFamily: F.b, letterSpacing: 0.6 }}>REVISION CHECK-IN · DUE NOW</T>
              <T v="title" style={{ fontSize: 20, lineHeight: 30, marginTop: 2 }}>{due.length} topic{due.length > 1 ? 's' : ''} you missed need a quick recheck</T>
            </View>
          </View>
          <T v="body" c={C.ink2} style={st.p}>{first ? `Start with ${first.topic} (${first.code}). One question each. About a minute.` : 'One question each. About a minute.'}</T>
          <View style={st.ctaRow}>{LaterBtn}<Btn kind="dark" label="Start check-in" onPress={() => first && nav.push({ name: 'review', id: first.id })} style={{ flex: 1 }} /></View>
        </View>
      );
    }
    case 'streakRisk': {
      const left = Math.max(0, STUDY.minAnswersForStreak - (s.streak.day === new Date().toISOString().slice(0, 10) ? s.streak.todayAnswers : 0));
      return (
        <LinearGradient colors={['#FF7A45', '#E5484D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.card}>
          <View style={st.rowBetween}>
            <Pill text="Streak at risk" dark />
            <Countdown />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
            <Flame size={44} />
            <View style={{ flex: 1 }}>
              <T v="title" c={C.white} style={{ fontSize: 20, lineHeight: 30 }}>Your {streak} day streak ends soon</T>
              <T v="body" c="#FFE3D6" style={{ fontFamily: F.m, fontSize: 14, lineHeight: 24 }}>Answer {left} more question{left === 1 ? '' : 's'} to keep it alive.</T>
            </View>
          </View>
          <View style={st.ctaRow}>
            {later && <Btn kind="ghostLight" label="Do this later" onPress={later} style={{ flex: 1 }} />}
            <Btn kind="white" label="Practise now" onPress={() => (s.decks[0] ? nav.push({ name: 'practice', id: s.decks[0].id }) : upload())} style={{ flex: 1 }} />
          </View>
        </LinearGradient>
      );
    }

    case 'firstUpload':
      return (
        <View style={[st.card, st.white]}>
          <View style={st.rowBetween}>
            <Pill icon="sparkle" text="AI practice" />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <PremiumIcon s={13} />
              <T v="caption" c={s.pro ? C.success : C.ink2} style={{ fontFamily: F.b }}>{s.pro ? 'Pro · unlimited' : `${s.freeUploads} free upload`}</T>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <T v="title" style={st.h}>Turn your lecture notes into practice questions</T>
              <T v="body" c={C.ink2} style={st.p}>Get rewarded as you practise and see what to revise before your exam.</T>
            </View>
            <NotesArt />
          </View>
          <View style={st.ctaRow}>{LaterBtn}<Btn kind="gold" label="Upload" onPress={() => upload()} style={{ flex: 1 }} /></View>
        </View>
      );

    // ---------- Upgrade ----------
    case 'outOfUploads':
      return (
        <LinearGradient colors={['#141F71', C.night]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.card}>
          <Glow />
          <View style={st.rowBetween}>
            <View style={[st.pill, { backgroundColor: 'rgba(245,184,61,0.16)' }]}><PremiumIcon s={13} /><T v="caption" c={C.gold2} style={{ fontFamily: F.b }}>Investiq Pro</T></View>
            <T v="caption" c={C.soft} style={{ fontFamily: F.b }}>₦{STUDY.proPrice.toLocaleString()}/month</T>
          </View>
          <T v="title" c={C.white} style={st.h}>You’ve used your free upload</T>
          <View style={{ gap: 6, marginTop: 10 }}>
            {['Unlimited PDFs, slides and photos', 'Practice for every course', 'Check-ins on weak topics'].map((t) => (
              <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={st.tick}><Icon n="check" c={C.night} s={12} w={3} /></View>
                <T v="body" c="#E0E3FF" style={{ lineHeight: 26 }}>{t}</T>
              </View>
            ))}
          </View>
          <Btn kind="gold" lead={<PremiumIcon s={18} />} label="Go Pro" onPress={() => paywall()} style={{ marginTop: 16, gap: 4 }} />
        </LinearGradient>
      );
    // ---------- Promo: "Spin & Earn" (blue promo with phone mockup) ----------
    case 'spinPromo':
      return (
        <Pressable onPress={() => nav.home('play')} accessibilityRole="button" accessibilityLabel="Spin and earn. Spin now">
          <LinearGradient colors={['#4F2BD9', '#2F6BFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.card, { height: 232, padding: 0 }]}>
            {[260, 200, 140].map((d, i) => <View key={d} style={{ position: 'absolute', right: 52 - d / 2, top: 120 - d / 2, width: d, height: d, borderRadius: d / 2, backgroundColor: `rgba(255,255,255,${0.06 + i * 0.03})` }} />)}
            <View style={{ position: 'absolute', left: 18, top: 24 }}>
              <T v="caption" c={C.white} style={{ fontFamily: F.s, fontSize: 12, lineHeight: 18 }}>Every day there’s a</T>
              <T v="display" c={C.white} style={{ fontSize: 30, lineHeight: 40 }}>Spin & Earn</T>
              <T v="display" c={C.white} style={{ fontFamily: F.r, fontSize: 24, lineHeight: 32 }}>just for you!</T>
            </View>
            <View style={[st.promoPill, { position: 'absolute', left: 18, top: 120 }]}>
              <View style={st.promoTag}><T v="caption" c={C.white} style={{ fontFamily: F.b, fontSize: 12, lineHeight: 18 }}>FREE</T></View>
              <T v="caption" c={C.white} style={{ fontFamily: F.b, fontSize: 10, lineHeight: 14 }}>{'SPINS\nDAILY'}</T>
              <View style={{ width: 1, height: 20, backgroundColor: 'rgba(255,255,255,0.4)', marginHorizontal: 2 }} />
              <T v="caption" c={C.white} style={{ fontFamily: F.b, fontSize: 10, lineHeight: 14 }}>CASH REWARD</T>
            </View>
            <View style={[st.promoCta, { position: 'absolute', left: 18, top: 166 }]}><T v="label" c={C.primary} style={{ fontSize: 14, lineHeight: 24 }}>SPIN NOW!</T></View>
            <Phone style={{ position: 'absolute', right: 16, top: 30 }} />
            <Ticket size={62} rotate={-18} style={{ position: 'absolute', right: 112, top: 6 }} />
            <Coin size={34} rotate={-20} style={{ position: 'absolute', right: 128, top: 150 }} />
            <Coin size={24} rotate={25} style={{ position: 'absolute', right: 6, top: 8 }} />
            <Ticket size={44} rotate={20} from="#FF9AD5" to="#E05BB5" edge="#A53783" style={{ position: 'absolute', right: -8, top: 132 }} />
          </LinearGradient>
        </Pressable>
      );
    // ---------- Invite (purple glow, serif accent, envelopes) ----------
    case 'invite':
      return (
        <LinearGradient colors={['#9C86FF', '#4A1FFF', '#3A0FEA']} locations={[0, 0.45, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={[st.card, { height: 248, alignItems: 'center', paddingTop: 22 }]}>
          <View style={{ position: 'absolute', left: -60, top: -40, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.18)' }} />
          <Envelope size={118} rotate={14} style={{ position: 'absolute', left: -26, bottom: -14 }} />
          <Envelope size={118} rotate={-14} style={{ position: 'absolute', right: -26, bottom: -14 }} />
          <T v="display" c={C.white} style={{ fontSize: 27, lineHeight: 32, textAlign: 'center' }}>
            Study with friends{'\n'}and <T v="display" c={C.gold} style={{ fontFamily: SERIF, fontStyle: 'italic', fontWeight: '400', fontSize: 31 }}>win</T> together
          </T>
          <T v="caption" c="#E8EAFF" style={{ fontFamily: F.r, textAlign: 'center', fontSize: 14, lineHeight: 24, marginTop: 9, width: 240 }}>Share Investiq with your class group and climb the leaderboard together.</T>
          <Pressable onPress={() => Share.share({ message: 'I’m practising for exams on Investiq — turn your lecture notes into practice questions and earn spins. Join me!' }).catch(() => {})}
            accessibilityRole="button" style={({ pressed }) => [st.blackBtn, { position: 'absolute', top: 150, paddingHorizontal: 18 }, pressed && { opacity: 0.85 }]}>
            <T v="label" c={C.white} style={{ fontSize: 16, lineHeight: 26 }}>Invite friends</T><Icon n="shareNet" c={C.white} s={20} />
          </Pressable>
        </LinearGradient>
      );
    // ---------- Exam prep (bright yellow, 3D objects) ----------
    case 'examPrep':
      return (
        <LinearGradient colors={['#FFDE3B', '#FFF19A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.card, { height: 200, padding: 0 }]}>
          <Books size={128} rotate={-6} style={{ position: 'absolute', right: -6, top: 30 }} />
          <Coin size={30} rotate={-15} style={{ position: 'absolute', right: 112, top: 22 }} />
          <T v="display" style={{ position: 'absolute', left: 18, top: 22, fontSize: 24, lineHeight: 32 }}>Exam prep, daily</T>
          <T v="body" style={{ position: 'absolute', left: 18, top: 56, width: 196, fontSize: 14, lineHeight: 24 }}>5 questions a day keeps your streak and your grades up.</T>
          <Pressable onPress={practise} accessibilityRole="button" style={({ pressed }) => [st.whiteBtn, { position: 'absolute', left: 18, top: 130 }, pressed && { opacity: 0.85 }]}><T v="label" style={{ fontSize: 16, lineHeight: 26 }}>Start practising</T></Pressable>
        </LinearGradient>
      );
    // ---------- Pro (purple → pink, gem + crown) ----------
    case 'proGlow':
      return (
        <LinearGradient colors={['#3F2FD8', '#5B67ED', '#F2D6F2']} locations={[0, 0.5, 1]} start={{ x: 0, y: 0.4 }} end={{ x: 1, y: 0.6 }} style={[st.card, { height: 190, padding: 0 }]}>
          <Gem size={104} rotate={8} style={{ position: 'absolute', right: 6, top: 44 }} />
          <CrownBadge size={48} style={{ position: 'absolute', right: 98, top: 14 }} />
          <Coin size={26} rotate={20} style={{ position: 'absolute', right: 14, top: 14 }} />
          <View style={{ position: 'absolute', left: 18, top: 27, width: 200, gap: 2 }}>
            <T v="title" c={C.white} style={{ fontSize: 18, lineHeight: 28 }}>Go Pro this semester</T>
            <T v="body" c="#E8EAFF" style={{ fontSize: 14, lineHeight: 24 }}>Unlimited uploads for every course. ₦{STUDY.proPrice.toLocaleString()}/month.</T>
          </View>
          <Pressable onPress={() => paywall()} accessibilityRole="button" style={({ pressed }) => [st.whiteBtn, { position: 'absolute', left: 18, top: 119, gap: 6 }, pressed && { opacity: 0.85 }]}>
            <PremiumIcon s={16} /><T v="label" style={{ fontSize: 16, lineHeight: 26 }}>See Pro</T>
          </Pressable>
        </LinearGradient>
      );
    // ---------- Compact strips (3D badge · centred copy · round arrow) ----------
    case 'proStrip':
      return (
        <Pressable onPress={() => paywall()} accessibilityRole="button">
          <LinearGradient colors={['#E7E8FF', '#FFF0F7', '#FFE3EF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.strip, { borderColor: '#BABDFC' }]}>
            <CrownBadge size={58} />
            <View style={{ flex: 1, alignItems: 'center' }}>
              <T v="title" style={{ fontSize: 20, lineHeight: 30 }}>Unlock all uploads</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T v="body" style={{ lineHeight: 26 }}>Upgrade to Pro</T><PremiumIcon s={13} /></View>
            </View>
            <View style={[st.roundCta, { backgroundColor: '#5B67ED' }]}><Icon n="chevRight" c={C.white} s={24} /></View>
          </LinearGradient>
        </Pressable>
      );
    case 'spinStrip': {
      const ready = s.bonusSpins > 0;
      const left = STUDY.correctPerSpin - s.correctBank;
      return (
        <Pressable onPress={() => (ready ? nav.home('play') : practise())} accessibilityRole="button">
          <View style={[st.strip, { backgroundColor: '#EAF8C6', borderColor: '#CDEB8B' }]}>
            <Ticket size={64} label="Free" from="#9BE15D" to="#3FBF5F" edge="#2C8C45" />
            <View style={{ flex: 1, alignItems: 'center' }}>
              <T v="title" style={{ fontSize: 20, lineHeight: 30 }}>{ready ? 'Claim your free spin' : 'Free spin almost ready'}</T>
              <T v="body" style={{ lineHeight: 26 }}>{ready ? 'No stake needed' : `${left} more correct answer${left === 1 ? '' : 's'}`}</T>
            </View>
            <View style={[st.roundCta, { backgroundColor: '#FF9500' }]}><Icon n="chevRight" c={C.white} s={24} /></View>
          </View>
        </Pressable>
      );
    }
    // ---------- Leaderboard family ----------
    case 'rank':
      return (
        <Pressable onPress={() => nav.push({ name: 'board' })} accessibilityRole="button" style={[st.card, st.white, { height: 168, padding: 0 }]}>
          <T v="body" style={{ position: 'absolute', left: 18, top: 20, width: 200, fontSize: 17, lineHeight: 26 }}>You are ahead <T v="body" style={{ fontFamily: F.b, fontSize: 16 }}>{pct}%</T> of students</T>
          <T v="body" c={C.ink3} style={{ position: 'absolute', left: 18, top: 68, fontSize: 14, lineHeight: 24 }}>Tap to check your rank</T>
          <View style={[st.greyBtn, { position: 'absolute', left: 18, top: 104 }]}><T v="body" style={{ fontFamily: F.m, lineHeight: 26 }}>Check your rank</T></View>
          <View style={{ position: 'absolute', right: 10, bottom: 0 }}><Podium w={122} h={64} /></View>
          <Avatar i={1} size={34} style={[st.av, { position: 'absolute', left: 232, top: 82 }]} />
          <Avatar i={s.photo ?? s.avatar} size={42} style={[st.av, { position: 'absolute', left: 270, top: 52 }]} />
          <Avatar i={4} size={34} style={[st.av, { position: 'absolute', left: 316, top: 74 }]} />
          <Avatar i={6} size={26} style={[st.av, { position: 'absolute', left: 330, top: 8 }]} />
          <Laurel size={28} style={{ position: 'absolute', left: 257, top: 45 }} />
          <Laurel size={28} flip style={{ position: 'absolute', left: 309, top: 44 }} />
        </Pressable>
      );
    case 'weekly':
      return (
        <Pressable onPress={() => nav.push({ name: 'board' })} accessibilityRole="button">
          <LinearGradient colors={['#FFF8DE', '#FBE7A6']} style={[st.card, { height: 214, padding: 0, borderWidth: 1, borderColor: '#F1D98C' }]}>
            <Rays w={420} h={214} />
            <Avatar i={2} size={34} style={[st.av, { position: 'absolute', left: 138, top: 14 }]} />
            <Avatar i={5} size={34} style={[st.av, { position: 'absolute', left: 192, top: 14 }]} />
            <Avatar i={s.photo ?? s.avatar} size={46} style={[st.av, { position: 'absolute', left: 158, top: 4 }]} />
            <Avatar i={7} size={28} style={[st.av, { position: 'absolute', left: 18, top: 50 }]} />
            <Avatar i={3} size={28} style={[st.av, { position: 'absolute', right: 18, top: 60 }]} />
            <View style={{ position: 'absolute', left: 0, right: 0, top: 67, alignItems: 'center', gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Laurel size={30} color="#D99A1A" /><T v="title" c="#7A5200" style={{ fontSize: 21, lineHeight: 30 }}>Weekly Leaderboard</T><Laurel size={30} color="#D99A1A" flip />
              </View>
              <T v="body" style={{ lineHeight: 26 }}>You are ahead <T v="body" style={{ fontFamily: F.b }}>{pct}%</T> of students</T>
            </View>
            <View style={[st.blackBtn, { position: 'absolute', top: 148, alignSelf: 'center', paddingHorizontal: 20 }]}><T v="label" c={C.white} style={{ fontSize: 16, lineHeight: 26 }}>Check your rank</T></View>
          </LinearGradient>
        </Pressable>
      );
    case 'laurel': {
      const below = Math.max(10, pct - 12);
      return (
        <LinearGradient colors={['#EAF8E1', '#D6F0C9']} style={[st.card, { height: 214, padding: 0, borderWidth: 1, borderColor: '#C3E6B0' }]}>
          <Rays w={420} h={214} />
          <Avatar i={8} size={32} style={[st.av, { position: 'absolute', left: 12, top: 12 }]} />
          <Avatar i={2} size={40} style={[st.av, { position: 'absolute', left: 26, top: 87 }]} />
          <Avatar i={5} size={30} style={[st.av, { position: 'absolute', left: 258, top: 8 }]} />
          <Avatar i={0} size={42} style={[st.av, { position: 'absolute', right: 10, top: 30 }]} />
          <View style={{ position: 'absolute', left: 0, right: 0, top: 51, alignItems: 'center', gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
              <Laurel size={44} color="#3E9B4F" />
              <T v="display" c="#2E8B47" style={{ fontSize: 46, lineHeight: 44, paddingTop: 4 }}>{s.life.correct}</T>
              <Laurel size={44} color="#3E9B4F" flip />
            </View>
            <T v="body" c="#6E8A72" style={{ lineHeight: 26 }}>correct answers so far</T>
          </View>
          <Pressable onPress={() => nav.push({ name: 'board' })} accessibilityRole="button" style={st.whiteRow}>
            <T v="body" style={{ flex: 1, textAlign: 'center', lineHeight: 26 }}>🥳 You’re ahead of {below}% of students</T>
            <Icon n="chevRight" c={C.ink} s={24} />
          </Pressable>
        </LinearGradient>
      );
    }
    // ---------- Nudges ----------
    case 'pro':
      return (
        <Pressable onPress={() => paywall()} accessibilityRole="button" style={({ pressed }) => [st.card, st.tactile, pressed && { transform: [{ translateY: 3 }], shadowOffset: { width: 0, height: 1 } }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><PremiumIcon s={18} /><T v="caption" c={C.primary} style={{ fontFamily: F.b }}>PRO</T></View>
              <T v="title" style={{ fontSize: 20, lineHeight: 30 }}>One upload per course isn’t enough before exams</T>
              <T v="label" c={C.primary} style={{ marginTop: 6, lineHeight: 24, textDecorationLine: 'underline' }}>Unlock unlimited uploads →</T>
            </View>
            <View style={st.gem}><PremiumIcon s={29} /></View>
          </View>
        </Pressable>
      );
    case 'spinReady':
      return (
        <Pressable onPress={() => nav.home('play')} accessibilityRole="button" accessibilityLabel={`${s.bonusSpins} bonus spins ready. Spin now`}>
          <LinearGradient colors={[C.primary, '#1B2C9F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
            <View style={{ flex: 1 }}>
              <Pill text="Earned by studying" dark />
              <T v="display" c={C.white} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ fontSize: 24, lineHeight: 32, marginTop: 10 }}>{s.bonusSpins} bonus spin{s.bonusSpins > 1 ? 's' : ''} ready</T>
              <T v="body" c={C.soft} style={{ lineHeight: 26 }}>Free! No stake needed.</T>
              <View style={st.arrowCta}><T v="label" c={C.night}>Spin now</T><Icon n="right" c={C.night} s={16} w={2.4} /></View>
            </View>
            <MiniDial />
          </LinearGradient>
        </Pressable>
      );
    case 'nearSpin': {
      const n = STUDY.correctPerSpin;
      return (
        <View style={[st.card, st.white]}>
          <T v="caption" c={C.ink2} style={{ fontFamily: F.b, letterSpacing: 0.6 }}>NEXT FREE SPIN</T>
          <T v="title" style={{ fontSize: 20, lineHeight: 26, marginTop: 4 }}>{n - s.correctBank} more correct answer{n - s.correctBank > 1 ? 's' : ''} to go</T>
          <View style={st.segs}>
            {Array.from({ length: n }, (_, i) => <View key={i} style={[st.seg, i < s.correctBank && { backgroundColor: C.gold }]} />)}
            <View style={st.segGift}><Icon n="gift" c={C.primary} s={16} /></View>
          </View>
          <Pressable onPress={() => (s.decks[0] ? nav.push({ name: 'practice', id: s.decks[0].id }) : upload())} hitSlop={8} accessibilityRole="link">
            <T v="label" c={C.primary}>Keep practising →</T>
          </Pressable>
        </View>
      );
    }
    case 'practiseDeck': {
      const d = s.decks.find((x) => x.attempts === 0)!;
      return (
        <Pressable onPress={() => nav.push({ name: 'practice', id: d.id })} accessibilityRole="button" style={({ pressed }) => [st.card, st.white, { flexDirection: 'row', alignItems: 'center', gap: 14 }, pressed && { opacity: 0.9 }]}>
          <View style={st.deckArt}>
            <View style={[st.deckCard, { transform: [{ rotate: '-8deg' }], backgroundColor: '#D2D5FE' }]} />
            <View style={[st.deckCard, { transform: [{ rotate: '4deg' }] }]}><T v="label" c={C.primary} style={{ fontSize: 11 }}>{d.code}</T><T style={{ fontSize: 22 }}>?</T></View>
          </View>
          <View style={{ flex: 1 }}>
            <T v="caption" c={C.success} style={{ fontFamily: F.b }}>● Ready to practise</T>
            <T v="heading" style={{ marginTop: 2 }} numberOfLines={2}>Your {d.code} questions are waiting</T>
            <T v="caption" c={C.ink2} numberOfLines={1}>{d.fileName}</T>
          </View>
          <View style={st.roundCta}><Icon n="right" c={C.white} s={20} w={2.4} /></View>
        </Pressable>
      );
    }
    case 'genius': {
      const left = STUDY.discountFrom - streak;
      return (
        <View style={[st.card, { backgroundColor: C.night }]}>
          <View style={st.rowBetween}>
            <Pill icon="bolt" text="Genius discount" dark />
            <T v="caption" c={C.gold2} style={{ fontFamily: F.b }}>₦1,000 → ₦{STUDY.discountStake}</T>
          </View>
          <T v="title" c={C.white} style={st.h}>{left} more day{left > 1 ? 's' : ''} of studying unlocks cheaper Genius rounds</T>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 14 }}>
            {Array.from({ length: STUDY.discountFrom }, (_, i) => (
              <View key={i} style={[st.day, i < streak && { backgroundColor: C.gold }]}>
                <T v="caption" c={i < streak ? C.night : C.soft} style={{ fontFamily: F.b }}>{i < streak ? '🔥' : i + 1}</T>
              </View>
            ))}
          </View>
        </View>
      );
    }
    case 'photoTip':
      return (
        <Pressable onPress={() => upload('photos')} accessibilityRole="button" style={({ pressed }) => [st.card, { backgroundColor: C.soft, flexDirection: 'row', gap: 12, alignItems: 'center', overflow: 'hidden' }, pressed && { opacity: 0.9 }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="caption" c={C.primary} style={{ fontFamily: F.b }}>TIP</T>
            <T v="title" style={{ fontSize: 20, lineHeight: 30 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>Handwritten notes work too</T>
            <T v="body" c={C.ink2} style={{ lineHeight: 26 }}>Snap the board or your notebook, up to 10 photos.</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
              <Icon n="camera" c={C.primary} s={18} /><T v="label" c={C.primary} style={{ lineHeight: 24 }}>Snap your notes</T>
            </View>
          </View>
          <Polaroids />
        </Pressable>
      );
  }
}

// ---------- Small pieces ----------
/** Mini phone showing the Play screen (for the Spin & Earn promo). */
const Phone = ({ style }: { style?: any }) => (
  <View style={[{ width: 104, height: 214, borderRadius: 22, backgroundColor: '#15122A', padding: 5, transform: [{ rotate: '10deg' }], shadowColor: '#0B0630', shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 10 } }, style]} accessible={false}>
    <View style={{ flex: 1, borderRadius: 18, backgroundColor: C.bg, overflow: 'hidden' }}>
      <LinearGradient colors={['#141F71', C.night]} style={{ height: 96, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', top: 6, width: 30, height: 6, borderRadius: 3, backgroundColor: '#000' }} />
        <MiniDial size={70} />
      </LinearGradient>
      <View style={{ padding: 6, gap: 5 }}>
        <View style={{ height: 22, borderRadius: 6, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}><T v="caption" c={C.night} style={{ fontFamily: F.b, fontSize: 8, lineHeight: 10 }}>SPIN</T></View>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.surface, borderRadius: 6, padding: 4 }}>
            <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: i === 1 ? C.successSoft : C.soft }} />
            <View style={{ flex: 1, gap: 2 }}><View style={{ height: 3, width: '80%', borderRadius: 2, backgroundColor: C.line }} /><View style={{ height: 3, width: '50%', borderRadius: 2, backgroundColor: C.line }} /></View>
            <T v="caption" c={C.success} style={{ fontSize: 7, lineHeight: 9, fontFamily: F.b }}>+₦500</T>
          </View>
        ))}
      </View>
    </View>
  </View>
);

const Pill = ({ text, icon, dark }: { text: string; icon?: IconName; dark?: boolean }) => (
  <View style={[st.pill, dark && { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
    {icon && <Icon n={icon} c={dark ? C.white : C.primary} s={14} />}
    <T v="caption" c={dark ? C.white : C.primary} style={{ fontFamily: F.b }}>{text}</T>
  </View>
);

const Step = ({ label, done, active }: { label: string; done?: boolean; active?: boolean }) => (
  <View style={{ flex: 1, gap: 6 }}>
    <View style={[st.stepBar, done && { backgroundColor: C.success }, active && { backgroundColor: C.primary }]} />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {done && <Icon n="check" c={C.success} s={12} w={3} />}
      <T v="caption" c={done ? C.success : active ? C.primary : C.ink3} style={{ fontFamily: F.b }}>{label}</T>
    </View>
  </View>
);

function Countdown() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const end = new Date(now); end.setHours(24, 0, 0, 0);
  const mins = Math.max(0, Math.round((end.getTime() - now) / 60000));
  return (
    <View style={[st.pill, { backgroundColor: 'rgba(9,14,57,0.25)' }]}>
      <Icon n="clock" c={C.white} s={14} />
      <T v="caption" c={C.white} style={{ fontFamily: F.b }}>{Math.floor(mins / 60)}h {mins % 60}m left</T>
    </View>
  );
}

const NotesArt = () => (
  <View style={{ width: 84, height: 92 }} accessible={false}>
    <View style={[st.sheet, { left: 6, top: 8, transform: [{ rotate: '-10deg' }] }]}>{[0, 1, 2, 3].map((i) => <View key={i} style={st.line} />)}</View>
    <View style={[st.sheet, { left: 22, top: 2, transform: [{ rotate: '6deg' }], backgroundColor: C.soft }]}>
      <T v="label" c={C.primary} style={{ fontSize: 11 }}>Q1</T>
      <View style={[st.opt, { backgroundColor: C.success }]} /><View style={st.opt} /><View style={st.opt} />
    </View>
    <View style={st.spark}><Icon n="sparkle" c={C.night} s={14} /></View>
  </View>
);

const Glow = () => <View pointerEvents="none" style={{ position: 'absolute', right: -40, top: -40, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(245,184,61,0.18)' }} />;

function MiniDial({ size = 84 }: { size?: number }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(spin, { toValue: 1, duration: 1400, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.delay(2600),
      Animated.timing(spin, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    a.start();
    return () => a.stop();
  }, [spin]);
  const rot = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const cols = [C.gold, '#5B67ED', C.gold2, '#141F71', C.gold, '#5B67ED', C.gold2, '#141F71'];
  const R = 40;
  return (
    <View style={{ width: size + 8, height: size + 8, alignItems: 'center', justifyContent: 'center' }} accessible={false}>
      <Animated.View style={{ transform: [{ rotate: rot }] }}>
        <Svg width={size} height={size} viewBox="-42 -42 84 84">
          {cols.map((c, i) => {
            const a0 = (i / 8) * 2 * Math.PI, a1 = ((i + 1) / 8) * 2 * Math.PI;
            return <Path key={i} d={`M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 0 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`} fill={c} />;
          })}
          <Circle r={R} fill="none" stroke={C.white} strokeWidth={3} />
          <Circle r={9} fill={C.white} />
        </Svg>
      </Animated.View>
      <View style={st.pointer} />
    </View>
  );
}

const Polaroids = () => (
  <View style={{ width: 62, height: 65 }} accessible={false}>
    <View style={{ position: 'absolute', left: -15, top: -15.5, width: 92, height: 96, transform: [{ scale: 0.68 }] }}>
    <View style={[st.polaroid, { left: 0, top: 14, transform: [{ rotate: '-9deg' }] }]}>
      <View style={[st.photo, { backgroundColor: '#2F3B33' }]}>{[0, 1, 2].map((i) => <View key={i} style={[st.chalk, { width: 30 - i * 6 }]} />)}</View>
    </View>
    <View style={[st.polaroid, { left: 30, top: 4, transform: [{ rotate: '7deg' }] }]}>
      <View style={[st.photo, { backgroundColor: '#FFF9E8' }]}>{[0, 1, 2].map((i) => <View key={i} style={[st.ink, { width: 32 - i * 5 }]} />)}</View>
    </View>
  </View>
  </View>
);

const st = StyleSheet.create({
  promoPill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, paddingLeft: 0, paddingRight: 11, borderRadius: 999, borderWidth: 1, borderColor: C.white },
  promoTag: { height: 36, justifyContent: 'center', backgroundColor: '#2F6BFF', borderRadius: 999, paddingHorizontal: 8, borderWidth: 1, borderColor: C.white, marginLeft: -1 },
  promoCta: { width: 159, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: C.white, borderRadius: 12, shadowColor: '#0B0630', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } },
  blackBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, backgroundColor: '#0B0B12', borderRadius: 12, paddingHorizontal: 18, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } },
  whitePill: { alignSelf: 'flex-start', marginTop: 14, backgroundColor: C.white, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12 },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 96, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.5, overflow: 'hidden' },
  whiteBtn: { flexDirection: 'row', alignItems: 'center', height: 40, backgroundColor: C.white, borderRadius: 12, paddingHorizontal: 20 },
  greyBtn: { height: 40, justifyContent: 'center', backgroundColor: '#EEEDF2', borderRadius: 12, paddingHorizontal: 20 },
  greyPill: { alignSelf: 'flex-start', marginTop: 22, backgroundColor: '#EEEDF2', borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12 },
  av: { borderWidth: 2, borderColor: C.white },
  whiteRow: { position: 'absolute', left: 14, right: 14, top: 154, height: 40, flexDirection: 'row', alignItems: 'center', backgroundColor: C.white, borderRadius: 12, paddingHorizontal: 14 },
  card: { borderRadius: 22, padding: 16, overflow: 'hidden' },
  white: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, shadowColor: '#3A2381', shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } },
  tactile: { backgroundColor: '#FFF7E6', borderWidth: 1.5, borderColor: C.ink, shadowColor: C.ink, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 0, height: 4 }, overflow: 'visible' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: C.soft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  h: { marginTop: 10, fontSize: 20, lineHeight: 30 },
  p: { marginTop: 4, lineHeight: 26 },
  ctaRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  steps: { flexDirection: 'row', gap: 8, marginTop: 14 },
  stepBar: { height: 5, borderRadius: 3, backgroundColor: C.line },
  calendar: { width: 56, height: 62, borderRadius: 14, backgroundColor: C.surface, overflow: 'hidden', alignItems: 'center', borderWidth: 1, borderColor: '#F3DDA6' },
  calTop: { alignSelf: 'stretch', backgroundColor: C.danger, alignItems: 'center', paddingVertical: 2 },
  tick: { width: 18, height: 18, borderRadius: 9, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  gem: { width: 53, height: 53, borderRadius: 15, backgroundColor: C.line, borderWidth: 1.9, borderColor: C.primary, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '6deg' }] },
  arrowCta: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: C.gold, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, marginTop: 12 },
  pointer: { position: 'absolute', top: 0, width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 12, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: C.white },
  segs: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14, marginBottom: 14 },
  seg: { flex: 1, height: 10, borderRadius: 5, backgroundColor: C.line },
  segGift: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  deckArt: { width: 64, height: 70, alignItems: 'center', justifyContent: 'center' },
  deckCard: { position: 'absolute', width: 50, height: 62, borderRadius: 10, backgroundColor: C.surface, borderWidth: 1, borderColor: '#CCD0FA', alignItems: 'center', justifyContent: 'center' },
  roundCta: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  day: { flex: 1, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  sheet: { position: 'absolute', width: 54, height: 70, borderRadius: 8, backgroundColor: C.surface, borderWidth: 1, borderColor: '#CCD0FA', padding: 8, gap: 6 },
  line: { height: 4, borderRadius: 2, backgroundColor: C.line },
  opt: { height: 7, borderRadius: 4, backgroundColor: C.surface },
  spark: { position: 'absolute', right: 0, top: 0, width: 26, height: 26, borderRadius: 13, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  polaroid: { position: 'absolute', width: 58, height: 70, borderRadius: 6, backgroundColor: C.surface, padding: 5, paddingBottom: 14, shadowColor: '#3A2381', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  photo: { flex: 1, borderRadius: 3, padding: 6, gap: 5, justifyContent: 'center' },
  chalk: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.75)' },
  ink: { height: 3, borderRadius: 2, backgroundColor: '#3B4BB0' },
  plusAv: { width: 34, height: 34, borderRadius: 17, marginLeft: -10, backgroundColor: C.surface, borderWidth: 2, borderColor: '#E3F6EE', alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D9D4E6' },
  dotOn: { width: 18, backgroundColor: C.primary },
});
