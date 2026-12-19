import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Citation, friendly, study } from '../api';
import { useNav } from '../nav';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Icon, T } from '../ui';

type Msg = { role: 'user' | 'assistant'; text: string; cites?: Citation[]; failed?: boolean };

/** Ask questions about your own notes. Answers come only from them, with the pages they came from. */
export default function Tutor({ id }: { id?: string }) {
  const { s } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const d = id ? s.decks.find((x) => x.id === id) : undefined;
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const thread = useRef<string | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const send = async (q?: string) => {
    const m = (q ?? text).trim();
    if (!m || busy) return;
    setText('');
    setMsgs((x) => [...x, { role: 'user', text: m }]);
    setBusy(true);
    try {
      const r = await study.tutor(m, d?.id, thread.current);
      thread.current = r.threadId;
      setMsgs((x) => [...x, { role: 'assistant', text: r.reply, cites: r.citations }]);
    } catch (e) {
      setMsgs((x) => [...x, { role: 'assistant', text: friendly(e), failed: true }]);
    } finally {
      setBusy(false);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    }
  };

  const ideas = d?.topics?.slice(0, 3).map((t) => `Explain ${t.name.toLowerCase()} simply`) ?? ['What are the main ideas in my notes?'];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={st.bar}>
        <Pressable onPress={nav.pop} style={st.ib} accessibilityLabel="Back"><Icon n="back" /></Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T v="heading">Ask your notes</T>
          {d && <T v="caption" c={C.ink2} numberOfLines={1}>{d.code} · {d.fileName}</T>}
        </View>
        <View style={st.ib} />
      </View>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        {msgs.length === 0 && (
          <View style={{ gap: 10, marginTop: 8 }}>
            <View style={st.intro}>
              <Icon n="sparkle" c={C.primary} s={20} />
              <T v="body" c={C.ink2} style={{ flex: 1 }}>I answer from your uploaded notes only, and show the pages I used. If your notes don’t cover something, I’ll say so.</T>
            </View>
            {ideas.map((q) => (
              <Pressable key={q} onPress={() => send(q)} style={st.idea} accessibilityRole="button"><T v="bodyStrong" c={C.primary}>{q}</T></Pressable>
            ))}
          </View>
        )}
        {msgs.map((m, k) => (
          <View key={k} style={[st.msg, m.role === 'user' ? st.me : st.ai, m.failed && { borderColor: C.danger }]}>
            <T v="body" c={m.role === 'user' ? C.white : C.ink} style={{ lineHeight: 23 }}>{m.text}</T>
            {!!m.cites?.length && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {m.cites.map((c) => (
                  <Pressable key={`${c.deckId}-${c.page}`} onPress={() => nav.push({ name: 'notes', id: c.deckId, page: c.page - 1 })} style={st.cite} accessibilityRole="button" accessibilityLabel={`Open page ${c.page}`}>
                    <Icon n="eye" c={C.primary} s={14} /><T v="caption" c={C.primary} style={{ fontFamily: F.b }}>p. {c.page}{c.topic ? ` · ${c.topic}` : ''}</T>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        ))}
        {busy && <View style={[st.msg, st.ai]}><T v="body" c={C.ink3}>Looking through your notes…</T></View>}
      </ScrollView>
      <View style={[st.composer, { paddingBottom: insets.bottom + 10 }]}>
        <TextInput value={text} onChangeText={setText} placeholder="Ask about your notes" placeholderTextColor={C.ink3} multiline maxLength={1000}
          style={st.input} accessibilityLabel="Your question" onSubmitEditing={() => send()} blurOnSubmit />
        <Pressable onPress={() => send()} disabled={!text.trim() || busy} style={[st.send, (!text.trim() || busy) && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel="Send">
          <Icon n="up" c={C.white} s={20} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  ib: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  intro: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: 16, backgroundColor: C.soft },
  idea: { padding: 14, borderRadius: 16, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.surface },
  msg: { maxWidth: '88%', padding: 14, borderRadius: 18 },
  me: { alignSelf: 'flex-end', backgroundColor: C.primary, borderBottomRightRadius: 6 },
  ai: { alignSelf: 'flex-start', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderBottomLeftRadius: 6 },
  cite: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.soft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 10, borderTopWidth: 1, borderColor: C.line, backgroundColor: C.bg },
  input: { flex: 1, minHeight: 48, maxHeight: 120, borderRadius: 16, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.surface, paddingHorizontal: 14, paddingTop: 13, paddingBottom: 13, fontFamily: F.m, fontSize: 16, color: C.ink },
  send: { width: 48, height: 48, borderRadius: 16, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
});
