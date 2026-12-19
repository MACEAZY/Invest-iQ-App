import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Rec, study } from '../api';
import { useNav } from '../nav';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Icon, IconName, T } from '../ui';

const today = () => new Date().toISOString().slice(0, 10);
const ICON: Record<Rec['action'], IconName> = { practice: 'sparkle', flashcards: 'book', guide: 'edit' };
const VERB: Record<Rec['action'], string> = { practice: 'Practise', flashcards: 'Flashcards', guide: 'Read the guide' };

/** "What to study next": personalised from the student's own results. Fetched at most once a day. */
export default function StudyNext() {
  const { s, set } = useStore();
  const nav = useNav();
  const [loading, setLoading] = useState(false);
  const ready = s.decks.some((d) => d.remote && d.status === 'ready');
  const recs = s.recs?.day === today() ? s.recs : null;

  useEffect(() => {
    if (!s.authed || !ready || recs || loading) return;
    setLoading(true);
    study.recommend()
      .then((r) => set((p) => ({ ...p, recs: { day: today(), summary: r.summary, items: r.items } })))
      .catch(() => { /* optional card: stay hidden on errors */ })
      .finally(() => setLoading(false));
  }, [s.authed, ready, recs, loading, set]);

  if (!ready || (!recs && !loading) || (recs && !recs.items.length)) return null;
  const go = (r: Rec) => {
    if (r.action === 'flashcards') nav.push({ name: 'cards', id: r.deckId });
    else if (r.action === 'guide') nav.push({ name: 'guide', id: r.deckId });
    else nav.push({ name: 'practice', id: r.deckId, topic: r.topic });
  };

  return (
    <View style={{ gap: 12 }}>
      <T style={st.title}>What to study next</T>
      {!recs ? (
        <View style={[st.card, { alignItems: 'center' }]}><ActivityIndicator color={C.primary} accessibilityLabel="Loading suggestions" /></View>
      ) : (
        <>
          {!!recs.summary && <T v="caption" c={C.ink2} style={{ fontSize: 13 }}>{recs.summary}</T>}
          {recs.items.map((r) => (
            <Pressable key={`${r.deckId}-${r.topic}-${r.action}`} onPress={() => go(r)} style={({ pressed }) => [st.card, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel={`${VERB[r.action]}: ${r.topic}`}>
              <View style={st.ic}><Icon n={ICON[r.action]} c={C.primary} s={20} /></View>
              <View style={{ flex: 1 }}>
                <T v="bodyStrong" numberOfLines={1}>{r.topic}</T>
                <T v="caption" c={C.ink2} numberOfLines={2}>{r.code} · {VERB[r.action]} · {r.minutes} min · {r.reason}</T>
              </View>
              <Icon n="chevBig" c={C.ink3} s={16} />
            </Pressable>
          ))}
        </>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  title: { fontFamily: F.b, fontSize: 18, lineHeight: 28, color: C.ink },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  ic: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
});
