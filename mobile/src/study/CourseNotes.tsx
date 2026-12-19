import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNav } from '../nav';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Icon, IconName, T, TAB_SPACE } from '../ui';
import { processing, view } from './deckData';
import { usePaywall } from './Paywall';

const fmtDay = (ts: number) => new Date(ts).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** Course Notes tab: every upload, grouped by course, plus revision check-ins. (No Figma frame yet — built in the Study/Home style.) */
export default function CourseNotes() {
  const { s } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const paywall = usePaywall();
  const now = Date.now();
  const checks = s.reviews.filter((r) => r.status !== 'passed').sort((a, b) => a.dueAt - b.dueAt);
  const upload = (code?: string) => {
    if (!s.pro && s.freeUploads <= 0) return paywall(() => nav.push({ name: 'upload', code }));
    nav.push({ name: 'upload', code });
  };
  const courses = s.acad?.courses ?? [];
  const codes = [...new Set([...courses.map((c) => c.code), ...s.decks.map((d) => d.code)])];
  const groups = codes.map((code) => ({ code, title: courses.find((c) => c.code === code)?.title, decks: s.decks.filter((d) => d.code === code) })).filter((g) => g.decks.length);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: TAB_SPACE + 24, paddingHorizontal: 16, gap: 20 }} showsVerticalScrollIndicator={false}>
      <View>
        <T style={st.kicker}>Your library</T>
        <T style={st.title}>Course Notes</T>
        <T style={st.sub}>{s.decks.length ? `${s.decks.length} upload${s.decks.length > 1 ? 's' : ''} · ${groups.length} course${groups.length === 1 ? '' : 's'}` : 'Notes, slides and photos you upload live here'}</T>
      </View>

      <View style={{ flexDirection: 'row', gap: 4 }}>
        <Pressable onPress={() => upload()} style={st.banner} accessibilityRole="button">
          <T style={st.bannerTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>Upload Your Course Materials and notes</T>
          <T style={st.bannerSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>AI finds the topics and writes practice questions.</T>
        </Pressable>
        <Pressable onPress={() => upload()} style={st.plus} accessibilityRole="button" accessibilityLabel="Upload course materials"><Icon n="plus" c={C.white} s={24} /></Pressable>
      </View>

      {checks.length > 0 && (
        <View style={{ gap: 10 }}>
          <T style={st.section}>Revision check-ins</T>
          {checks.slice(0, 4).map((r) => {
            const due = r.dueAt <= now;
            return (
              <Pressable key={r.id} onPress={() => nav.push({ name: 'review', id: r.id })} style={[st.card, due && { borderColor: C.gold, backgroundColor: C.goldSoft }]} accessibilityRole="button">
                <View style={[st.tile, { backgroundColor: due ? C.gold : C.soft }]}><Icon n="calendar" c={due ? C.night : C.primary} s={20} /></View>
                <View style={{ flex: 1 }}>
                  <T style={st.rowTitle} numberOfLines={1}>{r.topic}</T>
                  <T style={st.rowSub}>{r.code} · {due ? 'Due now — 1 quick question' : `Due ${fmtDay(r.dueAt)}`}</T>
                </View>
                <Icon n="chevBig" c={C.ink3} s={16} />
              </Pressable>
            );
          })}
        </View>
      )}

      {groups.length === 0 ? (
        <View style={[st.card, { flexDirection: 'column', alignItems: 'flex-start', gap: 6, padding: 18 }]}>
          <View style={[st.tile, { backgroundColor: C.soft }]}><Icon n="fileCopy" c={C.primary} s={22} /></View>
          <T style={[st.rowTitle, { fontSize: 16, marginTop: 4 }]}>No notes yet</T>
          <T style={st.rowSub}>Upload lecture notes, slides or photos of your notebook. We turn them into practice questions you can earn spins with.</T>
        </View>
      ) : (
        groups.map((g) => (
          <View key={g.code} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T style={st.section} numberOfLines={1}>{g.code}{g.title ? ` · ${g.title}` : ''}</T>
              <Pressable onPress={() => upload(g.code)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Add notes to ${g.code}`}><T style={st.add}>Add</T></Pressable>
            </View>
            {g.decks.map((d) => {
              const tpl = view(d);
              const wip = processing(d);
              const ic: IconName = d.kind === 'photos' ? 'camera' : d.kind === 'slides' ? 'slides' : 'file';
              return (
                <Pressable key={d.id} onPress={() => nav.push({ name: 'deck', id: d.id })} style={st.card} accessibilityRole="button">
                  <View style={[st.tile, { backgroundColor: C.soft }]}><Icon n={ic} c={C.primary} s={20} /></View>
                  <View style={{ flex: 1 }}>
                    <T style={st.rowTitle} numberOfLines={1}>{d.fileName}</T>
                    <T style={st.rowSub} numberOfLines={1}>{wip ? 'AI is reading these notes…' : d.status === 'failed' ? 'Couldn’t be read · open to retry' : `${d.remote && !d.topics ? `${d.questions ?? 0} questions` : `${tpl.topics.length} topics`} · `}{wip || d.status === 'failed' ? '' : d.attempts ? `${d.attempts} practice${d.attempts > 1 ? 's' : ''}${d.best != null ? ` · best ${d.best}%` : ''}` : 'not practised yet'}</T>
                  </View>
                  {d.unreadable.length > 0 ? <Icon n="alert" c={C.danger} s={18} /> : <Icon n="chevBig" c={C.ink3} s={16} />}
                </Pressable>
              );
            })}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  kicker: { fontFamily: F.m, fontSize: 12, lineHeight: 18, color: C.primary },
  title: { fontFamily: 'DMSans_800ExtraBold', fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: C.ink },
  sub: { fontFamily: F.m, fontSize: 12, lineHeight: 18, color: C.ink2 },
  banner: { flex: 1, height: 56, borderRadius: 16, backgroundColor: '#EFEEF4', paddingHorizontal: 12, justifyContent: 'center' },
  bannerTitle: { fontFamily: F.b, fontSize: 14, lineHeight: 20, color: C.ink },
  bannerSub: { fontFamily: F.m, fontSize: 12, lineHeight: 18, color: C.ink2 },
  plus: { width: 57, borderRadius: 16, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  section: { fontFamily: F.b, fontSize: 17, lineHeight: 24, color: C.ink, flexShrink: 1 },
  add: { fontFamily: F.s, fontSize: 16, lineHeight: 26, color: C.primary },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  tile: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: F.s, fontSize: 15, lineHeight: 22, color: C.ink },
  rowSub: { fontFamily: F.m, fontSize: 12, lineHeight: 18, color: C.ink2 },
});
