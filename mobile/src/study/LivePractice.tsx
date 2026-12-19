import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { friendly, LiveAnswer, LiveQ, LiveResult, study } from '../api';
import { useNav } from '../nav';
import { haptic, play } from '../sound';
import { Deck, Review, useStore } from '../store';
import { C, F } from '../theme';
import { Btn, Emoji, Gap, Icon, T } from '../ui';
import { STUDY } from './content';

const dayStr = (d = new Date()) => d.toISOString().slice(0, 10);

/** Practice on a real upload. The server checks every answer; the right answer comes back only after you answer. */
export default function LivePractice({ d, topic, reviewId }: { d: Deck; topic?: string; reviewId?: string }) {
  const { s, set } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState<string | null>(null);
  const [qs, setQs] = useState<LiveQ[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [res, setRes] = useState<LiveAnswer | null>(null);
  const [checking, setChecking] = useState(false);
  const [log, setLog] = useState<{ topic: string; ok: boolean }[]>([]);
  const [result, setResult] = useState<LiveResult | null>(null);
  const [finishing, setFinishing] = useState(false);
  const bar = useRef(new Animated.Value(0)).current;

  const begin = () => {
    setErr(null);
    study.start(d.id, topic ?? null, reviewId ? 3 : 10)
      .then((r) => { setSession(r.session); setQs(r.questions); })
      .catch((e) => setErr(friendly(e)));
  };
  useEffect(begin, [d.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = qs[i];
  const typed = q && (q.type === 'fill' || q.type === 'short');

  const check = async (choice: number | null) => {
    if (!session || !q || checking || res) return;
    setChecking(true);
    if (choice !== null) setPick(choice);
    try {
      const a = await study.answer(session, q.id, choice, typed ? text : null);
      setRes(a);
      setLog((l) => [...l, { topic: q.topic ?? 'General', ok: a.correct }]);
      if (a.correct) haptic.win(); else haptic.lose();
      play(a.correct ? 'beep' : 'lose');
    } catch (e) {
      setPick(null);
      setErr(friendly(e));
    } finally {
      setChecking(false);
    }
  };

  const finish = async () => {
    if (!session) return;
    setFinishing(true);
    try {
      const r = await study.finish(session);
      const weak = [...new Set(log.filter((x) => !x.ok).map((x) => x.topic))];
      set((n) => {
        const due = Date.now() + STUDY.reviewDays * 864e5;
        let reviews = n.reviews;
        if (reviewId) {
          const passed = log.length > 0 && log.every((x) => x.ok);
          reviews = reviews.map((x) => (x.id !== reviewId ? x : passed ? { ...x, status: 'passed' } : { ...x, status: 'again', dueAt: Date.now() + 2 * 864e5 }));
        } else {
          reviews = reviews.filter((rv) => !(rv.deckId === d.id && weak.includes(rv.topic) && rv.status !== 'passed'));
          reviews = [...reviews, ...weak.map((t): Review => ({ id: Math.random().toString(36).slice(2, 10), deckId: d.id, code: d.code, topic: t, dueAt: due, status: 'scheduled' }))];
        }
        return {
          ...n,
          reviews,
          bonusSpins: r.bonus_spins,
          correctBank: r.bankAfter,
          streak: { count: r.streak, last: r.extended || n.streak.last === dayStr() ? dayStr() : n.streak.last, day: dayStr(), todayAnswers: r.todayAnswers },
          life: { ...n.life, answered: n.life.answered + r.answered, correct: n.life.correct + r.correct },
          studyDays: r.answered > 0 && !(n.studyDays ?? []).includes(dayStr()) ? [...(n.studyDays ?? []), dayStr()].slice(-120) : n.studyDays ?? [],
          decks: n.decks.map((x) => (x.id === d.id ? { ...x, attempts: x.attempts + 1, best: Math.max(x.best ?? 0, r.pct) } : x)),
        };
      });
      if (r.pct >= 75) play('win');
      setResult(r);
    } catch (e) {
      setErr(friendly(e));
    } finally {
      setFinishing(false);
    }
  };

  const next = () => {
    if (i + 1 < qs.length) {
      setI(i + 1); setPick(null); setText(''); setRes(null);
      Animated.timing(bar, { toValue: (i + 1) / qs.length, duration: 300, useNativeDriver: false }).start();
      return;
    }
    finish();
  };

  const notesAt = (pages: number[]) => nav.push({ name: 'notes', id: d.id, page: Math.max(0, (pages[0] ?? 1) - 1) });

  // ---------- loading / errors ----------
  if (!session || !q) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
        <View style={st.bar}><Pressable onPress={nav.pop} style={st.ib} accessibilityLabel="Close"><Icon n="x" /></Pressable></View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 16 }}>
          {err ? (
            <>
              <T v="bodyStrong" style={{ textAlign: 'center' }}>{err}</T>
              <Btn label="Try again" onPress={begin} />
            </>
          ) : <ActivityIndicator color={C.primary} size="large" accessibilityLabel="Loading questions" />}
        </View>
      </View>
    );
  }

  // ---------- results ----------
  if (result) {
    const pct = result.pct;
    const byTopic = [...new Set(log.map((x) => x.topic))].map((t) => ({ t, n: log.filter((x) => x.topic === t).length, ok: log.filter((x) => x.topic === t && x.ok).length }));
    const weak = byTopic.filter((x) => x.ok < x.n);
    const R = 54, CIRC = 2 * Math.PI * R;
    const earned = result.spinsFromCorrect + result.streakBonus;
    const dueDay = new Date(Date.now() + STUDY.reviewDays * 864e5).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
    const firstWeakPage = weak.length ? qs.find((x) => x.topic === weak[0].t)?.pages ?? [] : [];
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 170, gap: 14 }}>
          <View style={{ alignItems: 'center', gap: 6, marginTop: 8 }}>
            <View style={{ width: 132, height: 132, alignItems: 'center', justifyContent: 'center' }}>
              <Svg width={132} height={132} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
                <Circle cx={66} cy={66} r={R} stroke={C.soft} strokeWidth={10} fill="none" />
                <Circle cx={66} cy={66} r={R} stroke={pct >= 75 ? C.success : pct >= 50 ? C.gold : C.danger} strokeWidth={10} fill="none" strokeLinecap="round" strokeDasharray={`${CIRC} ${CIRC}`} strokeDashoffset={CIRC * (1 - pct / 100)} />
              </Svg>
              <T v="display" style={{ fontSize: 34 }}>{result.correct}/{result.answered}</T>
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
              <T v="body" c={C.ink2} style={{ marginTop: 6 }}>You struggled with {weak.map((w) => w.t).join(', ')}.{reviewId ? '' : ` We’ll check you with fresh questions on ${dueDay}.`}</T>
              <Btn small kind="outline" icon="eye" label={`Open notes on ${weak[0].t}`} style={{ marginTop: 10 }} onPress={() => notesAt(firstWeakPage)} />
            </View>
          ) : (
            <View style={[st.card, { backgroundColor: C.successSoft, borderColor: '#BDE9D6', flexDirection: 'row', gap: 10, alignItems: 'center' }]}>
              <Emoji e="🫡" size={34} />
              <T v="bodyStrong" style={{ flex: 1 }}>Every topic nailed in this set.</T>
            </View>
          )}

          <View style={[st.card, { backgroundColor: C.night, borderColor: C.night }]}>
            <T v="label" c={C.gold}>Rewards</T>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <View style={st.rw}><T style={{ fontSize: 22 }}>🔥</T><T v="heading" c={C.white} style={{ fontFamily: F.x }}>{result.streak} days</T><T v="caption" c={C.soft}>{result.extended ? 'Streak extended' : 'Streak'}</T></View>
              <View style={st.rw}><Icon n="gift" c={C.gold} /><T v="heading" c={C.white} style={{ fontFamily: F.x }}>+{earned} spin{earned === 1 ? '' : 's'}</T><T v="caption" c={C.soft}>{result.capped ? 'Daily study bonus limit hit' : result.streakBonus ? 'incl. streak bonus' : `${result.bankAfter}/${STUDY.correctPerSpin} to the next`}</T></View>
            </View>
            {result.counted < result.correct && (
              <T v="caption" c={C.soft} style={{ marginTop: 10 }}>Spins come from first tries at multiple-choice, true/false and fill-in questions. Retakes and written answers are for practice only.</T>
            )}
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

  // ---------- question ----------
  const answered = !!res;
  const right = res?.answerIndex;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View style={st.bar}>
        <Pressable onPress={nav.pop} style={st.ib} accessibilityLabel="End practice"><Icon n="x" /></Pressable>
        <View style={st.track2}><Animated.View style={[st.fill2, { width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View>
        <T v="label" c={C.ink2} style={{ width: 44, textAlign: 'right' }}>{i + 1}/{qs.length}</T>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 140, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {q.topic && <View style={st.topicChip}><T v="caption" c={C.primary} style={{ fontFamily: F.b }}>{q.topic}</T></View>}
          <T v="caption" c={C.ink3}>{d.code} · {q.type === 'tf' ? 'True or false' : q.type === 'fill' ? 'Fill in the gap' : q.type === 'short' ? 'Short answer' : 'Multiple choice'}</T>
        </View>
        <T style={{ fontFamily: F.b, fontSize: 22, lineHeight: 29, color: C.ink }}>{q.prompt}</T>

        {q.options ? (
          <View style={{ gap: 10 }}>
            {q.options.map((o, k) => {
              const good = answered && k === right, bad = answered && k === pick && k !== right;
              return (
                <Pressable key={k} disabled={answered || checking} onPress={() => check(k)} accessibilityRole="button" accessibilityState={{ selected: pick === k }}
                  style={({ pressed }) => [st.opt, { borderColor: good ? C.success : bad ? C.danger : pressed || (checking && pick === k) ? '#CBBFF5' : C.line, backgroundColor: good ? C.successSoft : bad ? C.dangerSoft : C.surface, opacity: answered && !good && !bad ? 0.6 : 1 }]}>
                  <View style={[st.letter, { backgroundColor: good ? C.success : bad ? C.danger : C.soft }]}>
                    {good ? <Icon n="check" c={C.white} s={16} w={3} /> : bad ? <Icon n="x" c={C.white} s={16} w={3} /> : <T v="label" c={C.primary}>{'ABCD'[k]}</T>}
                  </View>
                  <T v="bodyStrong" style={{ fontSize: 16, flex: 1 }}>{o}</T>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <TextInput value={text} onChangeText={setText} editable={!answered} placeholder={q.type === 'fill' ? 'Type the missing word' : 'Type your answer'} placeholderTextColor={C.ink3}
              multiline={q.type === 'short'} accessibilityLabel="Your answer" onSubmitEditing={() => text.trim() && check(null)}
              style={[st.input, q.type === 'short' && { minHeight: 96, textAlignVertical: 'top' }, answered && { borderColor: res!.correct ? C.success : C.danger }]} />
            {!answered && <Btn label="Check answer" loading={checking} disabled={!text.trim()} onPress={() => check(null)} />}
          </View>
        )}

        {res && (
          <View style={[st.explain, { borderColor: res.correct ? '#BDE9D6' : '#F6C7C9' }]}>
            <T v="bodyStrong" c={res.correct ? C.success : C.danger}>
              {res.correct ? 'Correct!' : res.answerText ? `Not quite — ${q.type === 'short' ? 'a good answer' : 'it’s'}: ${res.answerText}` : 'Not quite.'}
            </T>
            {!!res.explanation && <T v="body" c={C.ink} style={{ marginTop: 4 }}>{res.explanation}</T>}
            {res.pages.length > 0 && (
              <Pressable onPress={() => notesAt(res.pages)} style={st.notesBtn} accessibilityRole="button">
                <Icon n="eye" c={C.primary} s={18} />
                <T v="label" c={C.primary}>View in my notes · {d.kind === 'slides' ? 'slide' : 'p.'} {res.pages.join(', ')}</T>
                <Icon n="right" c={C.primary} s={16} />
              </Pressable>
            )}
          </View>
        )}
        {err && <T v="caption" c={C.danger} style={{ textAlign: 'center' }}>{err}</T>}
      </ScrollView>
      {answered && (
        <View style={[st.footer, { paddingBottom: insets.bottom + 16 }]}>
          <Btn label={i + 1 < qs.length ? 'Next question' : 'See results'} loading={finishing} onPress={next} />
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
  input: { minHeight: 52, borderRadius: 16, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.surface, paddingHorizontal: 14, paddingVertical: 12, fontFamily: F.m, fontSize: 16, color: C.ink },
  explain: { padding: 16, borderRadius: 18, backgroundColor: C.surface, borderWidth: 1.5 },
  notesBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 12, backgroundColor: C.soft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  card: { padding: 16, borderRadius: 18, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  track: { height: 8, borderRadius: 4, backgroundColor: C.soft, overflow: 'hidden', marginTop: 6 },
  fill: { height: '100%', borderRadius: 4 },
  rw: { flex: 1, padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)', gap: 2 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 20, paddingTop: 12, backgroundColor: 'rgba(248,247,252,0.96)', borderTopWidth: 1, borderColor: C.line },
});
