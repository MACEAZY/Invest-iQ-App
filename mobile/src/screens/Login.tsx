import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth, friendly, remember } from '../api';
import { haptic } from '../sound';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Icon, Input, PhoneField, T, useToast } from '../ui';

// Figma "Login card" (node 145:5105 / 178:5720): a white bottom-sheet modal over the onboarding.
// 412 wide at design size, 32px top radius, 28/24/34/24 padding, 4px between the form and the terms.
export default function LoginModal({ visible, onClose, onSignUp, onForgot }: { visible: boolean; onClose: () => void; onSignUp: () => void; onForgot: (phone: string) => void }) {
  const { set } = useStore();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [ph, setPh] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [keep, setKeep] = useState(true);
  const [mounted, setMounted] = useState(visible);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(anim, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else {
      Animated.timing(anim, { toValue: 0, duration: 260, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => setMounted(false));
    }
  }, [visible, anim]);

  const digits = ph.replace(/\D/g, '');
  const ready = digits.length >= 10 && pw.length > 0 && !busy;
  const submit = async () => {
    if (busy) return;
    if (digits.length < 10) return setErr('Enter a valid phone number (10 digits after +234).');
    if (!pw) return setErr('Enter your password.');
    setBusy(true);
    try {
      await remember.set(keep);
      await auth.signIn(digits, pw);
      haptic.win();
      set((p) => ({ ...p, onboarded: true }));
      toast('Welcome back');
    } catch (e) {
      haptic.lose();
      setErr(friendly(e));
    } finally {
      setBusy(false);
    }
  };

  if (!mounted) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20,10,56,0.6)', opacity: anim }]}>
        <Pressable style={{ flex: 1 }} accessibilityLabel="Close login" onPress={onClose} />
      </Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.host} pointerEvents="box-none">
        <Animated.View
          accessibilityViewIsModal
          style={[s.card, { paddingBottom: Math.max(insets.bottom, 34), transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [560, 0] }) }] }]}
        >
          <View style={s.group}>
            <View style={s.fields}>
              <View style={s.head}>
                <T v="display" c={C.ink} style={s.title}>{'Study. Answer Questions.\nGet Rewarded.'}</T>
                <T v="body" c={C.ink2} style={s.sub}>Log in to continue studying and enjoy the reward of academic excellence</T>
              </View>
              <View style={{ gap: 12 }}>
                <View style={{ gap: 14 }}>
                  <PhoneField value={ph} onChangeText={(t) => { setPh(t.replace(/[^\d ]/g, '').slice(0, 13)); setErr(''); }} keyboardType="phone-pad" autoComplete="tel" accessibilityLabel="Phone number" />
                  <Input left="lock" value={pw} onChangeText={(t) => { setPw(t); setErr(''); }} placeholder="Password" secureTextEntry autoComplete="password" accessibilityLabel="Password" onSubmitEditing={submit} />
                </View>
                <View style={s.row}>
                  <Pressable onPress={() => { haptic.tap(); setKeep(!keep); }} hitSlop={10} style={s.keep}
                    accessibilityRole="checkbox" accessibilityState={{ checked: keep }} accessibilityLabel="Remember me">
                    <View style={[s.box, keep ? s.boxOn : s.boxOff]}>{keep && <Icon n="check" c={C.white} s={14} />}</View>
                    <T v="label" c={C.ink2} style={s.rowText}>Remember Me</T>
                  </Pressable>
                  <Pressable onPress={() => { haptic.tap(); onForgot(ph); }} hitSlop={10} accessibilityRole="button">
                    <T v="label" c={C.ink2} style={s.rowText}>Forget Password</T>
                  </Pressable>
                </View>
              </View>
            </View>
            {!!err && <T v="caption" c={C.danger} style={{ fontSize: 13, marginTop: -8 }}>{err}</T>}
            <View style={{ gap: 8 }}>
              <Pressable onPress={submit} disabled={!ready} accessibilityRole="button" accessibilityState={{ disabled: !ready }}
                style={({ pressed }) => [s.cta, { backgroundColor: ready ? C.primary : '#D0C6F0', transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
                <T v="heading" c={C.white}>{busy ? 'Logging in…' : 'Continue'}</T>
              </Pressable>
              <Pressable onPress={() => { haptic.tap(); onSignUp(); }} accessibilityRole="button" style={s.link}>
                <T v="label" c={C.primary} style={{ fontFamily: F.s, lineHeight: 24 }}><T v="label" c={C.ink2} style={{ fontFamily: F.s, lineHeight: 24 }}>New here?</T>{' Create an account'}</T>
              </Pressable>
            </View>
          </View>
          <T v="caption" c={C.ink3} style={{ textAlign: 'center', fontFamily: F.m }}>
            {'By continuing you agree to the '}<T v="caption" c={C.ink3} style={{ fontFamily: F.b, textDecorationLine: 'underline' }}>Terms</T>{' and confirm you are 18+'}
          </T>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  host: { flex: 1, justifyContent: 'flex-end' },
  card: { backgroundColor: C.white, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 28, paddingHorizontal: 24, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 },
  keep: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  box: { width: 18, height: 18, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: C.primary },
  boxOff: { borderWidth: 1.5, borderColor: C.ink3, backgroundColor: C.white },
  rowText: { fontFamily: F.s, fontSize: 14, lineHeight: 24 },
  group: { gap: 14 },
  fields: { gap: 24 },
  head: { gap: 14 },
  title: { fontSize: 24, lineHeight: 32, letterSpacing: -0.24 },
  sub: { fontSize: 15, lineHeight: 20 },
  cta: { height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  link: { height: 56, alignItems: 'center', justifyContent: 'center' },
});
