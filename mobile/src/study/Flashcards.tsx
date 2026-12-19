import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card, friendly, study } from '../api';
import { useNav } from '../nav';
import { haptic } from '../sound';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Btn, Icon, T } from '../ui';

/** Flip cards made from the student's own notes. */
export default function Flashcards({ id }: { id: string }) {
  const { s } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const d = s.decks.find((x) => x.id === id);
  const [cards, setCards] = useState<Card[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [i, setI] = useState(0);
  const [back, setBack] = useState(false);
  const [known, setKnown] = useState<Set<string>>(new Set());

  useEffect(() => { study.cards(id).then(setCards).catch((e) => setErr(friendly(e))); }, [id]);
  if (!d) return null;
  const list = cards ?? [];
  const c = list[i];
  const go = (k: number) => { setI((k + list.length) % list.length); setBack(false); };
  const mark = (ok: boolean) => {
    haptic.tap();
    setKnown((p) => { const n = new Set(p); if (ok) n.add(c.id); else n.delete(c.id); return n; });
    go(i + 1);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View style={st.bar}>
        <Pressable onPress={nav.pop} style={st.ib} accessibilityLabel="Close"><Icon n="x" /></Pressable>
        <T v="heading" style={{ flex: 1, textAlign: 'center' }}>Flashcards</T>
        <T v="label" c={C.ink2} style={{ width: 44, textAlign: 'right' }}>{list.length ? `${i + 1}/${list.length}` : ''}</T>
      </View>
      {!cards ? (
        <View style={st.center}>{err ? <T v="bodyStrong" style={{ textAlign: 'center' }}>{err}</T> : <ActivityIndicator color={C.primary} size="large" />}</View>
      ) : !c ? (
        <View style={st.center}><T v="bodyStrong" style={{ textAlign: 'center' }}>No flashcards yet. They’re made a minute after your notes are read.</T></View>
      ) : (
        <View style={{ flex: 1, padding: 20, gap: 16 }}>
          <T v="caption" c={C.ink2} style={{ textAlign: 'center' }}>{d.code} · {known.size} of {list.length} known</T>
          <Pressable onPress={() => { haptic.tap(); setBack((b) => !b); }} style={[st.card, back && { backgroundColor: C.night, borderColor: C.night }]}
            accessibilityRole="button" accessibilityLabel={back ? `Answer: ${c.back}` : `Question: ${c.front}. Tap to see the answer.`}>
            <T v="label" c={back ? C.gold : C.primary}>{back ? 'Answer' : 'Term or question'}</T>
            <T style={{ fontFamily: F.b, fontSize: back ? 20 : 24, lineHeight: back ? 28 : 31, color: back ? C.white : C.ink, textAlign: 'center' }}>{back ? c.back : c.front}</T>
            <T v="caption" c={back ? C.soft : C.ink3}>{back ? (c.page ? `From ${d.kind === 'slides' ? 'slide' : 'page'} ${c.page}` : ' ') : 'Tap to flip'}</T>
          </Pressable>
          {back ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn kind="outline" label="Still learning" onPress={() => mark(false)} style={{ flex: 1 }} />
              <Btn label="I knew it" icon="check" onPress={() => mark(true)} style={{ flex: 1 }} />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn kind="outline" label="Previous" onPress={() => go(i - 1)} style={{ flex: 1 }} />
              <Btn kind="outline" label="Next" onPress={() => go(i + 1)} style={{ flex: 1 }} />
            </View>
          )}
          {c.page != null && (
            <Pressable onPress={() => nav.push({ name: 'notes', id: d.id, page: c.page! - 1 })} style={st.link} accessibilityRole="button">
              <Icon n="eye" c={C.primary} s={18} /><T v="label" c={C.primary}>Open this page in my notes</T>
            </Pressable>
          )}
        </View>
      )}
      <View style={{ height: insets.bottom + 8 }} />
    </View>
  );
}

const st = StyleSheet.create({
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  ib: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  card: { flex: 1, maxHeight: 420, borderRadius: 24, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.surface, padding: 24, alignItems: 'center', justifyContent: 'space-between' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 12 },
});
