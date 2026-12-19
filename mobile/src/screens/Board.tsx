import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G, Path } from 'react-native-svg';
import { api, BoardRow } from '../api';
import { Player } from '../data';
import { useStore } from '../store';
import { C, F, naira } from '../theme';
import { Avatar, Icon, T } from '../ui';

type Period = 'today' | 'week' | 'all';
const RESET: Record<Period, string> = { today: 'Resets at midnight', week: 'Last 7 days', all: 'All-time winnings' };
const RING: Record<number, [string, string, ...string[]]> = { 1: ['#FFF2B8', C.gold, '#B97A0C'], 2: ['#F2F2F7', '#9EA3B5'], 3: ['#FFD2B0', '#C4743F'] };

export default function Board({ onBack }: { onBack: () => void }) {
  const { s } = useStore();
  const insets = useSafeAreaInsets();
  const [per, setPer] = useState<Period>('week');
  const [data, setData] = useState<Record<Period, { rows: BoardRow[]; me: { rank: number; v: number } | null } | undefined>>({ today: undefined, week: undefined, all: undefined });
  const [err, setErr] = useState(false);
  useEffect(() => {
    let live = true;
    setErr(false);
    api.leaderboard(per).then((d) => live && setData((x) => ({ ...x, [per]: d }))).catch(() => live && setErr(true));
    return () => { live = false; };
  }, [per, s.winnings]);
  const cur = data[per];
  const meVal = cur?.me?.v ?? 0;
  const meRank = cur?.me?.rank ?? null;
  const rows: Player[] = (cur?.rows ?? []).map((r) => ({ name: r.name, av: r.me ? s.photo ?? s.avatar : r.av, v: r.v, acc: r.acc, me: r.me }));
  const podium = [rows[1], rows[0], rows[2]];
  const ahead = meRank && meRank > 1 && meRank <= rows.length ? rows[meRank - 2] : null;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 110 }} showsVerticalScrollIndicator={false}>
        <View style={st.hero}>
          <LinearGradient colors={['#6A46EE', C.primary, '#2B1580']} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />
          <Svg width="100%" height="100%" viewBox="0 0 412 460" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
            <G fill="#fff" fillOpacity={0.05}>
              {Array.from({ length: 20 }, (_, i) => {
                const a1 = (i * 18 * Math.PI) / 180, a2 = ((i * 18 + 6) * Math.PI) / 180, cx = 206, cy = 300, R = 600;
                return <Path key={i} d={`M${cx} ${cy}L${cx + R * Math.cos(a1)} ${cy + R * Math.sin(a1)}L${cx + R * Math.cos(a2)} ${cy + R * Math.sin(a2)}Z`} />;
              })}
            </G>
          </Svg>
          <View style={{ paddingTop: insets.top }}>
            <View style={st.bar}>
              <Pressable onPress={onBack} style={st.back} accessibilityLabel="Back" hitSlop={6}><Icon n="back" c={C.white} /></Pressable>
              <T v="title" c={C.white} style={{ flex: 1 }}>Leaderboard</T>
            </View>
            <View style={st.seg} accessibilityRole="tablist">
              {(['today', 'week', 'all'] as Period[]).map((p) => (
                <Pressable key={p} onPress={() => setPer(p)} style={[st.segBtn, per === p && st.segOn]} accessibilityRole="tab" accessibilityState={{ selected: per === p }}>
                  <T v="label" c={per === p ? C.primary : '#E5DCFF'} style={per === p ? undefined : { fontFamily: F.s }}>{p === 'today' ? 'Today' : p === 'week' ? 'This week' : 'All time'}</T>
                </Pressable>
              ))}
            </View>
            <View style={st.reset}><Icon n="clock" c="#D9CEFF" s={15} /><T v="caption" c="#D9CEFF" style={{ fontSize: 12.5 }}>{RESET[per]}</T></View>
            <View style={st.podium}>
              {podium.map((p, k) => {
                const rank = [2, 1, 3][k];
                const size = rank === 1 ? 92 : 70;
                if (!p) {
                  return (
                    <View key={'empty' + rank} style={{ flex: rank === 1 ? 1.15 : 1, alignItems: 'center' }}>
                      <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.3)', marginBottom: 10 }} />
                      <T v="bodyStrong" c="rgba(255,255,255,0.6)" style={{ marginTop: 8 }}>Open</T>
                      <T v="label" c="rgba(255,255,255,0.4)">{naira(0)}</T>
                      <LinearGradient colors={['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.02)']} style={[st.step, { height: rank === 1 ? 74 : rank === 2 ? 52 : 38 }]}>
                        <T v="title" c="rgba(255,255,255,0.25)" style={{ fontSize: 28 }}>{rank}</T>
                      </LinearGradient>
                    </View>
                  );
                }
                return (
                  <View key={p.name + rank} style={{ flex: rank === 1 ? 1.15 : 1, alignItems: 'center' }}>
                    <View style={{ width: size, height: size + 10 }}>
                      {rank === 1 && <View style={st.crown}><Icon n="crown" c="#B97A0C" fill={C.gold} s={30} w={1.2} /></View>}
                      <LinearGradient colors={RING[rank]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ width: size, height: size, borderRadius: size / 2, padding: 3 }, rank === 1 && st.goldGlow]}>
                        <View style={{ flex: 1, borderRadius: size, backgroundColor: '#2B1580', padding: 3 }}>
                          <Avatar i={p.av} name={p.name} size={size - 12} />
                        </View>
                      </LinearGradient>
                      <LinearGradient colors={['#fff', RING[rank][RING[rank].length - 1]]} style={st.rk}><T v="label" c={C.night}>{rank}</T></LinearGradient>
                    </View>
                    <T v="bodyStrong" c={C.white} numberOfLines={1} style={{ marginTop: 8 }}>{p.me ? 'You' : p.name.split(' ')[0]}</T>
                    <T v="label" c={C.gold2}>{naira(p.v)}</T>
                    <LinearGradient colors={[`rgba(255,255,255,${rank === 1 ? 0.25 : 0.18})`, 'rgba(255,255,255,0.03)']} style={[st.step, { height: rank === 1 ? 74 : rank === 2 ? 52 : 38 }]}>
                      <T v="title" c="rgba(255,255,255,0.35)" style={{ fontSize: 28 }}>{rank}</T>
                    </LinearGradient>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
        <View style={{ padding: 20, gap: 8 }}>
          {rows.slice(3, 50).map((p, i) => <Row key={p.name + i} p={p} rank={(cur?.rows[i + 3]?.rank) ?? i + 4} />)}
          <T v="caption" c={err ? C.danger : C.ink3} style={{ textAlign: 'center', marginTop: 8 }}>
            {err ? 'Couldn’t load the leaderboard. Check your connection.' : !cur ? 'Loading…' : rows.length === 0 ? 'No winners yet for this period. Win a spin to take the top spot.' : 'Ranked by winnings from spins and Genius rounds.'}
          </T>
        </View>
      </ScrollView>
      <View style={[st.pinned, { bottom: Math.max(insets.bottom, 12) + 8 }]}>
        <T v="label" c={C.soft} style={{ width: 34, textAlign: 'center' }}>{meRank ? `#${meRank}` : '—'}</T>
        <Avatar i={s.photo ?? s.avatar} size={42} />
        <View style={{ flex: 1 }}>
          <T v="bodyStrong" c={C.white}>You · {s.name.split(' ')[0]}</T>
          <T v="caption" c={C.soft}>{!meRank ? 'Win a spin to get on the board' : meRank <= 3 ? 'On the podium!' : ahead ? `${naira(ahead.v - meVal + 1)} to pass #${meRank - 1}` : ''}</T>
        </View>
        <T v="label" c={C.gold} style={{ fontFamily: F.x, fontSize: 15 }}>{naira(meVal)}</T>
      </View>
    </View>
  );
}

function Row({ p, rank }: { p: Player; rank: number }) {
  return (
    <View style={[st.row, p.me && { borderColor: C.primary, backgroundColor: C.soft }]}>
      <T v="label" c={C.ink2} style={{ width: 24, textAlign: 'center' }}>{rank}</T>
      <Avatar i={p.av} name={p.name} size={42} />
      <View style={{ flex: 1 }}>
        <T v="bodyStrong" numberOfLines={1}>{p.me ? 'You' : p.name}</T>
        <T v="caption" c={C.ink2}>
          {p.acc}% accuracy
        </T>
      </View>
      <T v="label" style={{ fontFamily: F.x, fontSize: 15 }}>{naira(p.v)}</T>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' },
  bar: { height: 64, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8, paddingRight: 16 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  me: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  seg: { flexDirection: 'row', marginHorizontal: 20, marginTop: 4, padding: 4, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)' },
  segBtn: { flex: 1, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.white, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 6 } },
  reset: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12 },
  podium: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 20, paddingTop: 34, gap: 0 },
  crown: { position: 'absolute', top: -26, left: '50%', marginLeft: -15, zIndex: 2 },
  goldGlow: { shadowColor: C.gold, shadowOpacity: 0.6, shadowRadius: 20, shadowOffset: { width: 0, height: 10 } },
  rk: { position: 'absolute', bottom: 0, left: '50%', marginLeft: -13, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#2B1580' },
  step: { width: '100%', marginTop: 10, borderTopLeftRadius: 14, borderTopRightRadius: 14, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, paddingHorizontal: 12, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  pinned: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, paddingHorizontal: 12, borderRadius: 16, backgroundColor: C.night, shadowColor: C.night, shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 14 }, elevation: 10 },
});
