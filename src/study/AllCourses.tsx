// "See All" from Study home: every course with its uploads, scores and revision status.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNav } from '../nav';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Icon, T } from '../ui';
import { usePaywall } from './Paywall';

export default function AllCourses() {
  const { s } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const paywall = usePaywall();
  const acad = s.acad!;

  const upload = (code: string) => {
    if (!s.pro && s.freeUploads <= 0) return paywall(() => nav.push({ name: 'upload', code }));
    nav.push({ name: 'upload', code });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View style={st.bar}>
        <Pressable onPress={nav.pop} style={st.ib} accessibilityLabel="Back"><Icon n="back" /></Pressable>
        <T v="heading" style={{ flex: 1, textAlign: 'center' }}>My courses</T>
        <Pressable onPress={() => nav.push({ name: 'courses' })} style={st.ib} accessibilityRole="button" accessibilityLabel="Edit courses">
          <T v="bodyStrong" c={C.primary}>Edit</T>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 10 }}>
        <T v="body" c={C.ink2} style={{ marginBottom: 4 }}>{acad.dept} · {acad.level} Level · {acad.sem} semester · {acad.courses.length} course{acad.courses.length === 1 ? '' : 's'}</T>
        {acad.courses.map((c) => {
          const decks = s.decks.filter((d) => d.code === c.code);
          const best = decks.reduce<number | null>((m, d) => (d.best == null ? m : Math.max(m ?? 0, d.best)), null);
          const weak = s.reviews.filter((r) => r.code === c.code && r.status !== 'passed').length;
          return (
            <Pressable key={c.code} onPress={() => (decks[0] ? nav.push({ name: 'deck', id: decks[0].id }) : upload(c.code))} style={st.card} accessibilityRole="button">
              <View style={st.code}>
                <T v="caption" c={C.primary} style={{ fontFamily: F.x }}>{c.code.split(' ')[0]}</T>
                <T v="caption" c={C.primary} style={{ fontFamily: F.x, lineHeight: 14 }}>{c.code.split(' ')[1] ?? ''}</T>
              </View>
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
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  ib: { minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  code: { width: 48, height: 48, borderRadius: 14, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  score: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
});
