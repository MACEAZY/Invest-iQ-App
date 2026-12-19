import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { haptic } from '../sound';
import { useStore } from '../store';
import { C, F, naira } from '../theme';
import { Btn, Gap, Icon, IconName, T, useSheet, useToast } from '../ui';
import { STUDY } from './content';

const PERKS: [IconName, string, string][] = [
  ['upload', 'Unlimited uploads', 'PDFs, slides and photos of your notes for every course.'],
  ['sparkle', 'Questions on the whole upload', 'Every topic the AI can read becomes practice.'],
  ['calendar', 'Revision check-ins', 'Fresh questions on weak topics a few days later.'],
];

// 💎 is the one premium mark across the app (Pro badges, upsells, paywall).
export const PREMIUM = '💎';
/** Our one premium mark — the flat gem from Figma (fluent-emoji-flat:gem-stone). `s` is its height. */
export function PremiumIcon({ s = 16 }: { s?: number }) {
  return (
    <Svg width={(s * 24) / 18} height={s} viewBox="1.5 0.6 21.9 17.4" accessibilityLabel="Pro" accessible>
      <Path d="M18.655 1H6.34c-.061 0-.121.015-.175.043a.42.42 0 0 0-.14.115L2.11 6.325a.39.39 0 0 0 0 .503L12.19 17.5a.42.42 0 0 0 .57 0L22.84 6.828a.39.39 0 0 0 0-.503L18.97 1.158A.42.42 0 0 0 18.655 1Z" fill="#00A6ED" />
      <Path d="M12.194 17.501c.117.125.25.132.302.12l.013-.072V5.572H2.681c-.15.2-.474.628-.565.747-.114.15-.19.313 0 .516l10.078 10.666Z" fill="#1C5CD7" />
      <Path d="M12.495 1H6.34c-.061 0-.121.015-.175.043a.42.42 0 0 0-.14.115L2.397 5.946c-.151.194-.304.534.376.534 2.528.002 4.617.007 6.08.007.784-1.175 2.043-3.058 3.642-5.487Z" fill="#0084CE" />
      <Path d="M12.499 17.619 8.854 6.497h7.29l-3.645 11.122Z" fill="#AEDDFF" />
      <Path d="M18.533 1H12.51v5.474h10.412a.4.4 0 0 0-.075-.148c-.071-.1-3.737-4.981-3.825-5.104C18.934 1.098 18.776 1 18.533 1Z" fill="#26EAFC" />
      <Path d="m12.499 1 1.822 2.753 1.823 2.745h-7.29l1.822-2.745L12.499 1Z" fill="#B4F6FC" />
    </Svg>
  );
}

// Cream note shown above upload buttons: free uploads left, or Pro status.
export function PremiumNote({ style }: { style?: StyleProp<ViewStyle> }) {
  const { s } = useStore();
  const paywall = usePaywall();
  const msg = s.pro ? 'Pro · unlimited uploads' : s.freeUploads > 0 ? `${s.freeUploads} free upload${s.freeUploads > 1 ? 's' : ''} left today · ` : 'No free uploads left today · ';
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 16, backgroundColor: '#F8EEDC' }, style]}>
      <PremiumIcon s={18} />
      <T v="label" style={{ fontFamily: F.m, flex: 1 }}>
        {msg}
        {!s.pro && <T v="label" onPress={() => paywall()} style={{ textDecorationLine: 'underline' }} accessibilityRole="link">Pro unlocks unlimited</T>}
      </T>
    </View>
  );
}

export function usePaywall() {
  const { s, set } = useStore();
  const sheet = useSheet();
  const toast = useToast();
  return (after?: () => void) =>
    sheet.open(
      <View>
        <LinearGradient colors={['#141F71', C.night]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 22, padding: 18, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.gold, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}><PremiumIcon s={13} /><T v="label" c={C.night} style={{ fontFamily: F.x }}>PRO</T></View>
            <T v="caption" c={C.soft}>{s.freeUploads > 0 ? `${s.freeUploads} free upload${s.freeUploads > 1 ? 's' : ''} left today` : 'Today’s free uploads are used'}</T>
          </View>
          <T v="title" c={C.white} style={{ marginTop: 12, fontSize: 24, lineHeight: 30 }}>Turn every lecture into practice</T>
          <T v="body" c="#CFC6F5" style={{ marginTop: 6 }}>Upload notes for all your courses and see exactly what to revise before exams.</T>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, marginTop: 14 }}>
            <T v="display" c={C.gold}>{naira(STUDY.proPrice)}</T>
            <T v="body" c={C.soft} style={{ marginBottom: 4 }}>/ month</T>
          </View>
        </LinearGradient>
        <View style={{ gap: 12, marginVertical: 18 }}>
          {PERKS.map(([n, a, b]) => (
            <View key={a} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}><Icon n={n} c={C.primary} s={20} /></View>
              <View style={{ flex: 1 }}><T v="bodyStrong">{a}</T><T v="caption" c={C.ink2} style={{ fontSize: 13 }}>{b}</T></View>
            </View>
          ))}
        </View>
        <Btn kind="gold" lead={<PremiumIcon s={16} />} label={`Start Pro · ${naira(STUDY.proPrice)}/month`} onPress={() => {
          set((p) => ({ ...p, pro: true }));
          haptic.win();
          toast('Pro is on — upload away');
          sheet.close();
          if (after) setTimeout(after, 380);
        }} />
        <Gap h={10} />
        <Btn kind="outline" label="Maybe later" onPress={sheet.close} />
        <T v="caption" c={C.ink3} style={{ textAlign: 'center', marginTop: 10 }}>Prototype — no payment is taken. Cancel anytime.</T>
      </View>,
    );
}
