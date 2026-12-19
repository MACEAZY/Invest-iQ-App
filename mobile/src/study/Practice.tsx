import React, { useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { useNav } from '../nav';
import { haptic, play } from '../sound';
import { Review, useStore } from '../store';
import { C, F } from '../theme';
import { Btn, Emoji, Gap, Icon, T } from '../ui';
import { Qn, STUDY, TEMPLATES } from './content';
import { readyQuestions } from './Deck';
import LivePractice from './LivePractice';
import { claimPractice, Rewards } from './logic';

export function Options({ q, pick, onPick }: { q: Qn; pick: number | null; onPick: (i: number) => void }) {
  const done = pick !== null;
  return (
    <View style={{ gap: 10 }}>
      {q.o.map((o, i) => {
        const good = done && i === q.a, bad = done && i === pick && i !== q.a;
        return (
          <Pressable key={i} disabled={done} onPress={() => onPick(i)} accessibilityRole="button"
            style={({ pressed }) => [st.opt, { borderColor: good ? C.success : bad ? C.danger : pressed ? '#CBBFF5' : C.line, backgroundColor: good ? C.successSoft : bad ? C.dangerSoft : C.surface, opacity: done && !good && !bad ? 0.6 : 1 }]}>
            <View style={[st.letter, { backgroundColor: good ? C.success : bad ? C.danger : C.soft }]}>
              {good ? <Icon n="check" c={C.white} s={16} w={3} /> : bad ? <Icon n="x" c={C.white} s={16} w={3} /> : <T v="label" c={C.primary}>{'ABCD'[i]}</T>}
            </View>
            <T v="bodyStrong" style={{ fontSize: 16, flex: 1 }}>{o}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Explain({ q, ok, onNotes, kind }: { q: Qn; ok: boolean; onNotes: () => void; kind: string }) {
  return (
    <View style={[st.explain, { borderColor: ok ? '#BDE9D6' : '#F6C7C9' }]}>
      <T v="bodyStrong" c={ok ? C.success : C.danger}>{ok ? 'Correct!' : `Not quite — it’s ${q.o[q.a]}.`}</T>
      <T v="body" c={C.ink} style={{ marginTop: 4 }}>{q.why}</T>
      <Pressable onPress={onNotes} style={st.notesBtn} accessibilityRole="button">
        <Icon n="eye" c={C.primary} s={18} />
        <T v="label" c={C.primary}>View in my notes · {kind === 'slides' ? 'slide' : 'p.'} {q.page}</T>
        <Icon n="right" c={C.primary} s={16} />
      </Pressable>
    </View>
  );
}

export default function Practice({ id, topic, reviewId }: { id: string; topic?: string; reviewId?: string }) {
  const { s } = useStore();
  const d = s.decks.find((x) => x.id === id);
  if (!d) return null;
  return d.remote ? <LivePractice d={d} topic={topic} reviewId={reviewId} /> : <SamplePractice id={id} />;
}

/** Practice on the sample notes kept from before the AI was connected. */
function SamplePractice({ id }: { id: string }) {
  const { s, set } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const d = s.decks.find((x) => x.id === id)!;
  const tpl = TEMPLATES[d.tpl!];
  const qs = useMemo(() => [...readyQuestions(d)].sort(() => Math.random() - 0.5), [d.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [rewards, setRewards] = useState<Rewards | null>(null);
  const bar = useRef(new Animated.Value(0)).current;
  const q = qs[i];

  const choose = (k: number) => {
    const ok = k === q.a;
    setPick(k);
    setAnswers((a) => [...a, ok]);
    ok ? haptic.win() : haptic.lose();
    play(ok ? 'beep' : 'lose');
  };

  const next = () => {
    if (i + 1 < qs.length) {
      setI(i + 1);
      setPick(null);
      Animated.timing(bar, { toValue: (i + 1) / qs.length, duration: 300, useNativeDriver: false }).start();
      return;
    }
    finish();
  };

  const finish = () => {
    const correct = answers.filter(Boolean).length;
    const pct = Math.round((correct / qs.length) * 100);
    // weak topics = any topic with a wrong answer
    const weakTopics = [...new Set(qs.filter((_, k) => !answers[k]).map((x) => x.topic))];
    claimPractice(set, correct, qs.length).then(setRewards).catch(() => setRewards({ spinsFromCorrect: 0, streakBonus: 0, streak: s.streak.count, extended: false, bankAfter: s.correctBank, capped: false }));
    set((n) => {
      const due = Date.now() + STUDY.reviewDays * 864e5;
      const keep = n.reviews.filter((rv) => !(rv.deckId === d.id && weakTopics.includes(rv.topic) && rv.status !== 'passed'));
      const fresh: Review[] = weakTopics.map((t) => ({ id: Math.random().toString(36).slice(2, 10), deckId: d.id, code: d.code, topic: t, dueAt: due, status: 'scheduled' }));
      return {
        ...n,
        reviews: [...keep, ...fresh],
        decks: n.decks.map((x) => (x.id === d.id ? { ...x, attempts: x.attempts + 1, best: Math.max(x.best ?? 0, pct) } : x)),
      };
    });
    if (pct >= 75) play('win');
    setI(qs.length);
  };

  // ---------- Results ----------
  if (i >= qs.length) {
    const correct = answers.filter(Boolean).length;
    const pct = Math.round((correct / qs.length) * 100);
    const byTopic = tpl.topics.map((t) => {
      const idx = qs.map((x, k) => (x.topic === t ? k : -1)).filter((k) => k >= 0);
      return { t, n: idx.length, ok: idx.filter((k) => answers[k]).length };
    }).filter((x) => x.n > 0);
    const weak = byTopic.filter((x) => x.ok < x.n);
    const R = 54, CIRC = 2 * Math.PI * R;
    const dueDay = new Date(Date.now() + STUDY.reviewDays * 864e5).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
    const earned = rewards ? rewards.spinsFromCorrect + rewards.streakBonus : 0;
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 170, gap: 14 }}>
          <View style={{ alignItems: 'center', gap: 6, marginTop: 8 }}>
            <View style={{ width: 132, height: 132, alignItems: 'center', justifyContent: 'center' }}>
              <Svg width={132} height={132} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
                <Circle cx={66} cy={66} r={R} stroke={C.soft} strokeWidth={10} fill="none" />
                <Circle cx={66} cy={66} r={R} stroke={pct >= 75 ? C.success : pct >= 50 ? C.gold : C.danger} strokeWidth={10} fill="none" strokeLinecap="round" strokeDasharray={`${CIRC} ${CIRC}`} strokeDashoffset={CIRC * (1 - pct / 100)} />
              </Svg>
              <T v="display" style={{ fontSize: 34 }}>{correct}/{qs.length}</T>
            </View>
            <T v="title" style={{ fontSize: 24 }}>{pct >= 75 ? 'Strong work!' : pct >= 50 ? 'Getting there' : 'Good start'}</T>
            <T v="body" c={C.ink2}>{d.code} · {pct}% correct</T>
          </View>

          <View style={st.card}>
            <T v="label" c={C.ink2} style={{ marginBottom: 8 }}>By topic</T>
            {byTopic.map((x) => (
              <View key={x.t} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T v="bodyStrong" style={{ flex: 1 }}>{x.t}</T>
                  <T v="label" c={x.ok === x.n ? C.success : C.danger}>{x.ok}/{x.n}</T>
                </View>
                <View style={st.track}><View style={[st.fill, { width: `${(x.ok / x.n) * 100}%`, backgroundColor: x.ok === x.n ? C.success : x.ok > 0 ? C.gold : C.danger }]} /></View>
              </View>
            ))}
          </View>

          {weak.length > 0 ? (
            <View style={[st.card, { backgroundColor: C.goldSoft, borderColor: '#F5DDA8' }]}>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <Icon n="calendar" c="#B97A0C" />
                <T v="bodyStrong" style={{ flex: 1 }}>Revise before your exam</T>
              </View>
              <T v="body" c={C.ink2} style={{ marginTop: 6 }}>You struggled with {weak.map((w) => w.t).join(', ')}. We’ll check you with a fresh question on {dueDay}.</T>
              <Btn small kind="outline" icon="eye" label={`Open notes on ${weak[0].t}`} style={{ marginTop: 10 }}
                onPress={() => nav.push({ name: 'notes', id: d.id, page: tpl.pages.findIndex((p) => p.topic === weak[0].t) })} />
            </View>
          ) : (
            <View style={[st.card, { backgroundColor: C.successSoft, borderColor: '#BDE9D6', flexDirection: 'row', gap: 10, alignItems: 'center' }]}>
              <Emoji e="🫡" size={34} />
              <T v="bodyStrong" style={{ flex: 1 }}>Every topic nailed — nothing to revise from this upload.</T>
            </View>
          )}

          <View style={[st.card, { backgroundColor: C.night, borderColor: C.night }]}>
            <T v="label" c={C.gold}>Rewards</T>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <View style={st.rw}><T style={{ fontSize: 22 }}>🔥</T><T v="heading" c={C.white} style={{ fontFamily: F.x }}>{rewards?.streak ?? '—'} days</T><T v="caption" c={C.soft}>{rewards?.extended ? 'Streak extended' : 'Streak'}</T></View>
              <View style={st.rw}><Icon n="gift" c={C.gold} /><T v="heading" c={C.white} style={{ fontFamily: F.x }}>+{earned} spin{earned === 1 ? '' : 's'}</T><T v="caption" c={C.soft}>{rewards?.capped ? 'Daily study bonus limit hit' : rewards?.streakBonus ? 'incl. streak bonus' : `${rewards?.bankAfter ?? 0}/${STUDY.correctPerSpin} to the next`}</T></View>
            </View>
          </View>
        </ScrollView>
        <View style={[st.footer, { paddingBottom: insets.bottom + 16 }]}>
          {s.bonusSpins > 0 ? <Btn kind="gold" icon="gift" label={`Spin my reward · ${s.bonusSpins} free`} onPress={() => nav.home('play')} /> : <Btn icon="refresh" label="Practise again" onPress={() => nav.replace({ name: 'practice', id: d.id })} />}
          <Gap h={10} />
          <Btn kind="outline" label="Back to course" onPress={nav.pop} />
        </View>
      </View>
    );
  }

  // ---------- Question ----------
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View style={st.bar}>
        <Pressable onPress={nav.pop} style={st.ib} accessibilityLabel="End practice"><Icon n="x" /></Pressable>
        <View style={st.track2}><Animated.View style={[st.fill2, { width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View>
        <T v="label" c={C.ink2} style={{ width: 44, textAlign: 'right' }}>{i + 1}/{qs.length}</T>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 140, gap: 16 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={st.topicChip}><T v="caption" c={C.primary} style={{ fontFamily: F.b }}>{q.topic}</T></View>
          <T v="caption" c={C.ink3}>{d.code}</T>
        </View>
        <T style={{ fontFamily: F.b, fontSize: 22, lineHeight: 29, color: C.ink }}>{q.q}</T>
        <Options q={q} pick={pick} onPick={choose} />
        {pick !== null && <Explain q={q} ok={pick === q.a} kind={d.kind} onNotes={() => nav.push({ name: 'notes', id: d.id, page: q.page - 1 })} />}
      </ScrollView>
      {pick !== null && (
        <View style={[st.footer, { paddingBottom: insets.bottom + 16 }]}>
          <Btn label={i + 1 < qs.length ? 'Next question' : 'See results'} onPress={next} />
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 },
  ib: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  track2: { flex: 1, height: 8, borderRadius: 4, backgroundColor: C.soft, overflow: 'hidden' },
  fill2: { height: '100%', borderRadius: 4, backgroundColor: C.primary },
  topicChip: { backgroundColor: C.soft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  opt: { minHeight: 56, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  letter: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  explain: { padding: 16, borderRadius: 18, backgroundColor: C.surface, borderWidth: 1.5 },
  notesBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 12, backgroundColor: C.soft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  card: { padding: 16, borderRadius: 18, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  track: { height: 8, borderRadius: 4, backgroundColor: C.soft, overflow: 'hidden', marginTop: 6 },
  fill: { height: '100%', borderRadius: 4 },
  rw: { flex: 1, padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)', gap: 2 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 20, paddingTop: 12, backgroundColor: 'rgba(248,247,252,0.96)', borderTopWidth: 1, borderColor: C.line },
});
