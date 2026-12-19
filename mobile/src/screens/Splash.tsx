import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Logo } from '../brand';
import { C, F } from '../theme';
import { T } from '../ui';

// Figma "00.1 · Onboarding — Rewarding intelligence" (node 212:6328): grey field, the
// Investiq wordmark and tagline centred, and the friends illustration along the bottom edge.
const ART = require('../../assets/splash/friends.webp');
// The illustration box is 408×472 on the 408×892 frame, image "cover", with its bottom 60px off-screen.
const BOX_RATIO = 472 / 408;
const BOX_DROP = 60 / 408;

export default function Splash({ onDone }: { onDone: () => void }) {
  const { width } = useWindowDimensions();
  const logo = useRef(new Animated.Value(0)).current;
  const art = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(logo, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(art, { toValue: 1, duration: 800, delay: 150, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
    const t = setTimeout(onDone, 1900);
    return () => clearTimeout(t);
  }, [logo, art, onDone]);
  const artW = Math.min(width, 520);
  return (
    <View style={s.wrap}>
      <Animated.View style={[s.brand, { opacity: logo, transform: [{ scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }]}>
        <Logo h={28} color={C.primary} />
        <T v="caption" c="#727272" style={s.tag}>Rewarding academic commitment</T>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[s.art, { bottom: -artW * BOX_DROP, opacity: art, transform: [{ translateY: art.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] }]}>
        <Image source={ART} style={{ width: artW, height: artW * BOX_RATIO }} resizeMode="cover" accessibilityIgnoresInvertColors />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.fill, alignItems: 'center', overflow: 'hidden' },
  // Design: wordmark top at 376 on a 892 frame ≈ 42%
  brand: { position: 'absolute', top: '42%', alignItems: 'center', gap: 8 },
  tag: { fontFamily: F.r, fontSize: 12, lineHeight: 18 },
  art: { position: 'absolute', bottom: 0, alignItems: 'center' },
});
