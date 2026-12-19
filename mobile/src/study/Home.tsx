import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { useNav } from '../nav';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Flame, Icon, T, TAB_SPACE } from '../ui';
import { processing, useDeckDetail, view } from './deckData';
import StudyNext from './StudyNext';
import { monthProgress, thisWeek, WeekDay } from './logic';
import { usePaywall } from './Paywall';

// Figma "Study/Home" (216:8427). Values are the design's; colours not in the theme are named here.
const BANNER_BG = '#EFEEF4';
const BADGE_BG = '#C7D4E7';
const TILE_BG = 'rgba(39,58,186,0.10)'; // primary-mid at 10%
const TODAY_BG = 'rgba(151,159,255,0.10)';
const DOT_OFF = '#D9D9D9';
const MISSED = '#FF2D55';

/** 90px month ring: 4% ink track, rounded gold-dark arc from 12 o'clock (Figma "Group 1"). */
function MonthRing({ pct }: { pct: number }) {
  const size = 90, sw = 8.2, r = (size - sw) / 2, c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="progressbar" accessibilityLabel={`${Math.round(pct * 100)}% study progress this month`}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.ink} strokeOpacity={0.04} strokeWidth={sw} fill="none" />
        {pct > 0 && (
          <Circle cx={size / 2} cy={size / 2} r={r} stroke="#D9991F" strokeWidth={sw} fill="none" strokeLinecap="round"
            strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - Math.max(pct, 0.02))} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        )}
      </Svg>
      <T style={st.ringPct}>{Math.round(pct * 100)}%</T>
      <T style={st.ringCap}>progress this{'\n'}month</T>
    </View>
  );
}

function Mark({ d }: { d: WeekDay['state'] }) {
  if (d === 'done') return <Flame s={16} />;
  if (d === 'missed') return <Icon n="xs" c={MISSED} s={16} />;
  return (
    <Svg width={16} height={16} viewBox="0 0 16 16"><Path d="M10.625 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" fill={d === 'today' ? C.primary : DOT_OFF} /></Svg>
  );
}

export default function StudyHome() {
  const { s } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const paywall = usePaywall();
  const acad = s.acad!;
  const week = thisWeek(s);
  const month = monthProgress(s);

  const upload = (kind?: 'pdf' | 'slides' | 'photos', code?: string) => {
    if (!s.pro && s.freeUploads <= 0) return paywall(() => nav.push({ name: 'upload', kind, code }));
    nav.push({ name: 'upload', kind, code });
  };

  // Today's focus: the least-practised deck (newest first among equals); "Next up" is the following topic.
  const order = [...s.decks].sort((a, b) => a.attempts - b.attempts || b.createdAt - a.createdAt);
  const focus = order[0];
  useDeckDetail(focus); // loads topics for a real upload
  const tpl = focus && !processing(focus) && focus.status !== 'failed' ? view(focus) : undefined;
  const course = focus ? acad.courses.find((c) => c.code === focus.code) : undefined;
  const qn = tpl ? (focus!.remote ? Math.min(10, tpl.questionCount) : tpl.questionCount) : 0;
  const mins = Math.max(2, Math.round((qn * 12) / 60));
  const nextUp = tpl ? tpl.topics[1] ?? order[1]?.title : undefined;
  const focusTitle = focus ? `Study ${course?.title ?? focus.title}` : 'Upload your first notes';
  const focusBody = focus && !tpl
    ? focus.status === 'failed' ? 'We couldn’t read these notes. Open them to see why and upload again.' : 'AI is reading your notes and writing questions. This usually takes a minute or two.'
    : tpl
    ? `Practise ${tpl.topics.slice(0, 3).join(', ').toLowerCase()}${tpl.topics.length > 3 ? ' and more' : ''} from your ${focus!.kind === 'slides' ? 'slides' : focus!.kind === 'photos' ? 'photos' : 'notes'}. Answer right to earn free spins.`
    : 'Add lecture notes, slides or photos. AI finds the topics and turns them into quick practice questions.';
  const focusMeta = tpl ? `${focus!.attempts ? `Best ${focus!.best ?? 0}%` : `0/${qn} questions`} · ${tpl.topics.length} topics` : '1 free upload included';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: TAB_SPACE + 24, paddingHorizontal: 16, gap: 20 }} showsVerticalScrollIndicator={false}>
      {/* Today header */}
      <View style={st.header}>
        <View style={{ flex: 1 }}>
          <T style={st.welcome}>Welcome Back,</T>
          <T style={st.name} numberOfLines={1}>{s.name}</T>
          <T style={st.sub} numberOfLines={1}>{acad.dept} · {acad.level} Level · {acad.sem} Semester</T>
        </View>
        <MonthRing pct={month} />
      </View>

      {/* Upload banner */}
      <View style={{ flexDirection: 'row', gap: 4 }}>
        <Pressable onPress={() => upload()} style={st.banner} accessibilityRole="button">
          <T style={st.bannerTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>Upload Your Course Materials and notes</T>
          <T style={st.bannerSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>AI finds the topics and writes practice questions.</T>
        </Pressable>
        <Pressable onPress={() => upload()} style={({ pressed }) => [st.plus, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel="Upload course materials">
          <Icon n="plus" c={C.white} s={24} />
        </Pressable>
      </View>

      {/* Focus card + this week's streak */}
      <View style={st.focusOuter}>
        <LinearGradient colors={['rgba(153,186,203,0.4)', 'rgba(200,216,239,0.4)']} style={st.focusTint}>
          <View style={st.focusHead}>
            <View style={st.focusTile}><Icon n="book" c={C.primary} s={16} /></View>
            <T style={st.focusLabel}>Today’s focus</T>
            {focus && <View style={st.badge}><T style={st.badgeText}>{focus.code}</T></View>}
          </View>
          <View style={st.glass}>
            <View style={{ gap: 3 }}>
              <T style={st.deckTitle} numberOfLines={2}>{focusTitle}</T>
              <T style={st.deckBody} numberOfLines={4}>{focusBody}</T>
              <T style={st.deckMeta}>{focusMeta}</T>
            </View>
            <View style={st.startRow}>
              <Pressable onPress={() => (focus ? nav.push(tpl ? { name: 'practice', id: focus.id } : { name: 'deck', id: focus.id }) : upload())} style={({ pressed }) => [st.start, pressed && { transform: [{ scale: 0.98 }] }]} accessibilityRole="button">
                <T style={st.startText}>{focus ? (tpl ? 'Start practice' : 'See progress') : 'Upload notes'}</T>
              </Pressable>
              {focus && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Icon n="clockS" c={C.ink2} s={18} />
                  <T style={st.mins}>{mins} min</T>
                </View>
              )}
            </View>
          </View>
          {nextUp ? (
            <View style={st.nextUp}>
              <T style={st.nextLabel}>Next Up</T>
              <T style={st.nextTopic} numberOfLines={1}>{nextUp}</T>
            </View>
          ) : null}
        </LinearGradient>

        <View style={st.weekWrap}>
          <View style={st.weekHead}>
            <Icon n="calendar" c={C.primary} s={18} />
            <T style={st.weekTitle}>This week streak</T>
            <T style={st.weekRange}>{week.range}</T>
          </View>
          <View style={st.weekRow}>
            {week.days.map((d) => (
              <View key={d.label} style={[st.day, d.state === 'today' && { backgroundColor: TODAY_BG, borderRadius: 12 }]}
                accessibilityLabel={`${d.label} ${d.date}: ${d.state === 'done' ? 'studied' : d.state === 'missed' ? 'missed' : d.state === 'today' ? 'today' : 'coming up'}`}>
                <T style={st.dayLabel}>{d.label}</T>
                <T style={st.dayDate}>{d.date}</T>
                <Mark d={d.state} />
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* What to study next (personalised) */}
      <StudyNext />

      {/* My courses */}
      <View style={{ gap: 16 }}>
        <View style={st.coursesHead}>
          <T style={st.coursesTitle}>My courses</T>
          {acad.courses.length > 0 && <Pressable onPress={() => nav.push({ name: 'allCourses' })} hitSlop={8} accessibilityRole="button"><T style={st.seeAll}>See All</T></Pressable>}
        </View>
        {acad.courses.length === 0 ? (
          <Pressable onPress={() => nav.push({ name: 'courses' })} style={[st.cc, { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, borderStyle: 'dashed', borderColor: C.lav }]} accessibilityRole="button">
            <View style={st.chip}><Icon n="plus" c={C.primary} s={16} /></View>
            <View style={{ flex: 1 }}>
              <T style={st.ccCode}>Add your courses</T>
              <T style={st.ccSub}>We’ll suggest them for {acad.dept} · {acad.level} Level</T>
            </View>
          </Pressable>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
            {acad.courses.map((c) => {
              const decks = s.decks.filter((d) => d.code === c.code);
              const best = decks.reduce<number | null>((m, d) => (d.best == null ? m : Math.max(m ?? 0, d.best)), null);
              return (
                <Pressable key={c.code} onPress={() => (decks[0] ? nav.push({ name: 'deck', id: decks[0].id }) : upload(undefined, c.code))}
                  style={({ pressed }) => [st.cc, pressed && { transform: [{ scale: 0.97 }] }]} accessibilityRole="button" accessibilityLabel={`${c.code} ${c.title}`}>
                  <View style={st.chip}><Icon n="book" c={C.primary} s={16} /></View>
                  <T style={st.ccCode}>{c.code}</T>
                  <T style={st.ccSub} numberOfLines={1}>
                    {decks.length ? `${decks.length} deck${decks.length > 1 ? 's' : ''}${best != null ? ` · ${best}%` : ''}` : 'No uploads'}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 90 },
  welcome: { fontFamily: F.m, fontSize: 12, lineHeight: 18, color: C.primary },
  name: { fontFamily: 'DMSans_800ExtraBold', fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: C.ink },
  sub: { fontFamily: F.m, fontSize: 12, lineHeight: 18, color: C.ink2 },
  ringPct: { fontFamily: F.b, fontSize: 20, lineHeight: 26, letterSpacing: -0.2, color: C.ink },
  ringCap: { fontFamily: F.r, fontSize: 8.9, lineHeight: 11, color: C.ink2, textAlign: 'center' },

  banner: { flex: 1, height: 56, borderRadius: 16, backgroundColor: BANNER_BG, paddingHorizontal: 12, justifyContent: 'center' },
  bannerTitle: { fontFamily: F.b, fontSize: 14, lineHeight: 20, color: C.ink },
  bannerSub: { fontFamily: F.m, fontSize: 12, lineHeight: 18, color: C.ink2 },
  plus: { width: 57, borderRadius: 16, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },

  focusOuter: { backgroundColor: C.white, borderRadius: 40, paddingBottom: 29, gap: 20, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 30, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  focusTint: { borderRadius: 40, borderWidth: 1, borderColor: C.white, paddingTop: 54, paddingBottom: 43 },
  focusHead: { position: 'absolute', top: 17, left: 28, right: 28, flexDirection: 'row', alignItems: 'center', gap: 8 },
  focusTile: { width: 28, height: 28, borderRadius: 9, backgroundColor: TILE_BG, alignItems: 'center', justifyContent: 'center' },
  focusLabel: { flex: 1, fontFamily: F.b, fontSize: 14, lineHeight: 20, color: C.ink },
  badge: { backgroundColor: BADGE_BG, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 5 },
  badgeText: { fontFamily: F.b, fontSize: 12, lineHeight: 18, color: C.primary },
  glass: { backgroundColor: 'rgba(255,255,255,0.59)', borderWidth: 1, borderColor: C.white, borderRadius: 40, paddingHorizontal: 18, paddingVertical: 30, gap: 50 },
  deckTitle: { fontFamily: F.b, fontSize: 32, lineHeight: 44, letterSpacing: -0.32, color: C.night },
  deckBody: { fontFamily: F.m, fontSize: 12, lineHeight: 18, color: '#727272' },
  deckMeta: { fontFamily: F.s, fontSize: 14, lineHeight: 24, color: C.ink },
  startRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  start: { width: 169, height: 54, borderRadius: 16, backgroundColor: '#192FA9', alignItems: 'center', justifyContent: 'center' },
  startText: { fontFamily: F.b, fontSize: 16, lineHeight: 26, color: C.white },
  mins: { fontFamily: F.s, fontSize: 14, lineHeight: 24, color: C.ink2 },
  nextUp: { position: 'absolute', bottom: 12, left: 20, right: 20, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  nextLabel: { fontFamily: F.r, fontSize: 14, lineHeight: 24, color: C.ink2 },
  nextTopic: { fontFamily: F.s, fontSize: 14, lineHeight: 24, color: C.ink, flexShrink: 1 },

  weekWrap: { marginHorizontal: 13, gap: 8 },
  weekHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  weekTitle: { flex: 1, fontFamily: F.b, fontSize: 17, lineHeight: 24, color: C.ink },
  weekRange: { fontFamily: F.b, fontSize: 14, lineHeight: 20, color: C.ink2 },
  weekRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 8, paddingVertical: 12, borderRadius: 12 },
  day: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 5 },
  dayLabel: { fontFamily: F.r, fontSize: 12, lineHeight: 18, color: C.ink2 },
  dayDate: { fontFamily: F.b, fontSize: 16, lineHeight: 26, color: C.ink },

  coursesHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 },
  coursesTitle: { fontFamily: F.b, fontSize: 18, lineHeight: 28, color: C.ink },
  seeAll: { fontFamily: F.s, fontSize: 16, lineHeight: 26, color: C.primary },
  cc: { width: 150, padding: 14, gap: 6, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  chip: { width: 32, height: 32, borderRadius: 10.24, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  ccCode: { fontFamily: F.s, fontSize: 16, lineHeight: 26, color: C.ink },
  ccSub: { fontFamily: F.m, fontSize: 12, lineHeight: 18, color: C.ink3 },
});
