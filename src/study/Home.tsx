import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { useNav } from '../nav';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Avatar, Icon, IconName, T, TAB_SPACE } from '../ui';
import { STUDY, TEMPLATES } from './content';
import { liveStreak, practisedToday } from './logic';
import { usePaywall } from './Paywall';

const greet = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};
const fmtDay = (ts: number) => new Date(ts).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export default function StudyHome() {
  const { s } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const paywall = usePaywall();
  const acad = s.acad!;
  const streak = liveStreak(s);
  const today = practisedToday(s);
  const now = Date.now();
  const checks = s.reviews.filter((r) => r.status !== 'passed').sort((a, b) => a.dueAt - b.dueAt);
  const due = checks.filter((r) => r.dueAt <= now);
  const R = 24, CIRC = 2 * Math.PI * R;

  const upload = (kind?: 'pdf' | 'slides' | 'photos', code?: string) => {
    if (!s.pro && s.freeUploads <= 0) return paywall(() => nav.push({ name: 'upload', kind, code }));
    nav.push({ name: 'upload', kind, code });
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top, paddingBottom: TAB_SPACE + 20 }} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={st.bar}>
        <View style={{ flex: 1 }}>
          <T v="title">{greet()}, {s.name.split(' ')[0]}</T>
          <T v="caption" c={C.ink2} style={{ fontSize: 13 }}>{acad.dept} · {acad.level} Level · {acad.sem} semester</T>
        </View>
        <Pressable onPress={() => nav.push({ name: 'profile' })} accessibilityLabel="Profile" style={st.me}><Avatar i={s.photo ?? s.avatar} size={42} /></Pressable>
      </View>

      {/* Streak + rewards */}
      <LinearGradient colors={['#2A1670', C.night]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.streak}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T style={{ fontSize: 26 }}>🔥</T>
              <T v="display" c={C.white} style={{ fontSize: 28 }}>{streak ? `${streak}-day streak` : 'Start your streak'}</T>
            </View>
            <T v="caption" c={today ? '#BFF3DC' : C.soft} style={{ fontSize: 13, marginTop: 2 }}>
              {today ? 'Done for today — see you tomorrow' : `Answer ${STUDY.minAnswersForStreak} practice questions today to ${streak ? 'keep' : 'start'} it`}
            </T>
          </View>
          <View style={{ width: 60, height: 60, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={`${s.correctBank} of ${STUDY.correctPerSpin} correct answers toward your next free spin`}>
            <Svg width={60} height={60} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
              <Circle cx={30} cy={30} r={R} stroke="rgba(255,255,255,0.14)" strokeWidth={6} fill="none" />
              <Circle cx={30} cy={30} r={R} stroke={C.gold} strokeWidth={6} fill="none" strokeLinecap="round" strokeDasharray={`${CIRC} ${CIRC}`} strokeDashoffset={CIRC * (1 - s.correctBank / STUDY.correctPerSpin)} />
            </Svg>
            <T v="label" c={C.white} style={{ fontFamily: F.x }}>{s.correctBank}/{STUDY.correctPerSpin}</T>
          </View>
        </View>
        <View style={st.week}>
          {Array.from({ length: 7 }, (_, i) => {
            const on = i >= 7 - Math.min(streak, 7);
            return <View key={i} style={[st.wd, on && { backgroundColor: C.gold }]}>{on && <T style={{ fontSize: 11 }}>🔥</T>}</View>;
          })}
        </View>
        <View style={st.perks}>
          <Pressable onPress={() => nav.home('play')} style={[st.perk, s.bonusSpins > 0 && { backgroundColor: 'rgba(245,184,61,0.18)', borderColor: 'rgba(245,184,61,0.5)' }]} accessibilityRole="button">
            <Icon n="gift" c={C.gold} s={18} />
            <T v="caption" c={C.white} style={{ fontFamily: F.b, flexShrink: 1 }}>{s.bonusSpins > 0 ? `${s.bonusSpins} bonus spin${s.bonusSpins > 1 ? 's' : ''} ready` : `${STUDY.correctPerSpin - s.correctBank} correct to a free spin`}</T>
          </Pressable>
          <View style={st.perk}>
            <Icon n="bolt" c={C.gold} s={18} />
            <T v="caption" c={C.white} style={{ fontFamily: F.b, flexShrink: 1 }}>{streak >= STUDY.discountFrom ? 'Genius stake ₦800' : `Day ${STUDY.discountFrom}: Genius for ₦800`}</T>
          </View>
        </View>
      </LinearGradient>

      {/* Check-ins */}
      {checks.length > 0 && (
        <View style={{ paddingHorizontal: 20, marginTop: 18, gap: 10 }}>
          <T v="heading">Revision check-ins</T>
          {checks.slice(0, 3).map((r) => {
            const isDue = r.dueAt <= now;
            return (
              <Pressable key={r.id} onPress={() => nav.push({ name: 'review', id: r.id })} style={[st.card, isDue && { borderColor: C.gold, backgroundColor: C.goldSoft }]} accessibilityRole="button">
                <View style={[st.tile, { backgroundColor: isDue ? C.gold : C.soft }]}><Icon n="calendar" c={isDue ? C.night : C.primary} s={20} /></View>
                <View style={{ flex: 1 }}>
                  <T v="bodyStrong">{r.topic}</T>
                  <T v="caption" c={C.ink2}>{r.code} · {isDue ? 'Due now — 1 quick question' : `Due ${fmtDay(r.dueAt)} · check early`}</T>
                </View>
                <Icon n="right" c={C.ink3} />
              </Pressable>
            );
          })}
          {due.length > 3 && <T v="caption" c={C.ink2}>+{due.length - 3} more due</T>}
        </View>
      )}

      {/* Upload hero */}
      <View style={st.hero}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={st.badge}><Icon n="sparkle" c={C.primary} s={14} /><T v="caption" c={C.primary} style={{ fontFamily: F.b }}>AI practice</T></View>
          <T v="caption" c={s.pro ? C.success : C.ink2} style={{ fontFamily: F.b }}>{s.pro ? 'Pro · unlimited' : s.freeUploads > 0 ? `${s.freeUploads} free upload` : 'Pro feature'}</T>
        </View>
        <T v="title" style={{ marginTop: 10, fontSize: 21, lineHeight: 27 }}>Turn your lecture notes into practice questions</T>
        <T v="body" c={C.ink2} style={{ marginTop: 4 }}>Get rewarded as you practise and see what to revise before your exam.</T>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {([['pdf', 'file', 'PDF'], ['slides', 'slides', 'Slides'], ['photos', 'camera', 'Photos']] as ['pdf' | 'slides' | 'photos', IconName, string][]).map(([k, n, l]) => (
            <Pressable key={k} onPress={() => upload(k)} style={({ pressed }) => [st.up, pressed && { transform: [{ scale: 0.97 }] }]} accessibilityRole="button" accessibilityLabel={`Upload ${l}`}>
              <Icon n={n} c={C.primary} />
              <T v="label">{l}</T>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Courses */}
      <View style={{ paddingHorizontal: 20, marginTop: 20, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T v="heading">My courses</T>
          <Pressable onPress={() => nav.push({ name: 'courses' })} hitSlop={8}><T v="label" c={C.primary}>Edit</T></Pressable>
        </View>
        {acad.courses.length === 0 && (
          <Pressable onPress={() => nav.push({ name: 'courses' })} style={[st.card, { borderStyle: 'dashed', borderColor: '#CFC7F5' }]} accessibilityRole="button">
            <View style={st.code}><Icon n="plus" c={C.primary} s={20} /></View>
            <View style={{ flex: 1 }}>
              <T v="bodyStrong">Add your courses</T>
              <T v="caption" c={C.ink2}>We’ll suggest them for {acad.dept} · {acad.level} Level</T>
            </View>
            <Icon n="right" c={C.ink3} s={20} />
          </Pressable>
        )}
        {acad.courses.map((c) => {
          const decks = s.decks.filter((d) => d.code === c.code);
          const best = decks.reduce<number | null>((m, d) => (d.best == null ? m : Math.max(m ?? 0, d.best)), null);
          const weak = s.reviews.filter((r) => r.code === c.code && r.status !== 'passed').length;
          return (
            <Pressable key={c.code} onPress={() => (decks[0] ? nav.push({ name: 'deck', id: decks[0].id }) : upload(undefined, c.code))} style={st.card} accessibilityRole="button">
              <View style={st.code}><T v="caption" c={C.primary} style={{ fontFamily: F.x }}>{c.code.split(' ')[0]}</T><T v="caption" c={C.primary} style={{ fontFamily: F.x, lineHeight: 14 }}>{c.code.split(' ')[1] ?? ''}</T></View>
              <View style={{ flex: 1 }}>
                <T v="bodyStrong" numberOfLines={1}>{c.title}</T>
                <T v="caption" c={C.ink2}>
                  {decks.length ? `${decks.length} upload${decks.length > 1 ? 's' : ''}${best != null ? ` · best ${best}%` : ''}${weak ? ` · ${weak} to revise` : ''}` : 'No notes yet — tap to upload'}
                </T>
              </View>
              {best != null ? (
                <View style={[st.score, { backgroundColor: best >= 75 ? C.successSoft : best >= 50 ? C.goldSoft : C.dangerSoft }]}>
                  <T v="label" c={best >= 75 ? C.success : best >= 50 ? '#B97A0C' : C.danger}>{best}%</T>
                </View>
              ) : <Icon n="upload" c={C.ink3} s={20} />}
            </Pressable>
          );
        })}
      </View>

      {/* Recent uploads */}
      {s.decks.length > 0 && (
        <View style={{ paddingHorizontal: 20, marginTop: 20, gap: 10 }}>
          <T v="heading">Recent uploads</T>
          {s.decks.slice(0, 4).map((d) => (
            <Pressable key={d.id} onPress={() => nav.push({ name: 'deck', id: d.id })} style={st.card}>
              <View style={[st.tile, { backgroundColor: C.soft }]}><Icon n={d.kind === 'photos' ? 'camera' : d.kind === 'slides' ? 'slides' : 'file'} c={C.primary} s={20} /></View>
              <View style={{ flex: 1 }}>
                <T v="bodyStrong" numberOfLines={1}>{d.fileName}</T>
                <T v="caption" c={C.ink2}>{d.code} · {TEMPLATES[d.tpl].topics.length} topics · {d.attempts ? `${d.attempts} practice${d.attempts > 1 ? 's' : ''}` : 'not practised yet'}</T>
              </View>
              {d.unreadable.length > 0 && <Icon n="alert" c={C.danger} s={18} />}
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 16, paddingVertical: 10, gap: 10 },
  me: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  streak: { marginHorizontal: 20, marginTop: 4, borderRadius: 24, padding: 18, overflow: 'hidden' },
  week: { flexDirection: 'row', gap: 6, marginTop: 14 },
  wd: { flex: 1, height: 26, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  perks: { flexDirection: 'row', gap: 8, marginTop: 12 },
  perk: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  tile: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  code: { width: 46, height: 46, borderRadius: 14, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  score: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  hero: { marginHorizontal: 20, marginTop: 20, padding: 16, borderRadius: 22, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, shadowColor: '#3A2381', shadowOpacity: 0.1, shadowRadius: 20, shadowOffset: { width: 0, height: 12 } },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.soft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  up: { flex: 1, height: 74, borderRadius: 16, backgroundColor: C.bg, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center', gap: 6 },
});
