import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNav } from '../nav';
import { useStore } from '../store';
import { C } from '../theme';
import { Btn, Icon, KeyboardScroll, T, useToast } from '../ui';
import { Course } from './content';
import { CourseEditor } from './Setup';

export default function Courses() {
  const { s, set } = useStore();
  const nav = useNav();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [courses, setCourses] = useState<Course[]>(s.acad?.courses ?? []);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 }}>
        <Pressable onPress={nav.pop} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Back"><Icon n="back" /></Pressable>
        <T v="heading" style={{ flex: 1, textAlign: 'center' }}>My courses</T>
        <View style={{ width: 44 }} />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <KeyboardScroll contentContainerStyle={{ padding: 16, paddingBottom: 24, gap: 12 }}>
        <T v="body" c={C.ink2}>{s.acad?.dept} · {s.acad?.level} Level · {s.acad?.sem} semester</T>
        <CourseEditor courses={courses} setCourses={setCourses} dept={s.acad?.dept} />
        <Btn kind="outline" icon="school" label="Change university, level or semester" onPress={() => set((p) => ({ ...p, acad: undefined }))} />
      </KeyboardScroll>
      <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 12) + 10, backgroundColor: 'rgba(248,247,252,0.96)', borderTopWidth: 1, borderColor: C.line }}>
        <Btn label="Save courses" disabled={!courses.length} onPress={() => { set((p) => ({ ...p, acad: p.acad && { ...p.acad, courses } })); toast('Courses updated'); nav.pop(); }} />
      </View>
      </KeyboardAvoidingView>
    </View>
  );
}
