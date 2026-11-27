import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import { C, F } from './theme';

const STEP = 12; // 30 numbers × 12°

export type DialHandle = { spinTo: (index: number, ms: number) => Promise<void> };

type Props = {
  genius?: boolean;
  onSwipeSpin: () => void;
  disabled?: boolean;
  dialRef: React.MutableRefObject<DialHandle | null>;
  onGeometry?: (g: { cy: number; px: number }) => void;
  onDrag?: (dy: number) => void; // live drag distance (px, downward positive)
  onDragCancel?: () => void; // released without enough travel to spin
  onTick?: () => void; // a new number crossed the pointer (spin or drag)
};

// A large numbered ring whose centre sits off the left edge; the selected number lands on the pointer at the right.
export default function Dial({ genius, onSwipeSpin, disabled, dialRef, onGeometry, onDrag, onDragCancel, onTick }: Props) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const rot = useRef(new Animated.Value(-2 * STEP)).current;
  const cur = useRef(-2 * STEP);
  const [sel, setSel] = useState(2);
  const lastIdx = useRef(2);
  const tickRef = useRef(onTick);
  tickRef.current = onTick;

  useEffect(() => {
    const id = rot.addListener(({ value }) => {
      cur.current = value;
      const i = ((Math.round(-value / STEP) % 30) + 30) % 30;
      if (i !== lastIdx.current) {
        lastIdx.current = i;
        tickRef.current?.();
      }
      setSel((p) => (p === i ? p : i));
    });
    return () => rot.removeListener(id);
  }, [rot]);

  dialRef.current = {
    spinTo: (index, ms) =>
      new Promise((resolve) => {
        let target = -index * STEP;
        while (target < cur.current + 360 * (ms > 800 ? 4 : 1)) target += 360;
        Animated.timing(rot, { toValue: target, duration: ms, easing: Easing.out(Easing.poly(4)), useNativeDriver: false }).start(() => {
          const norm = ((target % 360) + 360) % 360;
          rot.setValue(norm);
          resolve();
        });
      }),
  };

  const geo = useMemo(() => {
    const { w, h } = box;
    const R = Math.max(300, h * 0.6);
    const cx = w * 0.47 - R;
    const cy = h / 2;
    const S = 2 * (R + 90);
    return { R, cx, cy, S };
  }, [box]);

  useEffect(() => {
    if (box.w) onGeometry?.({ cy: geo.cy, px: geo.cx + geo.R });
  }, [box, geo, onGeometry]);

  const dragStart = useRef(0);
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => !disabled && Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderGrant: () => {
          rot.stopAnimation();
          dragStart.current = cur.current;
        },
        onPanResponderMove: (_, g) => {
          rot.setValue(dragStart.current + g.dy * 0.22);
          onDrag?.(g.dy);
        },
        onPanResponderRelease: (_, g) => {
          if (g.dy > 50) onSwipeSpin();
          else {
            onDragCancel?.();
            Animated.timing(rot, { toValue: Math.round(cur.current / STEP) * STEP, duration: 220, useNativeDriver: false }).start();
          }
        },
        onPanResponderTerminate: () => onDragCancel?.(),
      }),
    [disabled, onSwipeSpin, onDrag, onDragCancel, rot],
  );

  const ink = genius ? '#FFFFFF' : C.ink;
  const fade = genius ? C.night : C.bg;
  const { R, cx, cy, S } = geo;
  const c = S / 2;

  return (
    <View style={StyleSheet.absoluteFill} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} {...pan.panHandlers}>
      {box.w > 0 && (
        <>
          <Animated.View
            style={{
              position: 'absolute', width: S, height: S, left: cx - c, top: cy - c,
              transform: [{ rotate: rot.interpolate({ inputRange: [-3600, 3600], outputRange: ['-3600deg', '3600deg'] }) }],
            }}
          >
            <Svg width={S} height={S}>
              <Circle cx={c} cy={c} r={R + 60} stroke={ink} strokeOpacity={0.05} fill="none" />
              <Circle cx={c} cy={c} r={R - 26} stroke={ink} strokeOpacity={0.06} strokeWidth={18} fill="none" />
              <Circle cx={c} cy={c} r={R} stroke={ink} strokeOpacity={0.28} strokeWidth={1.2} fill="none" />
              <G stroke={ink} strokeOpacity={0.18}>
                {Array.from({ length: 120 }, (_, k) => {
                  const a = (k * 3 * Math.PI) / 180;
                  const l = k % 4 ? 4 : 12;
                  return <Line key={k} x1={c + (R - 8) * Math.cos(a)} y1={c + (R - 8) * Math.sin(a)} x2={c + (R - l) * Math.cos(a)} y2={c + (R - l) * Math.sin(a)} />;
                })}
              </G>
              {Array.from({ length: 30 }, (_, i) => {
                const deg = i * STEP;
                const a = (deg * Math.PI) / 180;
                const x = c + (R + 48) * Math.cos(a);
                const y = c + (R + 48) * Math.sin(a);
                const d = Math.min(Math.abs(i - sel), 30 - Math.abs(i - sel));
                const on = i === sel;
                return (
                  <G key={i}>
                    <Circle cx={c + R * Math.cos(a)} cy={c + R * Math.sin(a)} r={3} fill={ink} fillOpacity={0.35} />
                    <SvgText
                      x={x} y={y + 14} fontSize={40} fontFamily={F.x} fontWeight="800" textAnchor="middle"
                      fill={on ? (genius ? C.gold : C.primary) : genius ? '#FFFFFF' : '#B9B3C8'}
                      fillOpacity={on ? 1 : Math.max(0.12, (1 - (d * STEP) / 75) * (genius ? 0.35 : 0.7))}
                      transform={`rotate(${deg} ${x} ${y})`}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </SvgText>
                  </G>
                );
              })}
            </Svg>
          </Animated.View>
          <Svg width={80} height={80} style={{ position: 'absolute', left: cx + R - 40, top: cy - 40 }} pointerEvents="none">
            <Defs>
              <RadialGradient id="glow">
                <Stop offset="0" stopColor={genius ? C.gold : C.primary} stopOpacity={0.4} />
                <Stop offset="1" stopColor={genius ? C.gold : C.primary} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={40} cy={40} r={36} fill="url(#glow)" />
            <Circle cx={40} cy={40} r={7} fill={genius ? C.gold : C.primary} stroke="#fff" strokeWidth={3} />
          </Svg>
          <LinearGradient pointerEvents="none" colors={[fade, fade + '00']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: box.h * 0.16 }} />
          <LinearGradient pointerEvents="none" colors={[fade + '00', fade]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: box.h * 0.16 }} />
        </>
      )}
    </View>
  );
}
