import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Logo, LogoMark } from '../brand';
import { C } from '../theme';

// Figma "00.1 · Onboarding" splash (node 44:4199): lavender field, an oversized brain mark
// at 4% opacity, the Investiq wordmark centred.
export default function Splash({ onDone }: { onDone: () => void }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const t = setTimeout(onDone, 1700);
    return () => clearTimeout(t);
  }, [a, onDone]);
  return (
    <View style={s.wrap}>
      <View style={[s.mark, { top: '36%', left: -156 }]}><LogoMark s={574} color={C.primary} /></View>
      <Animated.View style={{ opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }}>
        <Logo h={34} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  mark: { position: 'absolute', opacity: 0.04 },
});
