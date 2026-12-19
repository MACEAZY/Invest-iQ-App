import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNav } from '../nav';
import { haptic, play } from '../sound';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Btn, Emoji, Gap, Icon, T } from '../ui';
import { TEMPLATES } from './content';
import LivePractice from './LivePractice';
import { claimPractice } from './logic';
import { Explain, Options } from './Practice';

/** Revision check-in: one fresh question on a topic the student struggled with a few days ago. */
export default function Review({ id }: { id: string }) {
  const { s } = useStore();
  const r = s.reviews.find((x) => x.id === id);
  const d = r && s.decks.find((x) => x.id === r.deckId);
  if (!r || !d) return null;
  // Real uploads: a short server-checked set on the weak topic.
  return d.remote ? <LivePractice d={d} topic={r.topic} reviewId={r.id} /> : <SampleReview id={id} />;
}

function SampleReview({ id }: { id: string }) {
  const { s, set } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const r = s.reviews.find((x) => x.id === id);
  const d = r && s.decks.find((x) => x.id === r.deckId);
  const [pick, setPick] = useState<number | null>(null);
  if (!r || !d) return null;
  const q = TEMPLATES[d.tpl!].review[r.topic];
  const ok = pick === q.a;
  const early = r.dueAt > Date.now();

  const choose = (k: number) => {
    const good = k === q.a;
    setPick(k);
    good ? haptic.win() : haptic.lose();
    play(good ? 'win' : 'lose');
    set((p) => ({
      ...p,
      reviews: p.reviews.map((x) => (x.id !== id ? x : good ? { ...x, status: 'passed' } : { ...x, status: 'again', dueAt: Date.now() + 2 * 864e5 })),
    }));
    claimPractice(set, good ? 1 : 0, 1).catch(() => {});
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View style={st.bar}>
        <Pressable onPress={nav.pop} style={st.ib} accessibilityLabel="Close"><Icon n="x" /></Pressable>
        <T v="heading" style={{ flex: 1, textAlign: 'center' }}>Revision check-in</T>
        <View style={st.ib} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 160, gap: 16 }}>
        <View style={st.head}>
          <View style={st.cal}><Icon n="calendar" c={C.night} /></View>
          <View style={{ flex: 1 }}>
            <T v="bodyStrong">{r.topic}</T>
            <T v="caption" c={C.ink2} style={{ fontSize: 13 }}>
              {r.code} · you found this tricky on {new Date(r.dueAt - 3 * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}{early ? ' · checking early' : ''}
            </T>
          </View>
        </View>
        <T v="body" c={C.ink2}>One fresh question to see if it’s stuck.</T>
        <T style={{ fontFamily: F.b, fontSize: 22, lineHeight: 29, color: C.ink }}>{q.q}</T>
        <Options q={q} pick={pick} onPick={choose} />
        {pick !== null && <Explain q={q} ok={ok} kind={d.kind} onNotes={() => nav.push({ name: 'notes', id: d.id, page: q.page - 1 })} />}
        {pick !== null && (
          <View style={[st.result, { backgroundColor: ok ? C.successSoft : C.goldSoft }]}>
            <Emoji e={ok ? '🫡' : '🤭'} size={36} />
            <View style={{ flex: 1 }}>
              <T v="bodyStrong">{ok ? 'It’s stuck — topic strengthened' : 'Not yet — we’ll ask again in 2 days'}</T>
              <T v="caption" c={C.ink2} style={{ fontSize: 13 }}>{ok ? 'Counts toward your streak and your next free spin.' : 'Skim the page in your notes, then try again on the next check-in.'}</T>
            </View>
          </View>
        )}
      </ScrollView>
      {pick !== null && (
        <View style={[st.footer, { paddingBottom: insets.bottom + 16 }]}>
          <Btn label="Done" onPress={nav.pop} />
          <Gap h={10} />
          <Btn kind="outline" label="Practise this course" onPress={() => nav.replace({ name: 'practice', id: d.id })} />
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  ib: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: C.goldSoft, borderWidth: 1, borderColor: '#F5DDA8' },
  cal: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 20, paddingTop: 12, backgroundColor: 'rgba(248,247,252,0.96)', borderTopWidth: 1, borderColor: C.line },
});
