import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { friendly, Guide as GuideT, study } from '../api';
import { useNav } from '../nav';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Btn, Icon, T } from '../ui';

/** A revision guide written from the student's notes (made once, then kept). */
export default function Guide({ id }: { id: string }) {
  const { s } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const d = s.decks.find((x) => x.id === id);
  const [g, setG] = useState<GuideT | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = () => { setErr(null); study.guide(id).then((r) => setG(r.guide)).catch((e) => setErr(friendly(e))); };
  useEffect(load, [id]);
  if (!d) return null;
  const unit = d.kind === 'slides' ? 'Slides' : 'Pages';

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View style={st.bar}>
        <Pressable onPress={nav.pop} style={st.ib} accessibilityLabel="Back"><Icon n="back" /></Pressable>
        <T v="heading" style={{ flex: 1, textAlign: 'center' }}>Study guide</T>
        <View style={st.ib} />
      </View>
      {!g ? (
        <View style={st.center}>
          {err ? <><T v="bodyStrong" style={{ textAlign: 'center' }}>{err}</T><Btn label="Try again" onPress={load} style={{ marginTop: 16 }} /></>
            : <><ActivityIndicator color={C.primary} size="large" /><T v="body" c={C.ink2} style={{ marginTop: 14, textAlign: 'center' }}>Writing your guide from your notes… this can take up to a minute the first time.</T></>}
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40, gap: 14 }}>
          <T v="caption" c={C.ink2}>{d.code} · {d.fileName}</T>
          <View style={st.card}><T v="label" c={C.primary}>Overview</T><T v="body" style={{ marginTop: 6, lineHeight: 23 }}>{g.overview}</T></View>
          {g.sections.map((sec) => (
            <View key={sec.topic} style={st.card}>
              <T v="heading">{sec.topic}</T>
              {sec.pages.length > 0 && (
                <Pressable onPress={() => nav.push({ name: 'notes', id: d.id, page: Math.max(0, sec.pages[0] - 1) })} hitSlop={6} accessibilityRole="button">
                  <T v="caption" c={C.primary} style={{ fontFamily: F.b, marginTop: 2 }}>{unit} {sec.pages.join(', ')} · open</T>
                </Pressable>
              )}
              <View style={{ gap: 8, marginTop: 10 }}>
                {sec.key_points.map((k, n) => (
                  <View key={n} style={{ flexDirection: 'row', gap: 8 }}><T v="body" c={C.primary}>•</T><T v="body" style={{ flex: 1, lineHeight: 23 }}>{k}</T></View>
                ))}
              </View>
              {sec.terms.length > 0 && (
                <View style={{ gap: 6, marginTop: 12 }}>
                  <T v="label" c={C.ink2}>Key terms</T>
                  {sec.terms.map((t) => <T key={t.term} v="body" style={{ lineHeight: 22 }}><T v="bodyStrong">{t.term}</T> — {t.meaning}</T>)}
                </View>
              )}
            </View>
          ))}
          {g.exam_tips.length > 0 && (
            <View style={[st.card, { backgroundColor: C.goldSoft, borderColor: '#F5DDA8' }]}>
              <T v="label" c="#B97A0C">Exam tips</T>
              <View style={{ gap: 8, marginTop: 8 }}>{g.exam_tips.map((t, n) => <T key={n} v="body" style={{ lineHeight: 23 }}>{n + 1}. {t}</T>)}</View>
            </View>
          )}
          <T v="caption" c={C.ink3} style={{ textAlign: 'center' }}>Written by AI from your notes only. Check anything important against your lecture material.</T>
        </ScrollView>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  ib: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  card: { padding: 16, borderRadius: 18, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
});
