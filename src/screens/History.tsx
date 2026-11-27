import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {RULES} from '../data';
import { useMoney } from '../sheets';
import { HistType, useStore } from '../store';
import { C, F, naira } from '../theme';
import { Avatar, Chip, Icon, IconName, T, TAB_SPACE, Tile } from '../ui';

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

export default function History({ onProfile }: { onProfile: () => void }) {
  const { s } = useStore();
  const insets = useSafeAreaInsets();
  const money = useMoney();
  const [f, setF] = useState('all');
  const month = s.hist.filter((h) => Date.now() - h.ts < 30 * 864e5);
  const won = month.filter((h) => h.t === 'win' || h.t === 'gwin').reduce((a, h) => a + h.a, 0);
  const lost = month.filter((h) => h.t === 'loss').reduce((a, h) => a - h.a, 0);
  const list = s.hist.filter((h) => f === 'all' || h.t === f || (f === 'win' && (h.t === 'gwin' || h.t === 'refund')));
  let last = '';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top, paddingBottom: TAB_SPACE + 20 }} showsVerticalScrollIndicator={false}>
      <View style={st.bar}>
        <T v="title" style={{ flex: 1 }}>History</T>
        <Pressable onPress={onProfile} accessibilityLabel="Profile" style={st.me}><Avatar i={s.photo ?? s.avatar} size={42} /></Pressable>
      </View>
      <LinearGradient colors={[C.night, '#2C1677']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.sum}>
        <View style={st.decor} />
        <T v="caption" c={C.soft}>Available to withdraw</T>
        <T v="display" c={C.white} style={{ marginTop: 2, marginBottom: 12 }}>{naira(s.winnings, 2)}</T>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {[['Won · 30 days', won], ['Lost · 30 days', lost]].map(([l, v]) => (
            <View key={l as string} style={st.box}><T v="caption" c={C.soft}>{l}</T><T v="heading" c={C.white} style={{ fontFamily: F.x }}>{naira(v as number)}</T></View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <Pressable onPress={money.withdraw} disabled={s.winnings < RULES.minWithdraw} style={[st.act, { backgroundColor: C.gold, opacity: s.winnings < RULES.minWithdraw ? 0.45 : 1 }]}>
            <Icon n="up" c={C.night} s={18} w={2} /><T v="label" c={C.night}>Withdraw</T>
          </Pressable>
          <Pressable onPress={() => money.topUp()} style={[st.act, { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
            <Icon n="plus" c={C.white} s={18} w={2} /><T v="label" c={C.white}>Top up · {naira(s.deposit)}</T>
          </Pressable>
        </View>
      </LinearGradient>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingVertical: 14 }}>
        {FILTERS.map(([k, l]) => <Chip key={k} label={l} on={f === k} onPress={() => setF(k)} />)}
      </ScrollView>
      <View style={{ paddingHorizontal: 20 }}>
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
              {head && <T v="caption" c={C.ink2} style={{ fontFamily: F.b, fontSize: 12.5, marginTop: 6, marginBottom: 8, marginLeft: 4 }}>{d}</T>}
              <View style={st.item}>
                <Tile n={ic} bg={bg} fg={fg} />
                <View style={{ flex: 1 }}>
                  <T v="bodyStrong">{h.ti}</T>
                  <T v="caption" c={C.ink2}>{h.sub} · {new Date(h.ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T v="label" c={h.a > 0 ? C.success : h.t === 'loss' ? C.danger : C.ink} style={{ fontFamily: F.x, fontSize: 15 }}>{h.a > 0 ? '+' : '−'}{naira(Math.abs(h.a))}</T>
                  {h.st && <T v="caption" c={h.st === 'Completed' ? C.success : '#C4840F'} style={{ fontFamily: F.b, fontSize: 11.5 }}>{h.st}</T>}
                </View>
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  bar: { height: 64, flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 16 },
  me: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  sum: { marginHorizontal: 20, marginTop: 4, borderRadius: 24, padding: 18, overflow: 'hidden' },
  decor: { position: 'absolute', right: -40, bottom: -60, width: 180, height: 180, borderRadius: 90, borderWidth: 26, borderColor: 'rgba(255,255,255,0.05)' },
  box: { flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 },
  act: { flex: 1, height: 42, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, marginBottom: 8 },
});
