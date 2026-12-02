import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNav } from '../nav';
import { haptic } from '../sound';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Btn, Icon, IconName, T, useToast } from '../ui';
import { analyse, Kind, pickNotes, Picked } from './ai';
import { TEMPLATES, templateFor } from './content';
import { PremiumNote } from './Paywall';

const KINDS: [Kind, IconName, string, string][] = [
  ['pdf', 'file', 'PDF', 'Lecture notes or handouts'],
  ['slides', 'slides', 'Slides', 'PowerPoint or PDF slides'],
  ['photos', 'camera', 'Photos', 'Pictures of your notebook'],
];

function Processing({ picked, code, onDone }: { picked: Picked; code: string; onDone: () => void }) {
  const tpl = templateFor(code).tpl;
  const steps = [
    `Reading ${tpl.pages.length} ${picked.kind === 'slides' ? 'slides' : 'pages'}`,
    `Finding topics — ${tpl.topics.length} found`,
    picked.kind === 'photos' ? 'Checking every page is readable' : 'Linking questions to your pages',
    `Writing ${tpl.questions.length} practice questions`,
  ];
  const [i, setI] = useState(0);
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 1400, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    const id = setInterval(() => setI((x) => {
      if (x >= steps.length - 1) { clearInterval(id); setTimeout(onDone, 700); return steps.length; }
      haptic.tick();
      return x + 1;
    }), 1000);
    return () => { clearInterval(id); loop.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 24 }}>
      <View style={{ width: 120, height: 120, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[st.orbit, { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]} />
        <View style={st.core}><Icon n="sparkle" c={C.white} s={34} /></View>
      </View>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <T v="title" style={{ textAlign: 'center' }}>Reading your notes…</T>
        <T v="body" c={C.ink2} style={{ textAlign: 'center' }} numberOfLines={1}>{picked.fileName}</T>
      </View>
      <View style={{ alignSelf: 'stretch', gap: 10 }}>
        {steps.map((t, k) => {
          const done = k < i, active = k === i;
          return (
            <View key={t} style={[st.step, active && { borderColor: C.primary }]}>
              <View style={[st.dot, done && { backgroundColor: C.success, borderColor: C.success }, active && { borderColor: C.primary }]}>
                {done && <Icon n="check" c={C.white} s={13} w={3} />}
              </View>
              <T v="bodyStrong" c={done || active ? C.ink : C.ink3}>{t}</T>
            </View>
          );
        })}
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
      if (p) { haptic.tap(); setPicked(p); }
    } catch {
      toast('Could not open your files');
    }
  };

  const finish = () => {
    if (!picked || !course) return;
    const deck = analyse(course.code, course.title, picked);
    set((p) => ({ ...p, decks: [deck, ...p.decks], freeUploads: p.pro ? p.freeUploads : Math.max(0, p.freeUploads - 1) }));
    haptic.win();
    nav.replace({ name: 'deck', id: deck.id });
  };

  if (picked && course) return <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}><Processing picked={picked} code={course.code} onDone={finish} /></View>;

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
            {kind === 'photos' ? 'Shoot pages flat, in good light, one page per photo. Blurry pages will be flagged so you can retake them.' : 'Text-based PDFs work best. Scanned pages are read too — we’ll flag any we can’t read.'}
          </T>
        </View>
        {course && !templateFor(course.code).matched && (
          <T v="caption" c={C.ink3} style={{ textAlign: 'center' }}>Prototype: until the AI is connected, questions come from sample {TEMPLATES.csc.label.split(' · ')[0]} notes.</T>
        )}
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
