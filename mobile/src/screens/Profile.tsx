import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { HowItWorks, useMoney } from '../sheets';
import { useNav } from '../nav';
import { useStore } from '../store';
import { PremiumIcon, usePaywall } from '../study/Paywall';
import { C, F, naira } from '../theme';
import { Avatar, Card, Icon, IconName, T, TAB_SPACE, Tile, useSheet, useToast } from '../ui';

const TIERS: [number, string][] = [[0, 'Rookie'], [10000, 'Scholar'], [50000, 'Genius'], [150000, 'Legend']];

/** Profile: the My Profile tab, or a pushed screen with a back arrow. Figma 216:8916. */
export default function Profile({ onBack, asTab }: { onBack?: () => void; asTab?: boolean }) {
  const { s, set, logout } = useStore();
  const insets = useSafeAreaInsets();
  const money = useMoney();
  const sheet = useSheet();
  const toast = useToast();
  const nav = useNav();
  const paywall = usePaywall();
  const L = s.life;
  const acc = Math.round((L.correct / Math.max(1, L.answered)) * 100);
  const [rank, setRank] = useState<{ week: number | null; all: number | null }>({ week: null, all: null });
  useEffect(() => {
    Promise.all([api.leaderboard('week'), api.leaderboard('all')])
      .then(([w, a]) => setRank({ week: w.me?.rank ?? null, all: a.me?.rank ?? null }))
      .catch(() => {});
  }, [s.winnings]);
  let ti = 0;
  TIERS.forEach((t, i) => { if (L.earned >= t[0]) ti = i; });
  const next = TIERS[ti + 1];
  const pct = next ? (L.earned - TIERS[ti][0]) / (next[0] - TIERS[ti][0]) : 1;
  const R = 52, CIRC = 2 * Math.PI * R;

  const Item = ({ n, lead, label, value, danger, onPress, right }: { n: IconName; lead?: React.ReactNode; label: string; value?: string; danger?: boolean; onPress?: () => void; right?: React.ReactNode }) => (
    <Pressable onPress={onPress} style={st.mi} accessibilityRole="button">
      {lead ?? <Icon n={n} c={danger ? C.danger : C.primary} />}
      <T v="bodyStrong" c={danger ? C.danger : C.ink} style={{ flex: 1 }}>{label}</T>
      {value ? <T v="caption" c={C.ink2} style={{ fontSize: 13.5 }}>{value}</T> : null}
      {right ?? (!danger && <Icon n="right" c={C.ink3} />)}
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View style={st.bar}>
        {onBack && !asTab ? <Pressable onPress={onBack} style={st.ib} accessibilityLabel="Back"><Icon n="back" /></Pressable> : <View style={st.ib} />}
        <T v="heading" style={{ flex: 1, textAlign: 'center' }}>Profile</T>
        <Pressable onPress={() => toast('Profile link copied')} style={st.ib} accessibilityLabel="Share profile"><Icon n="share" /></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: asTab ? TAB_SPACE + 24 : insets.bottom + 40, gap: 10 }} showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: 'center', paddingTop: 8, paddingBottom: 12, gap: 6 }}>
          <View style={{ width: 112, height: 122 }}>
            <Svg width={112} height={112} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
              <Circle cx={56} cy={56} r={R} stroke={C.soft} strokeWidth={4} fill="none" />
              <Circle cx={56} cy={56} r={R} stroke={C.primary} strokeWidth={4} fill="none" strokeLinecap="round" strokeDasharray={`${CIRC} ${CIRC}`} strokeDashoffset={CIRC * (1 - pct)} />
            </Svg>
            <Avatar i={s.photo ?? s.avatar} size={96} style={{ position: 'absolute', left: 8, top: 8 }} />
            <View style={st.lv}><T v="label" c={C.night}>Lv {ti + 3}</T></View>
          </View>
          <T v="title" style={{ fontSize: 24, marginTop: 6 }}>{s.name}</T>
          <T v="caption" c={C.ink2}>+234 {s.phone}</T>
          <View style={st.tier}><Icon n="star" c={C.primary} s={16} /><T v="label" c={C.primary}>{TIERS[ti][1]} tier</T></View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={[st.rank, { backgroundColor: C.primary }]}>
            <T v="caption" c={C.soft}>Current Rank</T>
            <T v="display" c={C.white} style={{ fontSize: 28 }}>{rank.week ? `#${rank.week}` : '—'}</T>
            <T v="caption" c="#BFF3DC" style={{ fontFamily: F.b }}>{rank.week ? 'Weekly rank' : 'Win a spin to rank'}</T>
          </View>
          <Pressable onPress={() => nav.push({ name: 'board' })} style={({ pressed }) => [st.rank, st.rankLink, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityLabel={`All-time rank ${rank.all ? `number ${rank.all}` : 'not ranked yet'}. Open leaderboard`}>
            <View>
              <T v="caption" c={C.ink2}>All-time rank</T>
              <T v="display" style={{ fontSize: 28 }}>{rank.all ? `#${rank.all}` : '—'}</T>
              <T v="caption" c={C.ink2} style={{ fontFamily: F.b }}>All-time winnings</T>
            </View>
            <Icon n="chevBig" c={C.ink} s={16} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {([['wallet', C.successSoft, C.success, naira(L.earned), 'Total earned', () => nav.push({ name: 'history' })], ['flame', C.goldSoft, C.gold, String(L.best), 'Best streak'], ['target', C.soft, C.primary, acc + '%', 'Accuracy'], ['bolt', C.dangerSoft, C.danger, String(L.gwins), 'Genius wins']] as [IconName, string, string, string, string, (() => void)?][]).map(([n, bg, fg, v, l, go]) => {
            const body = (
              <>
                <Tile n={n} bg={bg} fg={fg} size={38} r={12} />
                <View style={{ flex: 1 }}><T v="heading" style={{ fontFamily: F.x }}>{v}</T><T v="caption" c={C.ink2}>{l}</T></View>
                {go && <Icon n="chevBig" c={C.ink} s={16} />}
              </>
            );
            return go ? (
              <Pressable key={l} onPress={go} style={({ pressed }) => [st.stat, st.statCard, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityLabel={`${l} ${v}. Open wallet history`}>{body}</Pressable>
            ) : (
              <Card key={l} style={st.stat}>{body}</Card>
            );
          })}
        </View>
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="bodyStrong">{next ? `Next: ${next[1]} tier` : 'Top tier reached'}</T>
            {next && <T v="caption" c={C.ink2}>{naira(next[0] - L.earned)} to go</T>}
          </View>
          <View style={st.track}><View style={[st.fill, { width: `${Math.round(pct * 100)}%` }]} /></View>
          <T v="caption" c={C.ink2}>{L.correct} of {L.answered} questions answered correctly</T>
        </Card>
        {s.acad && (
          <>
            <T v="caption" c={C.ink2} style={st.sec}>Studies</T>
            <View style={st.menu}>
              <Item n="school" label={s.acad.uni.replace(/\s*\(.*\)$/, '')} value="" onPress={() => nav.push({ name: 'courses' })} />
              <Item n="book" label={`${s.acad.dept} · ${s.acad.level} Level`} value={`${s.acad.courses.length} courses`} onPress={() => nav.push({ name: 'courses' })} />
              <Item n="sparkle" lead={<PremiumIcon s={20} />} label="Pro plan" value={s.pro ? 'Active' : `${s.freeUploads} free upload`} onPress={() => (s.pro ? toast('Pro is active') : paywall())} />
            </View>
          </>
        )}
        <T v="caption" c={C.ink2} style={st.sec}>Wallet</T>
        <View style={st.menu}>
          <Item n="wallet" label="Reward balance" value={naira(s.winnings, 2)} onPress={money.withdraw} />
          <Item n="bolt" label="Play wallet" value={naira(s.deposit, 2)} onPress={() => money.topUp()} />
          <Item n="bank" label="Payout account" value={s.bank ? `${s.bank.bank} ••${s.bank.last4}` : 'Add'} onPress={money.payoutAccount} />
        </View>
        <T v="caption" c={C.ink2} style={st.sec}>Settings</T>
        <View style={st.menu}>
          <Item n="bell" label="Spin reminders" onPress={() => set((p) => ({ ...p, notif: !p.notif }))}
            right={<View style={[st.tg, !s.notif && { backgroundColor: '#D3CEE0' }]} accessibilityRole="switch" accessibilityState={{ checked: s.notif }}><View style={[st.knob, { left: s.notif ? 21 : 3 }]} /></View>} />
          <Item n="shield" label="Security & PIN" onPress={() => toast('Security & PIN — coming soon')} />
          <Item n="help" label="How it works" onPress={() => sheet.open(<HowItWorks onDone={sheet.close} />)} />
          <Item n="logout" label="Log out" danger onPress={() => { onBack?.(); logout().catch(() => toast('Couldn’t log out — check your connection')); }} />
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  ib: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  lv: { position: 'absolute', bottom: 0, alignSelf: 'center', backgroundColor: C.gold, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, borderWidth: 3, borderColor: C.bg },
  tier: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.soft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginTop: 4 },
  rank: { flex: 1, borderRadius: 18, padding: 14, paddingHorizontal: 16 },
  rankLink: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statCard: { backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.line },
  stat: { width: '48.5%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  track: { height: 10, borderRadius: 5, backgroundColor: C.soft, overflow: 'hidden', marginTop: 10, marginBottom: 6 },
  fill: { height: '100%', borderRadius: 5, backgroundColor: C.primary },
  sec: { fontFamily: F.b, fontSize: 13, marginTop: 12, marginLeft: 4 },
  menu: { backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  mi: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 16, borderBottomWidth: 1, borderColor: C.line },
  tg: { width: 46, height: 28, borderRadius: 14, backgroundColor: C.primary },
  knob: { position: 'absolute', top: 3, width: 22, height: 22, borderRadius: 11, backgroundColor: C.white },
});
