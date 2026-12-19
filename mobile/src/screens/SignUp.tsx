// Create Account flow — Figma section "Onboarding" (49:5187):
// phone → OTP → password → username → study space (university, department, level, courses) → setting up.
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { Animated, Easing, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, auth, friendly } from '../api';
import { haptic } from '../sound';
import { Acad, useStore } from '../store';
import { Course, DEPARTMENTS, LEVELS, SEMESTERS, suggestCourses, UNIVERSITIES } from '../study/content';
import { CourseEditor } from '../study/Setup';
import { C, F, TY } from '../theme';
import { Btn, Chip, Icon, Input, KeyboardScroll, T, useKeyboardOpen, useSheet, useToast } from '../ui';

type Step = 'phone' | 'otp' | 'password' | 'username' | 'uni' | 'dept' | 'level' | 'courses' | 'creating';
const ACCOUNT: Step[] = ['phone', 'otp', 'password', 'username'];
const STUDY: Step[] = ['uni', 'dept', 'level', 'courses'];
const SUB = '#727272';
const short = (u: string) => u.replace(/\s*\(.*\)$/, '');

// ---------- shared pieces
export function AppBar({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <View style={s.appBar}>
      <View style={s.barSide}>
        {onBack && (
          <Pressable onPress={onBack} hitSlop={8} style={s.back} accessibilityRole="button" accessibilityLabel="Back">
            <Icon n="back" c={C.ink} />
          </Pressable>
        )}
      </View>
      <T v="heading" style={{ flex: 1, textAlign: 'center' }}>{title}</T>
      <View style={s.barSide} />
    </View>
  );
}

export function Heading({ title, sub }: { title: string; sub: string }) {
  return (
    <View style={{ gap: 6 }}>
      <T v="display">{title}</T>
      <T v="body" c={SUB}>{sub}</T>
    </View>
  );
}

function StudyHeader({ step }: { step: number }) {
  return (
    <View style={{ gap: 5 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={s.tile}><Icon n="school" c={C.white} /></View>
        <View style={{ flex: 1 }}>
          <T v="heading" c={C.primary} style={{ fontSize: 18, lineHeight: 28 }}>Set up your study space</T>
          <T v="caption" c={C.ink} style={{ fontFamily: F.r }}>We use this to tailor your courses and leaderboard.</T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`Step ${step + 1} of 4`}>
        {STUDY.map((x, i) => <View key={x} style={[s.bar, { backgroundColor: i <= step ? C.gold : 'rgba(188,188,188,0.18)' }]} />)}
      </View>
    </View>
  );
}

// Four round boxes driven by one hidden input (OTP)
function Boxes({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  const ref = useRef<any>(null);
  return (
    <Pressable onPress={() => ref.current?.focus()} style={{ flexDirection: 'row', gap: 12 }} accessibilityLabel="Verification code">
      {[0, 1, 2, 3].map((i) => {
        const on = i === value.length;
        return (
          <View key={i} style={[s.box, on && s.boxOn]}>
            <T v="title" c={value[i] ? C.ink : C.ink3}>{value[i] ?? (on ? '' : '–')}</T>
            {on && <View style={s.caret} />}
          </View>
        );
      })}
      <TextInput ref={ref} value={value} onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad"
        textContentType="oneTimeCode" autoComplete="sms-otp" autoFocus={autoFocus} maxLength={4} style={s.hidden} caretHidden />
    </Pressable>
  );
}

// ---------- sheets
function PickSheet({ title, items, value, onPick, custom }: { title: string; items: string[]; value: string; onPick: (v: string) => void; custom?: boolean }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => items.filter((i) => i.toLowerCase().includes(q.trim().toLowerCase())), [items, q]);
  const own = custom && q.trim().length > 2 && !items.some((i) => i.toLowerCase() === q.trim().toLowerCase());
  return (
    <View style={{ gap: 10, maxHeight: 520, flexShrink: 1 }}>
      <Input left="search" value={q} onChangeText={setQ} placeholder={title} autoCorrect={false} accessibilityLabel={title} />
      <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ gap: 10, paddingBottom: 8 }}>
        {list.map((i) => (
          <Pressable key={i} onPress={() => onPick(i)} style={[s.row, value === i && s.rowOn]} accessibilityRole="radio" accessibilityState={{ selected: value === i }}>
            <T v="bodyStrong" style={{ flex: 1, fontSize: 14 }}>{i}</T>
            {value === i ? <View style={s.tick}><Icon n="check" c={C.white} s={14} /></View> : <View style={s.ring} />}
          </Pressable>
        ))}
        {own && (
          <Pressable onPress={() => onPick(q.trim())} style={s.use} accessibilityRole="button">
            <Icon n="plus" c={C.primary} s={20} />
            <T v="bodyStrong" c={C.primary} style={{ flex: 1, fontSize: 14 }}>Use “{q.trim()}”</T>
          </Pressable>
        )}
        {list.length === 0 && !own && <T v="body" c={C.ink2} style={{ textAlign: 'center', padding: 16 }}>Not listed — close this and type it in.</T>}
      </ScrollView>
    </View>
  );
}

function PhotoSheet({ has, onCamera, onLibrary, onRemove }: { has: boolean; onCamera: () => void; onLibrary: () => void; onRemove: () => void }) {
  const Opt = ({ n, label, on, danger }: { n: 'camera' | 'upload' | 'x'; label: string; on: () => void; danger?: boolean }) => (
    <Pressable onPress={on} style={s.row} accessibilityRole="button">
      <View style={[s.optIc, danger && { backgroundColor: C.dangerSoft }]}><Icon n={n} c={danger ? C.danger : C.primary} s={20} /></View>
      <T v="bodyStrong" c={danger ? C.danger : C.ink} style={{ flex: 1 }}>{label}</T>
    </Pressable>
  );
  return (
    <View style={{ gap: 10, paddingBottom: 8 }}>
      <T v="title">Profile photo</T>
      <T v="body" c={C.ink2} style={{ marginTop: -6, marginBottom: 4 }}>Shown on the leaderboard and your profile.</T>
      <Opt n="camera" label="Take photo" on={onCamera} />
      <Opt n="upload" label="Choose from library" on={onLibrary} />
      {has && <Opt n="x" label="Remove photo" on={onRemove} danger />}
    </View>
  );
}

// ---------- the "Setting Up Account" screen
const SETUP_STEPS = ['Creating your profile', 'Saving your courses', 'Preparing your study space', 'Adding your 4 free spins'];
function Creating({ subtitle, onDone }: { subtitle: string; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const [done, setDone] = useState(0);
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 1400, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    const timers = SETUP_STEPS.map((_, i) => setTimeout(() => { setDone(i + 1); haptic.tick(); }, 650 * (i + 1)));
    const fin = setTimeout(() => { haptic.win(); onDone(); }, 650 * SETUP_STEPS.length + 600);
    return () => { loop.stop(); timers.forEach(clearTimeout); clearTimeout(fin); };
  }, [spin, onDone]);
  return (
    <LinearGradient colors={['#122071', C.night]} style={{ flex: 1, paddingHorizontal: 40, justifyContent: 'center' }}>
      <StatusBar style="light" />
      <View style={{ alignItems: 'center', gap: 18 }}>
        <View style={s.halo}>
          <Animated.View style={{ transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
            <View style={s.haloIn}><Icon n="sparkle" c={C.night} s={36} /></View>
          </Animated.View>
        </View>
        <T v="title" c={C.white} style={{ fontSize: 24, lineHeight: 32 }}>Setting Up Account</T>
        <T v="body" c="#C4CBF7" style={{ textAlign: 'center', marginTop: -8 }}>{subtitle}</T>
        <View style={s.check} accessibilityLiveRegion="polite">
          {SETUP_STEPS.map((l, i) => {
            const ok = i < done, now = i === done;
            return (
              <View key={l} style={[s.checkRow, i < SETUP_STEPS.length - 1 && s.checkLine]}>
                <View style={[s.dot, ok && { backgroundColor: C.gold }, now && { borderWidth: 2, borderColor: C.gold, borderStyle: 'dashed' }]}>
                  {ok && <Icon n="check" c={C.night} s={14} />}
                </View>
                <T v="bodyStrong" c={i > done ? 'rgba(255,255,255,0.45)' : C.white} style={i > done ? { fontFamily: F.r } : undefined}>{l}</T>
              </View>
            );
          })}
        </View>
      </View>
      <T v="caption" c="#C4CBF7" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 40, textAlign: 'center' }}>This only takes a few seconds</T>
    </LinearGradient>
  );
}

// ---------- flow
export default function SignUp({ mode = 'signup', onExit }: { mode?: 'signup' | 'study'; onExit: () => void }) {
  const { s: st, set } = useStore();
  const insets = useSafeAreaInsets();
  const sheet = useSheet();
  const toast = useToast();
  const kbOpen = useKeyboardOpen();
  const [step, setStep] = useState<Step>(mode === 'signup' ? 'phone' : 'uni');
  const [err, setErr] = useState('');
  // account
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [user, setUser] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  // study
  const [uni, setUni] = useState(st.acad?.uni ?? '');
  const [dept, setDept] = useState(st.acad?.dept ?? '');
  const [manual, setManual] = useState('');
  const [level, setLevel] = useState(st.acad?.level ?? '100');
  const [sem, setSem] = useState<string>(st.acad?.sem ?? 'First');
  const [courses, setCourses] = useState<Course[]>(st.acad?.courses ?? []);
  const [later, setLater] = useState(false);
  const [busy, setBusy] = useState(false);

  const order = mode === 'signup' ? [...ACCOUNT, ...STUDY] : STUDY;
  const idx = order.indexOf(step);
  const go = (n: Step) => { haptic.tap(); setErr(''); setStep(n); };
  const back = () => (idx > 0 ? go(order[idx - 1]) : onExit());
  const digits = phone.replace(/\D/g, '');

  // OTP: any 4 digits verifies in this prototype
  useEffect(() => {
    if (step === 'otp' && otp.length === 4) {
      const t = setTimeout(() => { haptic.win(); go('password'); }, 250);
      return () => clearTimeout(t);
    }
  }, [otp, step]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = () => {
    const acad: Acad = { uni, dept, level, sem, courses: later ? [] : courses };
    set((p) => ({ ...p, acad }));
    // Saved to the profile; if it fails the phone keeps it and the next edit retries.
    api.updateProfile({ university: uni, department: dept, level, semester: sem, courses: acad.courses })
      .catch(() => toast('Saved on this phone. We’ll sync your courses when you’re back online.'));
  };

  // Account steps → a real account. OTP stays simulated until an SMS provider is connected.
  const sendCode = async () => {
    if (digits.length < 10) return setErr('Enter the 10 digits after +234.');
    setBusy(true);
    try {
      if (await auth.phoneExists(digits)) return setErr('This number already has an account. Log in instead.');
      toast(`Code sent to +234 ${digits.slice(0, 3)} ••• ${digits.slice(-4)} · any 4 digits works for now`);
      setOtp('');
      go('otp');
    } catch (e) {
      setErr(friendly(e));
    } finally {
      setBusy(false);
    }
  };
  const createAccount = async () => {
    if (user.trim().length < 3) return setErr('Use at least 3 characters.');
    setBusy(true);
    try {
      if (photo) set((p) => ({ ...p, photo }));
      await auth.signUp(digits, pw, user.trim());
      haptic.win();
      // Signed in: the app moves on to the study-space steps.
    } catch (e) {
      haptic.lose();
      setErr(friendly(e));
      setBusy(false);
    }
  };

  if (step === 'creating') {
    return <Creating subtitle={`${short(uni)} · ${dept}`} onDone={finish} />;
  }

  // ---- per-step content + footer
  let body: React.ReactNode = null;
  let cta: { label: string; on: () => void; ok: boolean; alt?: { label: string; on: () => void } } | null = null;

  if (step === 'phone') {
    body = (
      <>
        <Heading title="Phone Number" sub="Kindly provide your phone number to receive OTP for account verification" />
        <Input phone value={phone} onChangeText={(t) => { setPhone(t.replace(/[^\d ]/g, '').slice(0, 13)); setErr(''); }} placeholder="801 234 5678"
          keyboardType="number-pad" textContentType="telephoneNumber" autoComplete="tel" autoFocus accessibilityLabel="Phone number" />
      </>
    );
    cta = {
      label: busy ? 'Checking…' : 'Send OTP', ok: digits.length >= 10 && !busy,
      on: sendCode,
    };
  } else if (step === 'otp') {
    body = (
      <>
        <Heading title="Verify Phone" sub="Enter the OTP code sent to your phone number" />
        <Boxes value={otp} onChange={setOtp} autoFocus />
        <Pressable onPress={() => { setOtp(''); toast('New code sent'); }} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
          <T v="label" c={C.primary}>Resend code</T>
        </Pressable>
      </>
    );
  } else if (step === 'password') {
    const mismatch = pw2.length > 0 && pw2 !== pw;
    body = (
      <>
        <Heading title="Create Password" sub="Keep your account safe, create a password" />
        <View style={{ gap: 12 }}>
          {[{ v: pw, set: setPw, ph: 'New Password' }, { v: pw2, set: setPw2, ph: 'Re-enter password' }].map((f, i) => (
            <Input key={f.ph} left="lock" right={i === 0 ? 'eye' : undefined} onRight={i === 0 ? () => setShow(!show) : undefined} error={i === 1 && mismatch}
              value={f.v} onChangeText={(t) => { f.set(t); setErr(''); }} placeholder={f.ph} secureTextEntry={!show}
              autoFocus={i === 0} autoComplete="new-password" textContentType="newPassword" accessibilityLabel={f.ph} />
          ))}
          <T v="caption" c={mismatch ? C.danger : C.ink2}>{mismatch ? 'Passwords don’t match yet.' : 'At least 6 characters.'}</T>
        </View>
      </>
    );
    cta = {
      label: 'Continue', ok: pw.length >= 6 && pw === pw2,
      on: () => { if (pw.length < 6) return setErr('Use at least 6 characters.'); if (pw !== pw2) return setErr('Passwords don’t match.'); go('username'); },
    };
  } else if (step === 'username') {
    const grab = async (from: 'camera' | 'library') => {
      sheet.close();
      const perm = from === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return toast(from === 'camera' ? 'Allow camera access in Settings to take a photo' : 'Allow photo access in Settings to choose a picture');
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 };
      const res = from === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (!res.canceled && res.assets[0]) { haptic.win(); setPhoto(res.assets[0].uri); }
    };
    const pick = () => sheet.open(<PhotoSheet has={!!photo} onCamera={() => grab('camera')} onLibrary={() => grab('library')} onRemove={() => { setPhoto(null); sheet.close(); }} />);
    body = (
      <>
        <Pressable onPress={pick} style={{ alignSelf: 'flex-start' }} accessibilityRole="button" accessibilityLabel="Add profile photo">
          <View style={s.av}>
            {photo ? <Image source={{ uri: photo }} style={{ width: '100%', height: '100%', borderRadius: 999 }} /> : <Icon n="user" c={C.ink3} s={28} />}
          </View>
          <View style={s.cam}><Icon n="camera" c={C.white} s={14} /></View>
        </Pressable>
        <Heading title="Choose Username" sub="This is how you’ll appear on the leaderboard. Tap the circle to add a photo." />
        <Input left="user" value={user} onChangeText={(t) => { setUser(t.slice(0, 24)); setErr(''); }} placeholder="Create User"
          autoCapitalize="words" autoCorrect={false} textContentType="nickname" autoFocus accessibilityLabel="Username" />
      </>
    );
    cta = {
      label: busy ? 'Creating account…' : 'Create account', ok: user.trim().length >= 3 && !busy,
      on: createAccount,
    };
  } else if (step === 'uni') {
    const open = () => sheet.open(<PickSheet title="Search universities" items={UNIVERSITIES} value={uni} onPick={(v) => { haptic.tick(); setUni(v); sheet.close(); }} />);
    body = (
      <>
        <StudyHeader step={0} />
        <Heading title="Which university are you in?" sub="We use this to tailor your courses and leaderboard." />
        <Input onPress={open} value={uni} placeholder="Select" right="chevDown" accessibilityLabel="Select university" />
      </>
    );
    cta = { label: 'Continue', ok: !!uni, on: () => go('dept') };
  } else if (step === 'dept') {
    const open = () => sheet.open(<PickSheet title="Search course of study" items={DEPARTMENTS} value={dept} custom
      onPick={(v) => { haptic.tick(); setDept(v); setManual(''); sheet.close(); }} />);
    body = (
      <>
        <StudyHeader step={1} />
        <Heading title="Course of Study" sub={`At ${short(uni)}`} />
        <Input onPress={open} value={manual ? '' : dept} placeholder="Select" right="chevDown" accessibilityLabel="Select course of study" />
        <View style={{ gap: 12, marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={s.rule} /><T v="label" c={C.ink2} style={{ fontFamily: F.r }}>Not on our list? Type it below</T><View style={s.rule} />
          </View>
          <Input value={manual} onChangeText={(t) => { setManual(t); setDept(t.trim()); }} placeholder="Type it manually"
            autoCapitalize="words" accessibilityLabel="Type your course of study" />
        </View>
      </>
    );
    cta = { label: 'Continue', ok: dept.trim().length > 1, on: () => go('level') };
  } else if (step === 'level') {
    body = (
      <>
        <StudyHeader step={2} />
        <Heading title="Your level and semester" sub="Courses change every semester, you can update this anytime." />
        <View style={{ gap: 24 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {LEVELS.map((l) => <Chip key={l} label={`${l} Level`} on={level === l} onPress={() => { haptic.tick(); setLevel(l); }} />)}
          </View>
          <View style={{ gap: 12 }}>
            <T v="label" c={C.ink2}>Semester</T>
            <View style={s.seg}>
              {SEMESTERS.map((x) => (
                <Pressable key={x} onPress={() => { haptic.tick(); setSem(x); }} style={[s.segBtn, sem === x && s.segOn]} accessibilityRole="radio" accessibilityState={{ selected: sem === x }}>
                  <T v="label" c={sem === x ? C.primary : C.ink2}>{x} semester</T>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </>
    );
    cta = { label: 'Continue', ok: true, on: () => { setCourses(suggestCourses(dept, level, sem)); go('courses'); } };
  } else if (step === 'courses') {
    body = (
      <>
        <StudyHeader step={3} />
        <Heading title="Provide your courses" sub="We suggested these for your programme. Remove any you don’t take and add missing ones." />
        <View style={{ gap: 10 }}>
          <View style={s.summary}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon n="school" c={C.primary} s={18} />
              <T v="label" style={{ flex: 1 }} numberOfLines={1}>{short(uni)}</T>
              <View style={s.pill}><T v="caption" c={C.white} style={{ fontFamily: F.b }}>{level} Level</T></View>
            </View>
            <T v="label" c={C.ink2} style={{ fontFamily: F.m }}>{dept} · {sem} semester</T>
          </View>
          <CourseEditor courses={courses} setCourses={setCourses} dept={dept} />
        </View>
      </>
    );
    cta = { label: 'Complete Setup', ok: courses.length > 0, on: () => { setLater(false); go('creating'); }, alt: { label: 'I will do this later', on: () => { setLater(true); go('creating'); } } };
  }

  return (
    <LinearGradient colors={['#EDEEFF', '#EDEEFF', C.white]} locations={[0, 0.33, 1]} style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ paddingTop: insets.top }}>
          <AppBar title={mode === 'signup' ? 'Create Account' : 'Set up your account'} onBack={idx > 0 || mode === 'signup' ? back : undefined} />
        </View>
        <KeyboardScroll contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, gap: 18 }}>
          {body}
          {!!err && <T v="caption" c={C.danger} style={{ fontSize: 13 }}>{err}</T>}
        </KeyboardScroll>
        {step === 'phone' && mode === 'signup' && (
          // Figma 125:6384 "I already have an account button": opens the login card
          <Pressable onPress={() => { haptic.tap(); onExit(); }} accessibilityRole="button" accessibilityLabel="Already have an account? Login here" style={s.haveAccount}>
            <T v="label" c={C.ink2} style={s.haveText}>Already have an account? <T v="label" c={C.primary} style={s.haveText}>Login Here</T></T>
          </Pressable>
        )}
        {cta && (
          <View style={[s.footer, { paddingBottom: kbOpen ? 10 : Math.max(insets.bottom, 12) + 10 }]}>
            <Btn label={cta.label} onPress={cta.on} disabled={!cta.ok} />
            {cta.alt && !kbOpen && <Btn kind="outline" label={cta.alt.label} onPress={cta.alt.on} style={{ marginTop: 10 }} />}
          </View>
        )}
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  haveAccount: { height: 56, marginHorizontal: 24, alignItems: 'center', justifyContent: 'center' },
  haveText: { fontFamily: F.s, fontSize: 14, lineHeight: 24 },
  appBar: { height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 8 },
  barSide: { width: 44, height: 44 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tile: { width: 36, height: 36, borderRadius: 10, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  bar: { flex: 1, height: 5, borderRadius: 3 },
  field: { height: 52, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  input: { flex: 1, height: '100%', ...TY.body, color: C.ink },
  cc: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 10, borderRightWidth: 1, borderColor: C.line, height: 28 },
  box: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  boxOn: { borderColor: C.gold, borderWidth: 2, shadowColor: C.gold, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  caret: { position: 'absolute', width: 2, height: 22, borderRadius: 1, backgroundColor: C.gold },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line },
  rowOn: { borderColor: C.primary, backgroundColor: C.soft },
  tick: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.line },
  use: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.primary, borderStyle: 'dashed' },
  rule: { flex: 1, height: 1, backgroundColor: C.line },
  seg: { flexDirection: 'row', backgroundColor: C.soft, borderRadius: 14, padding: 4 },
  segBtn: { flex: 1, height: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.white, shadowColor: '#3A2381', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  summary: { padding: 12, borderRadius: 14, backgroundColor: C.soft, gap: 2 },
  pill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: C.primary },
  av: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderColor: C.primary, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cam: { position: 'absolute', right: -2, bottom: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: C.primary, borderWidth: 2, borderColor: C.white, alignItems: 'center', justifyContent: 'center' },
  optIc: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  avPick: { width: '30%', aspectRatio: 1, borderRadius: 999, borderWidth: 3, borderColor: 'transparent', padding: 3 },
  avTick: { position: 'absolute', right: 2, bottom: 2, width: 24, height: 24, borderRadius: 12, backgroundColor: C.primary, borderWidth: 2, borderColor: C.white, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(248,247,252,0.96)', borderTopWidth: 1, borderColor: C.line },
  halo: { width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,199,51,0.12)', borderWidth: 1.5, borderColor: 'rgba(255,199,51,0.35)', alignItems: 'center', justifyContent: 'center' },
  haloIn: { width: 76, height: 76, borderRadius: 38, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  check: { alignSelf: 'stretch', borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 17, paddingVertical: 7 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 53 },
  checkLine: { borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  dot: { width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
});
