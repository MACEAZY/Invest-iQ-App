import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNav } from '../nav';
import { haptic } from '../sound';
import { Deck as DeckT, useStore } from '../store';
import { C, F } from '../theme';
import { Btn, Icon, T, useToast } from '../ui';
import { pickClearerPhoto, pickNotes } from './ai';
import { Qn, TEMPLATES } from './content';

/** Questions the AI could write — anything tied to an unreadable page waits for a clearer copy. */
export const readyQuestions = (d: DeckT): Qn[] => TEMPLATES[d.tpl].questions.filter((q) => !d.unreadable.includes(q.page - 1));

export function useClearerCopy() {
  const { set } = useStore();
  const toast = useToast();
  return async (d: DeckT, pageIdx: number) => {
    const uri = d.kind === 'photos' ? await pickClearerPhoto() : (await pickNotes(d.kind)) && 'ok';
    if (!uri) return;
    set((p) => ({
      ...p,
      decks: p.decks.map((x) => x.id !== d.id ? x : {
        ...x,
        unreadable: x.unreadable.filter((n) => n !== pageIdx),
        photos: x.photos && typeof uri === 'string' && uri !== 'ok' ? x.photos.map((ph, i) => (i === pageIdx % x.photos!.length ? uri : ph)) : x.photos,
      }),
    }));
    haptic.win();
    toast(`Page ${pageIdx + 1} is readable now — new questions added`);
  };
}

export default function Deck({ id }: { id: string }) {
  const { s } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const clearer = useClearerCopy();
  const d = s.decks.find((x) => x.id === id);
  if (!d) return null;
  const tpl = TEMPLATES[d.tpl];
  const qs = readyQuestions(d);
  const pages = tpl.pages.length;
  const weak = s.reviews.filter((r) => r.deckId === d.id && r.status !== 'passed');

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View style={st.bar}>
        <Pressable onPress={nav.pop} style={st.ib} accessibilityLabel="Back"><Icon n="back" /></Pressable>
        <T v="heading" style={{ flex: 1, textAlign: 'center' }}>{d.code}</T>
        <Pressable onPress={() => nav.push({ name: 'notes', id: d.id, page: 0 })} style={st.ib} accessibilityLabel="Open my notes"><Icon n="eye" /></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 150, gap: 14 }}>
        <View style={{ gap: 6 }}>
          <View style={st.ok}><Icon n="sparkle" c={C.success} s={14} /><T v="caption" c={C.success} style={{ fontFamily: F.b }}>AI read {pages - d.unreadable.length} of {pages} {d.kind === 'slides' ? 'slides' : 'pages'}</T></View>
          <T v="title" style={{ fontSize: 24, lineHeight: 30 }}>{d.fileName}</T>
          <T v="body" c={C.ink2}>{d.title}</T>
        </View>

        {d.unreadable.map((pi) => (
          <View key={pi} style={st.warn}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Icon n="alert" c={C.danger} s={22} />
              <View style={{ flex: 1 }}>
                <T v="bodyStrong">Page {pi + 1} is too blurry to read</T>
                <T v="caption" c={C.ink2} style={{ fontSize: 13 }}>Upload a clearer copy and we’ll add the questions from it.</T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Btn small kind="outline" icon="eye" label="See page" onPress={() => nav.push({ name: 'notes', id: d.id, page: pi })} style={{ flex: 1 }} />
              <Btn small kind="dark" icon="camera" label="Upload clearer copy" onPress={() => clearer(d, pi)} style={{ flex: 1.4 }} />
            </View>
          </View>
        ))}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          {[[String(tpl.topics.length), 'Topics'], [String(qs.length), 'Questions'], [d.best != null ? `${d.best}%` : '—', 'Best score']].map(([v, l]) => (
            <View key={l} style={st.stat}><T v="title">{v}</T><T v="caption" c={C.ink2}>{l}</T></View>
          ))}
        </View>

        <T v="heading" style={{ marginTop: 6 }}>Topics found</T>
        {tpl.topics.map((t) => {
          const ps = tpl.pages.map((p, i) => (p.topic === t ? i : -1)).filter((i) => i >= 0);
          const blocked = ps.some((i) => d.unreadable.includes(i));
          const n = qs.filter((q) => q.topic === t).length;
          const isWeak = weak.some((w) => w.topic === t);
          return (
            <View key={t} style={st.topic}>
              <View style={{ flex: 1 }}>
                <T v="bodyStrong">{t}</T>
                <T v="caption" c={C.ink2}>{d.kind === 'slides' ? 'Slides' : 'Pages'} {ps.map((i) => i + 1).join(', ')} · {n} question{n === 1 ? '' : 's'}{blocked ? ' · 1 page unreadable' : ''}</T>
              </View>
              {isWeak && <View style={[st.chip, { backgroundColor: C.goldSoft }]}><T v="caption" c="#B97A0C" style={{ fontFamily: F.b }}>Revise</T></View>}
            </View>
          );
        })}
        <T v="caption" c={C.ink3} style={{ textAlign: 'center', marginTop: 4 }}>
          Prototype: questions come from sample {tpl.label.split(' · ')[0]} notes until the AI is connected.
        </T>
      </ScrollView>
      <View style={[st.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Btn label={`${d.attempts ? 'Practise again' : 'Start practice'} · ${qs.length} questions`} icon="sparkle" onPress={() => nav.push({ name: 'practice', id: d.id })} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  ib: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  ok: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: C.successSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  warn: { padding: 14, borderRadius: 18, backgroundColor: C.dangerSoft, borderWidth: 1, borderColor: '#F6C7C9' },
  stat: { flex: 1, padding: 12, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  topic: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  chip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 20, paddingTop: 12, backgroundColor: 'rgba(248,247,252,0.96)', borderTopWidth: 1, borderColor: C.line },
});
