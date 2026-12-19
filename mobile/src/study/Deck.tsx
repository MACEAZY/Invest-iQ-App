import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { friendly, study } from '../api';
import { useNav } from '../nav';
import { haptic } from '../sound';
import { Deck as DeckT, useStore } from '../store';
import { C, F } from '../theme';
import { Btn, Icon, IconName, T, useToast } from '../ui';
import { Kind, pickClearerPhoto, pickNotes } from './ai';
import { Qn, TEMPLATES } from './content';
import { deckProblem, processing, stepIndex, useDeckDetail, view } from './deckData';

/** Sample decks only: questions tied to an unreadable page wait for a clearer copy. */
export const readyQuestions = (d: DeckT): Qn[] =>
  d.tpl && TEMPLATES[d.tpl] ? TEMPLATES[d.tpl].questions.filter((q) => !d.unreadable.includes(q.page - 1)) : [];

export function useClearerCopy() {
  const { set } = useStore();
  const toast = useToast();
  return async (d: DeckT, pageIdx: number) => {
    if (d.remote) { toast('Retake that page and upload the notes again'); return; }
    const uri = d.kind === 'photos' ? await pickClearerPhoto() : (await pickNotes(d.kind as Kind)) && 'ok';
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

const STEP_LABELS = ['Waiting to start', 'Reading your pages', 'Finding the topics', 'Writing practice questions'];

/** Live progress while the server reads a new upload. */
function Progress({ d }: { d: DeckT }) {
  const at = stepIndex(d);
  const wait = deckProblem(d.error);
  return (
    <View style={{ gap: 10 }} accessibilityLiveRegion="polite">
      {STEP_LABELS.map((t, k) => {
        const done = k < at, active = k === at;
        const label = k === 1 && d.pageCount ? `Reading ${d.pageCount} ${d.kind === 'slides' ? 'slides' : 'pages'}` : k === 3 && active && d.questions ? `Writing practice questions — ${d.questions} so far` : t;
        return (
          <View key={t} style={[st.step, active && { borderColor: C.primary }]}>
            <View style={[st.dot, done && { backgroundColor: C.success, borderColor: C.success }, active && { borderColor: C.primary }]}>
              {done ? <Icon n="check" c={C.white} s={13} w={3} /> : active ? <ActivityIndicator size="small" color={C.primary} /> : null}
            </View>
            <T v="bodyStrong" c={done || active ? C.ink : C.ink3}>{label}</T>
          </View>
        );
      })}
      {wait && <View style={st.note}><Icon n="clock" c={C.primary} s={18} /><T v="caption" c={C.ink2} style={{ flex: 1, fontSize: 13 }}>{wait}</T></View>}
      <T v="caption" c={C.ink3} style={{ textAlign: 'center' }}>This usually takes a minute or two. You can leave this screen — we’ll keep going.</T>
    </View>
  );
}

export default function Deck({ id }: { id: string }) {
  const { s, set } = useStore();
  const nav = useNav();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const clearer = useClearerCopy();
  const d = s.decks.find((x) => x.id === id);
  useDeckDetail(d);
  const [busy, setBusy] = useState(false);
  if (!d) return null;
  const v = view(d);
  const working = processing(d);
  const failed = d.remote && d.status === 'failed';
  const pages = d.remote ? d.pageCount ?? v.pages.length : v.pages.length;
  const weak = s.reviews.filter((r) => r.deckId === d.id && r.status !== 'passed');
  const unit = d.kind === 'slides' ? 'Slides' : 'Pages';

  const remove = async () => {
    setBusy(true);
    try {
      if (d.remote) await study.remove(d.id);
      set((p) => ({ ...p, decks: p.decks.filter((x) => x.id !== d.id), reviews: p.reviews.filter((r) => r.deckId !== d.id) }));
      nav.pop();
    } catch (e) {
      toast(friendly(e));
      setBusy(false);
    }
  };
  const more = async () => {
    try {
      const r = await study.more(d.id);
      toast(r.already ? 'Already writing more questions' : 'Writing more questions — they’ll appear in a minute');
    } catch (e) { toast(friendly(e)); }
  };

  const tools: [IconName, string, () => void, boolean][] = d.remote ? [
    ['book', d.cards ? `Flashcards · ${d.cards}` : 'Flashcards', () => nav.push({ name: 'cards', id: d.id }), !!d.cards],
    ['edit', 'Study guide', () => nav.push({ name: 'guide', id: d.id }), true],
    ['help', 'Ask about these notes', () => nav.push({ name: 'tutor', id: d.id }), true],
  ] : [];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View style={st.bar}>
        <Pressable onPress={nav.pop} style={st.ib} accessibilityLabel="Back"><Icon n="back" /></Pressable>
        <T v="heading" style={{ flex: 1, textAlign: 'center' }}>{d.code}</T>
        {v.pages.length > 0 ? <Pressable onPress={() => nav.push({ name: 'notes', id: d.id, page: 0 })} style={st.ib} accessibilityLabel="Open my notes"><Icon n="eye" /></Pressable> : <View style={st.ib} />}
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 150, gap: 14 }}>
        <View style={{ gap: 6 }}>
          {!working && !failed && (
            <View style={st.ok}><Icon n="sparkle" c={C.success} s={14} /><T v="caption" c={C.success} style={{ fontFamily: F.b }}>AI read {Math.max(0, pages - d.unreadable.length)} of {pages} {unit.toLowerCase()}</T></View>
          )}
          <T v="title" style={{ fontSize: 24, lineHeight: 30 }}>{d.fileName}</T>
          <T v="body" c={C.ink2}>{d.title}</T>
        </View>

        {working && <Progress d={d} />}

        {failed && (
          <View style={st.warn}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Icon n="alert" c={C.danger} s={22} />
              <View style={{ flex: 1 }}>
                <T v="bodyStrong">We couldn’t finish reading these notes</T>
                <T v="caption" c={C.ink2} style={{ fontSize: 13 }}>{deckProblem(d.error)}</T>
              </View>
            </View>
            <Btn small kind="dark" label="Delete and upload again" loading={busy} onPress={remove} style={{ marginTop: 12 }} />
          </View>
        )}

        {!working && !failed && d.unreadable.map((pi) => (
          <View key={pi} style={st.warn}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Icon n="alert" c={C.danger} s={22} />
              <View style={{ flex: 1 }}>
                <T v="bodyStrong">{d.kind === 'slides' ? 'Slide' : 'Page'} {pi + 1} was too hard to read</T>
                <T v="caption" c={C.ink2} style={{ fontSize: 13 }}>{d.remote ? 'Questions skip this page. For a clearer copy, retake it flat in good light and upload the notes again.' : 'Upload a clearer copy and we’ll add the questions from it.'}</T>
              </View>
            </View>
            {!d.remote && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Btn small kind="outline" icon="eye" label="See page" onPress={() => nav.push({ name: 'notes', id: d.id, page: pi })} style={{ flex: 1 }} />
                <Btn small kind="dark" icon="camera" label="Upload clearer copy" onPress={() => clearer(d, pi)} style={{ flex: 1.4 }} />
              </View>
            )}
          </View>
        ))}

        {!working && !failed && (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[[String(v.topics.length), 'Topics'], [String(v.questionCount), 'Questions'], [d.best != null ? `${d.best}%` : '—', 'Best score']].map(([val, l]) => (
                <View key={l} style={st.stat}><T v="title">{val}</T><T v="caption" c={C.ink2}>{l}</T></View>
              ))}
            </View>

            {tools.length > 0 && (
              <View style={{ gap: 8 }}>
                {tools.map(([n, label, go, on]) => (
                  <Pressable key={label} onPress={go} disabled={!on} style={({ pressed }) => [st.tool, !on && { opacity: 0.5 }, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityState={{ disabled: !on }}>
                    <View style={st.toolIc}><Icon n={n} c={C.primary} s={20} /></View>
                    <T v="bodyStrong" style={{ flex: 1 }}>{label}</T>
                    <Icon n="chevBig" c={C.ink3} s={16} />
                  </Pressable>
                ))}
              </View>
            )}

            <T v="heading" style={{ marginTop: 6 }}>Topics found</T>
            {v.topics.map((t) => {
              const ps = v.pages.map((p, i) => (p.topic === t ? i : -1)).filter((i) => i >= 0);
              const blocked = ps.some((i) => d.unreadable.includes(i));
              const n = d.remote ? null : readyQuestions(d).filter((q) => q.topic === t).length;
              const isWeak = weak.some((w) => w.topic === t);
              return (
                <View key={t} style={st.topic}>
                  <View style={{ flex: 1 }}>
                    <T v="bodyStrong">{t}</T>
                    <T v="caption" c={C.ink2}>{unit} {ps.map((i) => i + 1).join(', ')}{n != null ? ` · ${n} question${n === 1 ? '' : 's'}` : ''}{blocked ? ' · 1 page unreadable' : ''}</T>
                  </View>
                  {isWeak && <View style={[st.chip, { backgroundColor: C.goldSoft }]}><T v="caption" c="#B97A0C" style={{ fontFamily: F.b }}>Revise</T></View>}
                </View>
              );
            })}
            {d.remote ? (
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 24, marginTop: 6 }}>
                <Pressable onPress={more} hitSlop={8} accessibilityRole="button"><T v="label" c={C.primary}>More questions</T></Pressable>
                <Pressable onPress={remove} hitSlop={8} accessibilityRole="button" disabled={busy}><T v="label" c={C.danger}>Delete these notes</T></Pressable>
              </View>
            ) : (
              <T v="caption" c={C.ink3} style={{ textAlign: 'center', marginTop: 4 }}>Sample notes from before the AI was connected. Upload your own for real questions.</T>
            )}
          </>
        )}
      </ScrollView>
      {!working && !failed && v.questionCount > 0 && (
        <View style={[st.footer, { paddingBottom: insets.bottom + 16 }]}>
          <Btn label={`${d.attempts ? 'Practise again' : 'Start practice'} · ${d.remote ? Math.min(10, v.questionCount) : v.questionCount} questions`} icon="sparkle" onPress={() => nav.push({ name: 'practice', id: d.id })} />
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  ib: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  ok: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: C.successSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  warn: { padding: 14, borderRadius: 18, backgroundColor: C.dangerSoft, borderWidth: 1, borderColor: '#F6C7C9' },
  note: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 14, borderRadius: 16, backgroundColor: C.soft },
  stat: { flex: 1, padding: 12, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  toolIc: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  topic: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  chip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 20, paddingTop: 12, backgroundColor: 'rgba(248,247,252,0.96)', borderTopWidth: 1, borderColor: C.line },
});
