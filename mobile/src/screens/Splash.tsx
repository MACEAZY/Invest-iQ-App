import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Logo, LogoMark } from '../brand';
import { C } from '../theme';

// Figma "00.1 · Onboarding" splash (node 125:6234): lavender field, two oversized brain marks
// (574px, rotated -75.64°, 4% opacity) bleeding off the top and bottom edges, and the 118×28
// Investiq wordmark centred.
const BRAIN = 574;
const BOX = 698.425; // rotated bounding box in the design; the marks are centred in it
const Brain = ({ left, top }: { left: number; top: number }) => (
  <View pointerEvents="none" style={[s.mark, { left: left + (BOX - BRAIN) / 2, top: top + (BOX - BRAIN) / 2 }]}>
    <LogoMark s={BRAIN} color={C.primary} />
  </View>
);

export default function Splash({ onDone }: { onDone: () => void }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const t = setTimeout(onDone, 1700);
    return () => clearTimeout(t);
  }, [a, onDone]);
  return (
    <View style={s.wrap}>
      <Brain left={-156.21} top={-232} />
      <Brain left={-70} top={522} />
      <Animated.View style={{ opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }}>
        <Logo h={28} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  mark: { position: 'absolute', width: BRAIN, height: BRAIN, opacity: 0.04, transform: [{ rotate: '-75.64deg' }] },
});
