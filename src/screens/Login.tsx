import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Text as SvgText } from 'react-native-svg';
import { useStore } from '../store';
import { C, F, TY } from '../theme';
import { Logo } from '../brand';
import { Btn, GoldFace, Input, KeyboardScroll, T, useToast } from '../ui';

function HeroArt() {
  const W = 412, H = 430, cx = 255, cy = 335;
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
      {[300, 240, 180].map((r, k) => <Circle key={r} cx={cx} cy={cy} r={r} stroke="#fff" strokeOpacity={0.1 + k * 0.06} strokeWidth={1.5} fill="none" />)}
      {Array.from({ length: 30 }, (_, i) => {
        const deg = i * 12 - 150, a = (deg * Math.PI) / 180, hl = i === 12;
        const dx = cx + 240 * Math.cos(a), dy = cy + 240 * Math.sin(a);
        const x = cx + 275 * Math.cos(a), y = cy + 275 * Math.sin(a);
        if (y < -40 || y > H + 40) return null;
        return (
          <G key={i}>
            <Circle cx={dx} cy={dy} r={hl ? 5 : 3} fill={hl ? C.gold : '#fff'} fillOpacity={hl ? 1 : 0.5} />
            <SvgText x={x} y={y + (hl ? 14 : 10)} transform={`rotate(${deg + 90} ${x} ${y})`} textAnchor="middle" fontFamily={F.x} fontWeight="800" fontSize={hl ? 40 : 30} fill={hl ? C.gold : '#fff'} fillOpacity={hl ? 1 : 0.22}>
              {String(i + 1).padStart(2, '0')}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function Login({ onSignUp }: { onSignUp: () => void }) {
  const { s: st, set } = useStore();
  const name = st.pw ? st.name.split(' ')[0] : '';
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [ph, setPh] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const submit = () => {
    const d = ph.replace(/\D/g, '');
    if (d.length < 10) return setErr('Enter a valid phone number (10 digits after +234).');
    if (!pw) return setErr('Enter your password.');
    set((p) => ({ ...p, authed: true, phone: d.replace(/(\d{3})(\d{3})(\d+)/, '$1 $2 $3') }));
    toast(`Welcome back${name ? `, ${name}` : ''}`);
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.night }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <KeyboardScroll contentContainerStyle={{ flexGrow: 1 }} bounces={false}>
        <View style={{ height: 430 }}>
          <LinearGradient colors={['#6A46EE', '#2A1670', C.night]} start={{ x: 0.2, y: 0.2 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
          <HeroArt />
          <View style={[s.brand, { top: insets.top + 18 }]}>
            <Logo h={22} color={C.white} />
          </View>
          <GoldFace size={128} style={{ position: 'absolute', left: '62%', marginLeft: -64, top: 271 }}>
            <T v="title" c={C.night} style={{ fontSize: 24 }}>₦200</T>
            <T v="caption" c={C.night} style={{ fontSize: 10, fontFamily: F.b, letterSpacing: 0.6, opacity: 0.7 }}>PER ANSWER</T>
          </GoldFace>
        </View>
        <View style={[s.card, { paddingBottom: insets.bottom + 24 }]}>
          <T v="display">Spin the dial.{'\n'}Answer. Get paid.</T>
          <T v="body" c={C.ink2}>Earn ₦200 for every right answer, with 4 free spins daily. Withdraw the same day.</T>
          <Input phone value={ph} onChangeText={(t) => { setPh(t); setErr(''); }} placeholder="801 234 5678" keyboardType="phone-pad" autoComplete="tel" accessibilityLabel="Phone number" />
          <Input left="lock" right="eye" onRight={() => setShow(!show)} value={pw} onChangeText={(t) => { setPw(t); setErr(''); }} placeholder="Password" secureTextEntry={!show} autoComplete="password" accessibilityLabel="Password" onSubmitEditing={submit} />
          <T v="caption" c={C.danger} style={{ minHeight: 18, fontSize: 13, marginVertical: -4 }}>{err}</T>
          <Btn label="Log in" onPress={submit} />
          <Pressable onPress={onSignUp} accessibilityRole="button">
            <T v="caption" c={C.ink2} style={{ textAlign: 'center', fontSize: 13 }}>New here? <T v="caption" c={C.primary} style={{ fontFamily: F.b, fontSize: 13 }}>Create an account</T></T>
          </Pressable>
          <T v="caption" c={C.ink3} style={{ textAlign: 'center', marginTop: 'auto' }}>By continuing you agree to the Terms and confirm you are 18+.</T>
        </View>
      </KeyboardScroll>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  brand: { position: 'absolute', left: 24, flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 34, height: 34, borderRadius: 11, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  card: { flex: 1, backgroundColor: C.bg, borderTopLeftRadius: 32, borderTopRightRadius: 32, marginTop: -28, padding: 24, paddingTop: 28, gap: 14 },
  field: { height: 56, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  input: { flex: 1, height: '100%', ...TY.body, fontSize: 16, color: C.ink },
});
