import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import {RULES} from '../data';
import { useMoney } from '../sheets';
import { HistType, useStore } from '../store';
import { C, F, naira } from '../theme';
import { Chip, Icon, IconName, T, Tile } from '../ui';

const FILTERS: [string, string][] = [['all', 'All'], ['win', 'Winnings'], ['deposit', 'Deposits'], ['withdraw', 'Withdrawals'], ['loss', 'Losses']];
const LOOK: Record<HistType, [IconName, string, string]> = {
  win: ['gift', C.soft, C.primary], gwin: ['bolt', C.goldSoft, C.gold], deposit: ['plus', C.successSoft, C.success],
  withdraw: ['up', '#F1EFF6', C.ink], loss: ['down', C.dangerSoft, C.danger], refund: ['shield', C.soft, C.primary],
};
const dayLabel = (ts: number) => {
  const d = new Date(ts), t = new Date();
  const diff = Math.floor((new Date(t.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 864e5);
  return diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
};

export default function History({ onBack }: { onBack: () => void }) {
  const { s } = useStore();
  const insets = useSafeAreaInsets();
  const money = useMoney();
  const [f, setF] = useState('all');
  const wonIn = (from: number, to: number) => s.hist.filter((h) => (h.t === 'win' || h.t === 'gwin') && Date.now() - h.ts >= from * 864e5 && Date.now() - h.ts < to * 864e5).reduce((a, h) => a + h.a, 0);
  const won = wonIn(0, 7);
  const prev = wonIn(7, 14);
  const change = prev > 0 ? Math.round(((won - prev) / prev) * 100) : null; // vs the 7 days before
  const list = s.hist.filter((h) => f === 'all' || h.t === f || (f === 'win' && (h.t === 'gwin' || h.t === 'refund')));
  let last = '';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 32 }} showsVerticalScrollIndicator={false}>
      <View style={st.bar}>
        <Pressable onPress={onBack} style={st.back} accessibilityLabel="Back" hitSlop={6}><Icon n="back" c={C.ink} /></Pressable>
        <T v="title" style={{ flex: 1 }}>Wallet History</T>
      </View>
      <LinearGradient colors={[C.night, '#122179']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.sum}>
        <View style={st.decor} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <View>
            <T v="caption" c={C.soft} style={{ opacity: 0.7 }}>Play Wallet</T>
            <T v="display" c={C.white} style={{ fontSize: 24, lineHeight: 32 }}>{naira(s.deposit, 2)}</T>
          </View>
          <View>
            <T v="caption" c={C.soft} style={{ opacity: 0.7 }}>Available to withdraw</T>
            <T v="display" c={C.white} style={{ fontSize: 24, lineHeight: 32 }}>{naira(s.winnings, 2)}</T>
          </View>
        </View>
        <View style={st.box}>
          <View style={{ flex: 1 }}>
            <T v="caption" c={C.soft}>Won · Last 7 days</T>
            <T v="label" c={C.white} style={{ fontSize: 16, lineHeight: 26 }}>{naira(won)}</T>
          </View>
          {change !== null && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }} accessibilityLabel={`${change >= 0 ? 'Up' : 'Down'} ${Math.abs(change)} percent on the week before`}>
              <Trend down={change < 0} />
              <T v="caption" c={C.soft}>{change >= 0 ? '+' : '−'}{Math.abs(change)}%</T>
            </View>
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <Pressable onPress={money.withdraw} disabled={s.winnings < RULES.minWithdraw} accessibilityRole="button"
            style={({ pressed }) => [st.act, st.gold, s.winnings < RULES.minWithdraw && st.goldOff, pressed && { transform: [{ scale: 0.98 }] }]}>
            <T v="label" c={s.winnings < RULES.minWithdraw ? C.gold2 : C.night} style={{ fontSize: 16, lineHeight: 26 }}>↑  Withdraw</T>
          </Pressable>
          <Pressable onPress={() => money.topUp()} accessibilityRole="button" style={({ pressed }) => [st.act, { backgroundColor: 'rgba(255,255,255,0.14)' }, pressed && { transform: [{ scale: 0.98 }] }]}>
            <Icon n="plus" c={C.white} s={18} w={2} /><T v="label" c={C.white} style={{ lineHeight: 24 }}>Top up · {naira(s.deposit)}</T>
          </Pressable>
        </View>
      </LinearGradient>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 16 }}>
        {FILTERS.map(([k, l]) => <Chip key={k} label={l} on={f === k} onPress={() => setF(k)} />)}
      </ScrollView>
      <View style={{ paddingHorizontal: 16 }}>
        {list.length === 0 && (
          <View style={{ alignItems: 'center', padding: 40, gap: 8 }}>
            <Icon n="clock" c={C.ink3} s={36} />
            <T v="body" c={C.ink2} style={{ textAlign: 'center' }}>Nothing here yet.{'\n'}Spin the dial to start earning.</T>
          </View>
        )}
        {list.map((h, i) => {
          const d = dayLabel(h.ts);
          const head = d !== last;
          last = d;
          const [ic, bg, fg] = LOOK[h.t];
          return (
            <View key={h.ts + '-' + i}>
              {head && <T v="caption" c={C.ink2} style={{ fontFamily: F.b, marginTop: 6, marginBottom: 8, marginLeft: 4 }}>{d}</T>}
              <View style={st.item}>
                <Tile n={ic} bg={bg} fg={fg} />
                <View style={{ flex: 1 }}>
                  <T v="bodyStrong">{h.ti}</T>
                  <T v="caption" c={C.ink2}>{h.sub} · {new Date(h.ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T v="label" c={h.a > 0 ? C.success : h.t === 'loss' ? C.danger : C.ink} style={{ fontFamily: F.x, fontSize: 16, lineHeight: 26 }}>{h.a > 0 ? '+' : '−'}{naira(Math.abs(h.a))}</T>
                  {h.st && <T v="caption" c={h.st === 'Completed' ? C.success : C.gold} style={{ fontFamily: F.b }}>{h.st}</T>}
                </View>
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

/** Trending arrow from Figma ("Trending up"); flipped red when the week is down. */
const Trend = ({ down }: { down?: boolean }) => (
  <Svg width={24} height={24} viewBox="0 0 24 24" style={down ? { transform: [{ scaleY: -1 }] } : undefined} accessible={false}>
    <Path d="M23 6L13.5 15.5L8.5 10.5L1 18M23 12V6H17" stroke={down ? C.danger : '#14AE5C'} strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </Svg>
);

const st = StyleSheet.create({
  bar: { height: 64, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8, paddingRight: 16 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  me: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  sum: { marginHorizontal: 16, marginTop: 6, borderRadius: 24, padding: 18, overflow: 'hidden' },
  decor: { position: 'absolute', left: 230, top: 90, width: 180, height: 180, borderRadius: 90, borderWidth: 26, borderColor: 'rgba(255,255,255,0.05)' },
  box: { flexDirection: 'row', marginTop: 12, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 },
  goldOff: { backgroundColor: 'rgba(245,184,61,0.22)', shadowOpacity: 0 },
  gold: { backgroundColor: C.gold, shadowColor: C.gold, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 10 } },
  act: { flex: 1, height: 42, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, marginBottom: 8 },
});
