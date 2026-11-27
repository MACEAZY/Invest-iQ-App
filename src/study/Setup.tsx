import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { haptic } from '../sound';
import { C, F } from '../theme';
import { Btn, Icon, Input, T } from '../ui';
import { Course, courseCatalog } from './content';

const norm = (code: string) => code.trim().toUpperCase().replace(/^([A-Z]{3})\s*(\d)/, '$1 $2');

// Course list with remove buttons, plus "add a course" with suggestions while typing.
export function CourseEditor({ courses, setCourses, dept }: { courses: Course[]; setCourses: (c: Course[]) => void; dept?: string }) {
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const catalog = useMemo(() => courseCatalog(dept), [dept]);

  // Match what's being typed against course codes and titles we know.
  const matches = useMemo(() => {
    const q = (code + ' ' + title).trim().toLowerCase();
    if (q.length < 2) return [];
    const words = q.split(/\s+/);
    const taken = new Set(courses.map((c) => c.code));
    return catalog
      .filter((c) => !taken.has(c.code))
      .filter((c) => {
        const hay = `${c.code} ${c.code.replace(' ', '')} ${c.title}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      })
      .slice(0, 4);
  }, [code, title, catalog, courses]);

  const reset = () => { setCode(''); setTitle(''); };
  const pick = (c: Course) => { haptic.tap(); setCourses([...courses, { ...c, custom: true }]); reset(); };
  const add = () => {
    const c = norm(code);
    if (!c || !title.trim() || courses.some((x) => x.code === c)) return;
    haptic.tap();
    setCourses([...courses, { code: c, title: title.trim(), custom: true }]);
    reset();
  };

  return (
    <View style={{ gap: 10 }}>
      {courses.map((c) => (
        <View key={c.code} style={s.row}>
          <View style={s.codeBox}>
            <T v="caption" c={C.primary} style={{ fontFamily: F.b }}>{c.code.split(' ')[0]}</T>
            <T v="caption" c={C.primary} style={{ fontFamily: F.b, lineHeight: 14 }}>{c.code.split(' ')[1] ?? ''}</T>
          </View>
          <View style={{ flex: 1 }}>
            <T v="bodyStrong">{c.title}</T>
            <T v="caption" c={C.ink2}>{c.code}{c.custom ? ' · added by you' : ''}</T>
          </View>
          <Pressable onPress={() => setCourses(courses.filter((x) => x.code !== c.code))} hitSlop={10} accessibilityLabel={`Remove ${c.code}`}>
            <Icon n="x" c={C.ink3} s={20} />
          </Pressable>
        </View>
      ))}
      <View style={s.add}>
        <T v="label" c={C.primary}>Programme not listed? Add a course</T>
        {matches.length > 0 && (
          <View style={s.sugg} accessibilityLabel="Suggested courses">
            <T v="caption" c={C.ink2} style={{ paddingHorizontal: 12, paddingTop: 8 }}>Suggestions</T>
            {matches.map((c, i) => (
              <Pressable key={c.code} onPress={() => pick(c)} style={[s.suggRow, i > 0 && { borderTopWidth: 1, borderColor: C.line }]} accessibilityRole="button" accessibilityLabel={`Add ${c.code} ${c.title}`}>
                <T v="label" c={C.primary} style={{ width: 64 }}>{c.code}</T>
                <T v="body" style={{ flex: 1, fontSize: 14 }} numberOfLines={1}>{c.title}</T>
                <Icon n="plus" c={C.primary} s={18} />
              </Pressable>
            ))}
          </View>
        )}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Input small value={code} onChangeText={setCode} placeholder="Code, e.g. LAW 101" autoCapitalize="characters" autoCorrect={false} accessibilityLabel="Course code" style={{ width: 156 }} />
          <Input small value={title} onChangeText={setTitle} placeholder="Course title" accessibilityLabel="Course title" onSubmitEditing={add} style={{ flex: 1 }} />
        </View>
        <Btn kind="secondary" small icon="plus" label="Add course" onPress={add} disabled={!code.trim() || !title.trim()} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  codeBox: { width: 46, height: 46, borderRadius: 14, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  add: { gap: 8, padding: 16, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#CFC7F5', backgroundColor: C.bg },
  sugg: { borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, overflow: 'hidden' },
  suggRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
});
