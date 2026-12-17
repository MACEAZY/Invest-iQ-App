// Forget Password — Figma section "Forget Password" (176:5457):
// phone (176:5458) → Enter OTP (176:5566) → Reset Password (176:5676), then signed in with the new password.
// The code is checked on the server (auth-reset). Until an SMS provider is connected the server
// returns the code and it is shown here as a test code.
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError, friendly, reset } from '../api';
import { haptic } from '../sound';
import { C, F } from '../theme';
import { Btn, Input, KeyboardScroll, T, useInterval, useKeyboardOpen, useToast } from '../ui';
import { AppBar, Heading } from './SignUp';

type Step = 'phone' | 'otp' | 'reset';

// PIN / Default Form: 60px circles, 8.57px apart, 1px border; the active one is gold with a gold caret.
function Pins({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<React.ElementRef<typeof TextInput>>(null);
  useEffect(() => { const t = setTimeout(() => ref.current?.focus(), 250); return () => clearTimeout(t); }, []);
  return (
    <Pressable onPress={() => ref.current?.focus()} style={s.pins} accessibilityLabel="Verification code" accessibilityHint="Enter the 4-digit code">
      {[0, 1, 2, 3].map((i) => {
        const on = i === value.length;
        return (
          <View key={i} style={[s.pin, on && s.pinOn]}>
            <T style={[s.pinText, { color: value[i] ? C.ink : C.ink2 }]}>{value[i] ?? (on ? '' : '-')}</T>
            {on && <View style={s.caret} />}
          </View>
        );
      })}
      <TextInput ref={ref} value={value} onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad"
        textContentType="oneTimeCode" autoComplete="sms-otp" maxLength={4} style={s.hidden} caretHidden />
    </Pressable>
  );
}

export default function ForgotPassword({ onClose, initialPhone = '' }: { onClose: () => void; initialPhone?: string }) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const kbOpen = useKeyboardOpen();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState(initialPhone);
  const [code, setCode] = useState('');
  const [testCode, setTestCode] = useState<string | undefined>();
  const [wait, setWait] = useState(0);
  const [token, setToken] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const digits = phone.replace(/\D/g, '');

  useInterval(() => setWait((w) => Math.max(0, w - 1)), wait > 0 ? 1000 : null);

  const send = async () => {
    if (busy) return;
    if (digits.length < 10) return setErr('Enter the 10 digits after +234.');
    setBusy(true);
    setErr('');
    try {
      const r = await reset.send(digits);
      setTestCode(r.testCode);
      setWait(r.resendIn);
      setCode('');
      setStep('otp');
      haptic.tap();
      toast(`Code sent to +234 ${digits.slice(0, 3)} ••• ${digits.slice(-4)}`);
    } catch (e) {
      const extra = (e as ApiError & { extra?: { retry_in?: number } }).extra;
      if (e instanceof ApiError && e.code === 'wait' && step === 'otp') { setWait(extra?.retry_in ?? 30); }
      setErr(friendly(e));
    } finally {
      setBusy(false);
    }
  };

  // The code is checked as soon as the 4th digit is in.
  useEffect(() => {
    if (step !== 'otp' || code.length !== 4 || busy) return;
    (async () => {
      setBusy(true);
      setErr('');
      try {
        setToken(await reset.verify(digits, code));
        haptic.win();
        setStep('reset');
      } catch (e) {
        haptic.lose();
        setErr(friendly(e));
        setCode('');
      } finally {
        setBusy(false);
      }
    })();
  }, [code, step]); // eslint-disable-line react-hooks/exhaustive-deps

  const mismatch = pw2.length > 0 && pw2 !== pw;
  const finish = async () => {
    if (busy) return;
    if (pw.length < 6) return setErr('Use at least 6 characters.');
    if (pw !== pw2) return setErr('Passwords don’t match.');
    setBusy(true);
    setErr('');
    try {
      await reset.finish(digits, token, pw);
      haptic.win();
      toast('Password changed. Welcome back');
      // Signed in: the app moves on by itself.
    } catch (e) {
      haptic.lose();
      setErr(friendly(e));
      if (e instanceof ApiError && (e.code === 'bad_token' || e.code === 'token_expired')) { setStep('phone'); setToken(''); }
      setBusy(false);
    }
  };

  const back = () => {
    setErr('');
    if (step === 'phone') return onClose();
    if (step === 'otp') return setStep('phone');
    setStep('phone');
    setToken('');
    setPw('');
    setPw2('');
  };

  let body: React.ReactNode = null;
  let cta: { label: string; on: () => void; ok: boolean; bar: boolean } | null = null;
  if (step === 'phone') {
    body = (
      <>
        <Heading title="Forget Password" sub="Provide the phone number connected to your account to reset password" />
        <Input phone value={phone} onChangeText={(t) => { setPhone(t.replace(/[^\d ]/g, '').slice(0, 13)); setErr(''); }} placeholder="801 234 5678"
          keyboardType="number-pad" textContentType="telephoneNumber" autoComplete="tel" autoFocus accessibilityLabel="Phone number" onSubmitEditing={send} />
      </>
    );
    cta = { label: busy ? 'Sending…' : 'Send OTP', ok: digits.length >= 10 && !busy, on: send, bar: true };
  } else if (step === 'otp') {
    body = (
      <>
        <View style={{ gap: 16 }}>
          <Heading title="Enter OTP" sub="Enter the code sent to your phone number" />
          <Pins value={code} onChange={(v) => { setCode(v); setErr(''); }} />
        </View>
        {busy && <T v="caption" c={C.ink2}>Checking…</T>}
        {!!testCode && (
          <View style={s.test} accessibilityLabel={`Test mode. Your code is ${testCode.split('').join(' ')}`}>
            <T v="caption" c={C.ink2} style={{ fontFamily: F.m }}>Test mode, no SMS yet · your code is <T v="caption" c={C.ink} style={{ fontFamily: F.b, letterSpacing: 2 }}>{testCode}</T></T>
          </View>
        )}
        <Pressable onPress={send} disabled={wait > 0 || busy} hitSlop={8} style={{ alignSelf: 'flex-start' }} accessibilityRole="button" accessibilityState={{ disabled: wait > 0 || busy }}>
          <T v="label" c={wait > 0 ? C.ink3 : C.primary}>{wait > 0 ? `Resend code in 0:${String(wait).padStart(2, '0')}` : 'Resend code'}</T>
        </Pressable>
      </>
    );
  } else {
    body = (
      <View style={{ gap: 20 }}>
        <Heading title="Reset Password" sub="Keep your account safe, create a password" />
        <View style={{ gap: 16 }}>
          <Input left="lock" right="eye" onRight={() => setShow(!show)} value={pw} onChangeText={(t) => { setPw(t); setErr(''); }} placeholder="New Password"
            secureTextEntry={!show} autoFocus autoComplete="new-password" textContentType="newPassword" accessibilityLabel="New password" />
          <Input left="lock" error={mismatch} value={pw2} onChangeText={(t) => { setPw2(t); setErr(''); }} placeholder="Re-enter password"
            secureTextEntry={!show} autoComplete="new-password" textContentType="newPassword" accessibilityLabel="Re-enter password" onSubmitEditing={finish} />
          <T v="caption" c={mismatch ? C.danger : C.ink2}>{mismatch ? 'Passwords don’t match yet.' : 'At least 6 characters.'}</T>
        </View>
      </View>
    );
    cta = { label: busy ? 'Saving…' : 'Reset Password', ok: pw.length >= 6 && pw === pw2 && !busy, on: finish, bar: false };
  }

  return (
    <LinearGradient colors={['#F1EDFF', '#F1EDFF', C.white]} locations={[0, 0.15, 0.45]} style={StyleSheet.absoluteFill}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ paddingTop: insets.top }}>
          <AppBar title="" onBack={back} />
        </View>
        <KeyboardScroll contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 24, gap: 18 }}>
          {body}
          {!!err && <T v="caption" c={C.danger} style={{ fontSize: 13 }} accessibilityLiveRegion="polite">{err}</T>}
        </KeyboardScroll>
        {cta && (
          <View style={[cta.bar ? s.footer : s.footerBare, { paddingBottom: kbOpen ? 10 : Math.max(insets.bottom, 12) + 10 }]}>
            <Btn label={cta.label} onPress={cta.on} disabled={!cta.ok} />
          </View>
        )}
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  pins: { flexDirection: 'row', gap: 8.57 },
  pin: { width: 60, height: 60, borderRadius: 30, backgroundColor: C.white, borderWidth: 1.07, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  pinOn: { borderColor: C.gold },
  pinText: { fontFamily: F.r, fontSize: 17.14, lineHeight: 27.86, textAlign: 'center' },
  caret: { position: 'absolute', width: 1.6, height: 25.7, backgroundColor: C.gold },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  test: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: C.goldSoft },
  footer: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(248,247,252,0.96)', borderTopWidth: 1, borderColor: C.line },
  footerBare: { paddingHorizontal: 16, paddingTop: 12 },
});
