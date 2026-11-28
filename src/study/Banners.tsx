// Smart banner for the Study home.
// - Mandatory banners (setup steps, due check-ins, a streak about to break) stay pinned until the
//   student does the thing or taps "Do this later" — then the card slides out to the left and the
//   next banner takes its place. A snoozed banner comes back the next day.
// - Everything else (rewards, upgrade, tips) rotates every 5 minutes. Dots let you flip through.
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutAnimation, Pressable, Share, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useNav } from '../nav';
import { State, useStore } from '../store';
import { C, F } from '../theme';
import { Avatar, Btn, Icon, IconName, T } from '../ui';
import { STUDY } from './content';
import { liveStreak, practisedToday } from './logic';
import { PREMIUM, PremiumIcon, usePaywall } from './Paywall';

export const ROTATE_MS = 5 * 60 * 1000;
const dayKey = () => new Date().toDateString();

export type BannerId =
  | 'courses' | 'firstUpload' | 'checkin' | 'streakRisk' // mandatory
  | 'outOfUploads' | 'spinReady' | 'nearSpin' | 'practiseDeck' | 'genius' | 'pro' | 'photoTip' | 'invite'; // rotating

export const MANDATORY: BannerId[] = ['courses', 'checkin', 'streakRisk', 'firstUpload'];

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
  if (s.bonusSpins > 0) r.push('spinReady');
  else if (s.correctBank > 0) r.push('nearSpin');
  if (s.decks.some((d) => d.attempts === 0)) r.push('practiseDeck');
  if (streak > 0 && streak < STUDY.discountFrom) r.push('genius');
  if (!s.pro && s.freeUploads > 0 && s.decks.length > 0) r.push('pro');
  r.push('photoTip', 'invite');
  return { mandatory: m.filter((id) => !snoozed(id)), rotating: r };
}

export default function SmartBanner() {
  const { s, set } = useStore();
  const { mandatory, rotating } = bannersFor(s);
  const [slot, setSlot] = useState(() => Math.floor(Date.now() / ROTATE_MS));
  const [offset, setOffset] = useState(0);
  const slide = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const [w, setW] = useState(400);

  // Tick every 15s; a new 5-minute slot swaps the rotating banner with a crossfade.
  useEffect(() => {
    const t = setInterval(() => {
      const n = Math.floor(Date.now() / ROTATE_MS);
      setSlot((p) => (p === n ? p : n));
    }, 15000);
    return () => clearInterval(t);
  }, []);
  const pinned = mandatory[0];
  const rIndex = rotating.length ? (slot + offset) % rotating.length : 0;
  const id: BannerId = pinned ?? rotating[rIndex];
  const prev = useRef(id);
  useEffect(() => {
    if (prev.current !== id) {
      prev.current = id;
      fade.setValue(0);
      Animated.timing(fade, { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }
  }, [id, fade]);

  const later = () => {
    Animated.timing(slide, { toValue: -(w + 40), duration: 320, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      set((p) => ({ ...p, bannerLater: { ...(p.bannerLater ?? {}), [id]: dayKey() } }));
      slide.setValue(0);
    });
  };

  if (!id) return null;
  const goTo = (i: number) => setOffset((o) => o + ((i - rIndex + rotating.length) % rotating.length));
  return (
    <View style={{ marginHorizontal: 20, marginTop: 20 }}>
      <Animated.View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ opacity: fade, transform: [{ translateX: slide }] }}>
        <Banner id={id} later={pinned ? later : undefined} />
      </Animated.View>
      {!pinned && rotating.length > 1 && (
        <View style={st.dots} accessibilityRole="tablist">
          {rotating.map((r, i) => (
            <Pressable key={r} onPress={() => goTo(i)} hitSlop={6} accessibilityRole="tab" accessibilityState={{ selected: i === rIndex }} accessibilityLabel={`Banner ${i + 1} of ${rotating.length}`}>
              <View style={[st.dot, i === rIndex && st.dotOn]} />
            </Pressable>
          ))}
        </View>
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
  const upload = (kind?: 'pdf' | 'slides' | 'photos') =>
    !s.pro && s.freeUploads <= 0 ? paywall(() => nav.push({ name: 'upload', kind })) : nav.push({ name: 'upload', kind });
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
              <T v="title" style={{ fontSize: 19, lineHeight: 25, marginTop: 2 }}>{due.length} topic{due.length > 1 ? 's' : ''} you missed need a quick recheck</T>
            </View>
          </View>
          <T v="body" c={C.ink2} style={st.p}>{first ? `Start with ${first.topic} (${first.code}). One question each — about a minute.` : 'One question each — about a minute.'}</T>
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
            <T style={{ fontSize: 44, lineHeight: 52 }}>🔥</T>
            <View style={{ flex: 1 }}>
              <T v="title" c={C.white} style={{ fontSize: 21, lineHeight: 27 }}>Your {streak}-day streak ends at midnight</T>
              <T v="body" c="#FFE3D6" style={{ marginTop: 2 }}>Answer {left} more question{left === 1 ? '' : 's'} to keep it alive.</T>
            </View>
          </View>
          <View style={st.ctaRow}>
            {later && <Btn kind="ghostLight" label="Do this later" onPress={later} style={{ flex: 1 }} />}
            <Btn kind="white" label="Practise now" onPress={() => (s.decks[0] ? nav.push({ name: 'practice', id: s.decks[0].id }) : upload())} style={{ flex: 1 }} />
          </View>
        </LinearGradient>
      );
    }

    // ---------- Upgrade ----------
    case 'outOfUploads':
      return (
        <LinearGradient colors={['#2A1670', C.night]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.card}>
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
                <T v="body" c="#E7E1FF">{t}</T>
              </View>
            ))}
          </View>
          <Btn kind="gold" label={`${PREMIUM}  Go Pro`} onPress={() => paywall()} style={{ marginTop: 16 }} />
        </LinearGradient>
      );
    case 'pro':
      return (
        <Pressable onPress={() => paywall()} accessibilityRole="button" style={({ pressed }) => [st.card, st.tactile, pressed && { transform: [{ translateY: 3 }], shadowOffset: { width: 0, height: 1 } }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ flex: 1 }}>
              <T v="caption" c={C.primary} style={{ fontFamily: F.b, letterSpacing: 0.6 }}>{PREMIUM} PRO</T>
              <T v="title" style={{ fontSize: 20, lineHeight: 26, marginTop: 4 }}>One upload per course isn’t enough before exams</T>
              <T v="label" c={C.primary} style={{ marginTop: 10, textDecorationLine: 'underline' }}>Unlock unlimited uploads →</T>
            </View>
            <View style={st.gem}><T style={{ fontSize: 40, lineHeight: 48 }}>{PREMIUM}</T></View>
          </View>
        </Pressable>
      );

    // ---------- Rewards & nudges ----------
    case 'spinReady':
      return (
        <Pressable onPress={() => nav.home('play')} accessibilityRole="button" accessibilityLabel={`${s.bonusSpins} bonus spins ready. Spin now`}>
          <LinearGradient colors={[C.primary, '#3B1E9E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
            <View style={{ flex: 1 }}>
              <Pill text="Earned by studying" dark />
              <T v="display" c={C.white} style={{ fontSize: 26, lineHeight: 32, marginTop: 10 }}>{s.bonusSpins} bonus spin{s.bonusSpins > 1 ? 's' : ''} ready</T>
              <T v="body" c={C.soft} style={{ marginTop: 2 }}>Free — no stake needed.</T>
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
            <View style={[st.deckCard, { transform: [{ rotate: '-8deg' }], backgroundColor: '#DCD2FB' }]} />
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
        <Pressable onPress={() => upload('photos')} accessibilityRole="button" style={({ pressed }) => [st.card, { backgroundColor: '#EEE8FC', flexDirection: 'row', gap: 12, alignItems: 'center', overflow: 'hidden' }, pressed && { opacity: 0.9 }]}>
          <View style={{ flex: 1 }}>
            <T v="caption" c={C.primary} style={{ fontFamily: F.b, letterSpacing: 0.6 }}>TIP</T>
            <T v="title" style={{ fontSize: 20, lineHeight: 26, marginTop: 4 }}>Handwritten notes work too</T>
            <T v="body" c={C.ink2} style={{ marginTop: 2 }}>Snap the board or your notebook — up to 10 photos.</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 }}>
              <Icon n="camera" c={C.primary} s={18} /><T v="label" c={C.primary}>Snap your notes</T>
            </View>
          </View>
          <Polaroids />
        </Pressable>
      );
    case 'invite':
      return (
        <View style={[st.card, { backgroundColor: '#E3F6EE' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {[1, 3, 5].map((a, i) => <Avatar key={a} i={a} size={34} style={{ marginLeft: i ? -10 : 0, borderWidth: 2, borderColor: '#E3F6EE' }} />)}
            <View style={[st.plusAv]}><Icon n="plus" c={C.success} s={16} w={2.4} /></View>
          </View>
          <T v="title" style={st.h}>Studying is easier with your coursemates</T>
          <T v="body" c={C.ink2} style={st.p}>Share Investiq with your class group and climb the leaderboard together.</T>
          <Btn kind="outlineGreen" icon="share" label="Share invite" style={{ marginTop: 14, alignSelf: 'flex-start' }}
            onPress={() => Share.share({ message: `I’m practising for exams on Investiq — turn your lecture notes into practice questions and earn spins. Join me!` }).catch(() => {})} />
        </View>
      );
  }
}

// ---------- Small pieces ----------
const Pill = ({ text, icon, dark }: { text: string; icon?: IconName; dark?: boolean }) => (
  <View style={[st.pill, dark && { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
    {icon && <Icon n={icon} c={dark ? C.white : C.primary} s={14} />}
    <T v="caption" c={dark ? C.white : C.primary} style={{ fontFamily: F.b }}>{text}</T>
  </View>
);

const Step = ({ label, done, active }: { label: string; done?: boolean; active?: boolean }) => (
  <View style={{ flex: 1, gap: 6 }}>
    <View style={[st.stepBar, done && { backgroundColor: C.success }, active && { backgroundColor: C.primary, opacity: 0.35 }]} />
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
    <View style={[st.pill, { backgroundColor: 'rgba(20,10,56,0.25)' }]}>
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

function MiniDial() {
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
  const cols = [C.gold, '#7B5BE8', C.gold2, '#2A1670', C.gold, '#7B5BE8', C.gold2, '#2A1670'];
  const R = 40;
  return (
    <View style={{ width: 92, height: 92, alignItems: 'center', justifyContent: 'center' }} accessible={false}>
      <Animated.View style={{ transform: [{ rotate: rot }] }}>
        <Svg width={84} height={84} viewBox="-42 -42 84 84">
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
  <View style={{ width: 92, height: 96 }} accessible={false}>
    <View style={[st.polaroid, { left: 0, top: 14, transform: [{ rotate: '-9deg' }] }]}>
      <View style={[st.photo, { backgroundColor: '#2F3B33' }]}>{[0, 1, 2].map((i) => <View key={i} style={[st.chalk, { width: 30 - i * 6 }]} />)}</View>
    </View>
    <View style={[st.polaroid, { left: 30, top: 4, transform: [{ rotate: '7deg' }] }]}>
      <View style={[st.photo, { backgroundColor: '#FFF9E8' }]}>{[0, 1, 2].map((i) => <View key={i} style={[st.ink, { width: 32 - i * 5 }]} />)}</View>
    </View>
  </View>
);

const st = StyleSheet.create({
  card: { borderRadius: 22, padding: 16, overflow: 'hidden' },
  white: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, shadowColor: '#3A2381', shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } },
  tactile: { backgroundColor: '#FFF7E6', borderWidth: 1.5, borderColor: C.ink, shadowColor: C.ink, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 0, height: 4 }, overflow: 'visible' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: C.soft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  h: { marginTop: 10, fontSize: 21, lineHeight: 27 },
  p: { marginTop: 4 },
  ctaRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  steps: { flexDirection: 'row', gap: 8, marginTop: 14 },
  stepBar: { height: 5, borderRadius: 3, backgroundColor: C.line },
  calendar: { width: 56, height: 62, borderRadius: 14, backgroundColor: C.surface, overflow: 'hidden', alignItems: 'center', borderWidth: 1, borderColor: '#F3DDA6' },
  calTop: { alignSelf: 'stretch', backgroundColor: C.danger, alignItems: 'center', paddingVertical: 2 },
  tick: { width: 18, height: 18, borderRadius: 9, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  gem: { width: 76, height: 76, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '6deg' }] },
  arrowCta: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: C.gold, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, marginTop: 12 },
  pointer: { position: 'absolute', top: 0, width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 12, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: C.white },
  segs: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14, marginBottom: 14 },
  seg: { flex: 1, height: 10, borderRadius: 5, backgroundColor: C.line },
  segGift: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  deckArt: { width: 64, height: 70, alignItems: 'center', justifyContent: 'center' },
  deckCard: { position: 'absolute', width: 50, height: 62, borderRadius: 10, backgroundColor: C.surface, borderWidth: 1, borderColor: '#D6CCF7', alignItems: 'center', justifyContent: 'center' },
  roundCta: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  day: { flex: 1, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  sheet: { position: 'absolute', width: 54, height: 70, borderRadius: 8, backgroundColor: C.surface, borderWidth: 1, borderColor: '#D6CCF7', padding: 8, gap: 6 },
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
