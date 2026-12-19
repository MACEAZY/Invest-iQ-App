import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNav } from '../nav';
import { haptic } from '../sound';
import { friendly, study } from '../api';
import { Deck, useStore } from '../store';
import { C } from '../theme';
import { Btn, Icon, IconName, T, useToast } from '../ui';
import { Kind, pickNotes, Picked } from './ai';
import { PremiumNote } from './Paywall';

const KINDS: [Kind, IconName, string, string][] = [
  ['pdf', 'file', 'Document', 'PDF, Word or text file'],
  ['slides', 'slides', 'Slides', 'PowerPoint (.pptx) or PDF'],
  ['photos', 'camera', 'Photos', 'Pictures of your notebook'],
];

/** Shown while the file goes up. Reading it happens on the server; the deck screen shows that progress. */
function Uploading({ picked, done, total }: { picked: Picked; done: number; total: number }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 1400, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [spin]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 24 }}>
      <View style={{ width: 120, height: 120, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[st.orbit, { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]} />
        <View style={st.core}><Icon n="upload" c={C.white} s={34} /></View>
      </View>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <T v="title" style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">Uploading your notes…</T>
        <T v="body" c={C.ink2} style={{ textAlign: 'center' }} numberOfLines={1}>{picked.fileName}</T>
        {total > 1 && <T v="caption" c={C.ink3}>{done} of {total} uploaded</T>}
      </View>
    </View>
  );
}

export default function Upload({ code: code0, kind: kind0 }: { code?: string; kind?: Kind }) {
  const { s, set } = useStore();
  const nav = useNav();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const courses = s.acad?.courses ?? [];
  const [code, setCode] = useState(code0 ?? courses[0]?.code ?? '');
  const [kind, setKind] = useState<Kind>(kind0 ?? 'pdf');
  const [picked, setPicked] = useState<Picked | null>(null);
  const course = courses.find((c) => c.code === code);

  const choose = async () => {
    try {
      const p = await pickNotes(kind);
      if (p) { haptic.tap(); send(p); }
    } catch {
      toast('Could not open your files');
    }
  };

  const [prog, setProg] = useState<[number, number]>([0, 1]);
  const send = async (p: Picked) => {
    if (!course) return;
    setPicked(p);
    try {
      const id = await study.upload({ code: course.code, title: course.title, kind: p.kind, files: p.files }, (a, b) => setProg([a, b]));
      const deck: Deck = {
        id, code: course.code, title: course.title, kind: p.kind, fileName: p.fileName, photos: p.photos, unreadable: [],
        createdAt: Date.now(), attempts: 0, best: null, remote: true, status: 'queued',
      };
      set((x) => ({ ...x, decks: [deck, ...x.decks.filter((d) => d.id !== id)], freeUploads: Math.max(0, x.freeUploads - 1) }));
      haptic.win();
      nav.replace({ name: 'deck', id });
    } catch (e) {
      setPicked(null);
      toast(friendly(e));
    }
  };

  if (picked && course) return <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}><Uploading picked={picked} done={prog[0]} total={prog[1]} /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View style={st.bar}>
        <Pressable onPress={nav.pop} style={st.ib} accessibilityLabel="Close"><Icon n="x" /></Pressable>
        <T v="heading" style={{ flex: 1, textAlign: 'center' }}>Upload notes</T>
        <View style={st.ib} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 230, gap: 22 }}>
        <View style={{ gap: 10 }}>
          <T v="label" c={C.ink2}>Course</T>
          {courses.map((c) => (
            <Pressable key={c.code} onPress={() => setCode(c.code)} style={[st.row, code === c.code && st.rowOn]} accessibilityRole="radio" accessibilityState={{ selected: code === c.code }}>
              <T v="label" c={C.primary} style={{ width: 64 }}>{c.code}</T>
              <T v="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>{c.title}</T>
              {code === c.code ? <View style={st.tick}><Icon n="check" c={C.white} s={14} w={3} /></View> : <View style={st.ring} />}
            </Pressable>
          ))}
        </View>
        <View style={{ gap: 10 }}>
          <T v="label" c={C.ink2}>What are you uploading?</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {KINDS.map(([k, n, l, d]) => (
              <Pressable key={k} onPress={() => setKind(k)} style={[st.kind, kind === k && st.rowOn]} accessibilityRole="radio" accessibilityState={{ selected: kind === k }}>
                <Icon n={n} c={kind === k ? C.primary : C.ink2} />
                <T v="label">{l}</T>
                <T v="caption" c={C.ink2} style={{ textAlign: 'center', fontSize: 11, lineHeight: 14 }}>{d}</T>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={st.tip}>
          <Icon n="eye" c={C.primary} s={20} />
          <T v="caption" c={C.ink2} style={{ flex: 1, fontSize: 13 }}>
            {kind === 'photos' ? 'Shoot pages flat, in good light, one page per photo. Blurry pages will be flagged so you can retake them.' : 'PDFs, Word and text files all work. Scanned pages are read too — we’ll flag any we can’t read.'}
          </T>
        </View>
        <T v="caption" c={C.ink3} style={{ textAlign: 'center' }}>Up to 15 MB and 60 pages, or 12 photos. Your notes are read by AI to make your questions; only you can see them.</T>
      </ScrollView>
      <View style={[st.footer, { paddingBottom: insets.bottom + 16 }]}>
        <PremiumNote style={{ marginBottom: 14 }} />
        <View style={st.rule} />
        <Btn label={`Upload ${KINDS.find(([k]) => k === kind)![2]}`} onPress={choose} disabled={!course} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  ib: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line },
  rowOn: { borderColor: C.primary, backgroundColor: C.soft },
  tick: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.line },
  kind: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 14, paddingHorizontal: 8, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line },
  tip: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: 16, backgroundColor: C.soft },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(248,247,252,0.96)' },
  rule: { height: 1, backgroundColor: C.line, marginHorizontal: -16, marginBottom: 16 },
  orbit: { position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 4, borderColor: C.soft, borderTopColor: C.primary, borderRightColor: C.gold },
  core: { width: 76, height: 76, borderRadius: 38, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', shadowColor: C.primary, shadowOpacity: 0.5, shadowRadius: 20, shadowOffset: { width: 0, height: 10 } },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
});
