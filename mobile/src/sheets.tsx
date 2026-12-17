import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, TextInput, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { api, friendly } from './api';
import { haptic, play } from './sound';
import { CAT_SUB, CATS, RULES } from './data';
import { useStore } from './store';
import { C, F, naira, TY } from './theme';
import { Btn, Card, Chip, Gap, Icon, IconName, Input, Medal, T, Tile, useInterval, useSheet, useToast } from './ui';

export const tap = (kind: 'ok' | 'bad' | 'light' = 'light') => {
  if (kind === 'ok') haptic.win();
  else if (kind === 'bad') haptic.lose();
  else haptic.tap();
};

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// ---------- Question ----------
function Timer({ left, prog }: { left: number; prog: Animated.Value }) {
  const r = 24, Cc = 2 * Math.PI * r, red = left <= 2;
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (left > 2 || left <= 0) return;
    pulse.setValue(1.14);
    Animated.spring(pulse, { toValue: 1, friction: 4, useNativeDriver: true }).start();
  }, [left, pulse]);
  return (
    <Animated.View style={{ width: 58, height: 58, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pulse }] }} accessibilityLabel={`${left} seconds left`} accessibilityLiveRegion="polite">
      <Svg width={58} height={58} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={29} cy={29} r={r} stroke={red ? C.dangerSoft : C.soft} strokeWidth={5} fill={red ? C.dangerSoft : 'none'} />
        <AnimatedCircle cx={29} cy={29} r={r} stroke={red ? C.danger : C.primary} strokeWidth={5} fill="none" strokeLinecap="round"
          strokeDasharray={`${Cc} ${Cc}`} strokeDashoffset={prog.interpolate({ inputRange: [0, 1], outputRange: [Cc, 0] })} />
      </Svg>
      <T v="title" c={red ? C.danger : C.ink} style={{ fontSize: 20, lineHeight: 24 }}>{Math.max(0, left)}</T>
    </Animated.View>
  );
}

export type ShownQ = { q: string; o: string[]; cat: string };
export type Verdict = { correct: boolean; answer_index: number; answer_text: string; timed_out: boolean };

/** One timed question. The right answer comes from the server after the student picks. */
export function QuestionSheet({ num, q, genius, step, onAnswer, onDone }: {
  num: number; q: ShownQ; genius?: boolean; step?: number;
  onAnswer: (choice: number | null) => Promise<Verdict>;
  onDone: (v: Verdict | null) => void;
}) {
  const [left, setLeft] = useState(RULES.qTime);
  const [pick, setPick] = useState<number | null>(null);
  const [v, setV] = useState<Verdict | null>(null);
  const [failed, setFailed] = useState(false);
  const done = pick !== null;
  const doneRef = useRef(false);
  const prog = useRef(new Animated.Value(1)).current; // 1 → 0 over the countdown
  useEffect(() => {
    Animated.timing(prog, { toValue: 0, duration: RULES.qTime * 1000, easing: Easing.linear, useNativeDriver: false }).start();
  }, [prog]);
  const finish = async (p: number) => {
    if (doneRef.current) return;
    doneRef.current = true;
    prog.stopAnimation();
    setPick(p);
    try {
      const r = await onAnswer(p < 0 ? null : p);
      setV(r);
      play(r.correct ? 'win' : 'lose');
      tap(r.correct ? 'ok' : 'bad');
      setTimeout(() => onDone(r), 1100);
    } catch {
      setFailed(true);
      haptic.warn();
      setTimeout(() => onDone(null), 1600);
    }
  };
  useInterval(() => {
    if (doneRef.current) return;
    const n = left - 1;
    setLeft(n);
    if (n <= 0) { haptic.warn(); finish(-1); return; }
    play(n === 1 ? 'beepLast' : 'beep');
    haptic.tap();
  }, done ? null : 1000);
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: genius ? C.night : C.primary, alignItems: 'center', justifyContent: 'center' }}>
          <T v="title" c={genius ? C.gold : C.white}>{String(num + 1).padStart(2, '0')}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T v="caption" c={C.ink2} style={{ fontSize: 13 }}>{genius ? `Genius · question ${step} of 3 · ${RULES.qTime}s` : `${q.cat} · ${naira(RULES.perWin)} · ${RULES.qTime}s to answer`}</T>
          <T v="bodyStrong">{genius ? `Get all 3 right to win ${naira(RULES.geniusWin)}` : 'Answer correctly to earn'}</T>
        </View>
        <Timer left={left} prog={prog} />
      </View>
      <T style={{ fontFamily: F.b, fontSize: 21, lineHeight: 27, marginBottom: 18 }}>{q.q}</T>
      <View style={{ gap: 10 }}>
        {q.o.map((o, i) => {
          const good = !!v && i === v.answer_index, bad = !!v && i === pick && i !== v.answer_index, waiting = done && !v && i === pick;
          return (
            <Pressable key={i} disabled={done} onPress={() => finish(i)} accessibilityRole="button" accessibilityState={{ selected: i === pick, disabled: done }}
              style={({ pressed }) => ({
                minHeight: 56, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12,
                borderColor: good ? C.success : bad ? C.danger : waiting || pressed ? C.primary : C.line,
                backgroundColor: good ? C.successSoft : bad ? C.dangerSoft : waiting ? C.soft : C.surface,
              })}>
              <View style={{ width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: good ? C.success : bad ? C.danger : waiting ? C.primary : C.soft }}>
                <T v="label" c={good || bad || waiting ? C.white : C.primary}>{'ABCD'[i]}</T>
              </View>
              <T v="bodyStrong" style={{ fontSize: 16, flex: 1 }}>{o}</T>
            </Pressable>
          );
        })}
      </View>
      {done && !v && !failed && <T v="caption" c={C.ink2} style={{ textAlign: 'center', marginTop: 12 }}>Checking your answer…</T>}
      {failed && <T v="bodyStrong" c={C.danger} style={{ textAlign: 'center', marginTop: 12 }}>No connection — we couldn’t check that answer.</T>}
      {v && !v.correct && (
        <T v="bodyStrong" c={C.danger} style={{ textAlign: 'center', marginTop: 12 }}>
          {v.timed_out ? "Time's up." : 'Incorrect.'} The answer was {v.answer_text}.
        </T>
      )}
    </View>
  );
}

// ---------- Generic result ----------
export function Result({ medal, title, sub, children }: { medal: React.ReactNode; title: string; sub: string; children?: React.ReactNode }) {
  return (
    <View style={{ paddingTop: 4 }}>
      {medal}
      <Gap h={16} />
      <T v="title" style={{ fontSize: 26, lineHeight: 32, textAlign: 'center' }}>{title}</T>
      <Gap h={6} />
      <T v="body" c={C.ink2} style={{ textAlign: 'center' }}>{sub}</T>
      {children}
    </View>
  );
}

// ---------- Money ----------
const BANKS = ['Access Bank', 'GTBank', 'First Bank', 'UBA', 'Zenith Bank', 'Fidelity Bank', 'Union Bank', 'Stanbic IBTC', 'Sterling Bank', 'Wema Bank', 'Ecobank', 'FCMB', 'Kuda', 'OPay', 'Moniepoint', 'PalmPay'];

export function useMoney() {
  const { s, set, sync } = useStore();
  const sheet = useSheet();
  const toast = useToast();

  function AddBankBody({ then }: { then?: () => void }) {
    const [bank, setBank] = useState(s.bank?.bank ?? '');
    const [num, setNum] = useState('');
    const [name, setName] = useState(s.name);
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const ok = bank.length > 1 && /^\d{10}$/.test(num) && name.trim().length >= 3;
    const save = async () => {
      if (!ok) return setErr(!bank ? 'Choose your bank.' : num.length !== 10 ? 'Account numbers are 10 digits.' : 'Enter the name on the account.');
      setBusy(true);
      try {
        await api.addBank(bank, num, name.trim());
        await sync();
        tap('ok');
        toast(`${bank} ••${num.slice(-4)} saved for payouts`);
        if (then) then(); else sheet.close();
      } catch (e) {
        setErr(friendly(e));
      } finally {
        setBusy(false);
      }
    };
    return (
      <View>
        <T v="title">Payout account</T>
        <T v="body" c={C.ink2} style={{ marginTop: 4, marginBottom: 14 }}>Withdrawals are paid into this account. Use one in your own name.</T>
        <T v="label" style={{ marginBottom: 8 }}>Bank</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {BANKS.map((b) => <Chip key={b} label={b} on={bank === b} onPress={() => { setBank(b); setErr(''); }} />)}
        </View>
        <View style={{ gap: 12 }}>
          <Input left="bank" value={num} onChangeText={(t: string) => { setNum(t.replace(/\D/g, '').slice(0, 10)); setErr(''); }} placeholder="10-digit account number" keyboardType="number-pad" accessibilityLabel="Account number" />
          <Input left="user" value={name} onChangeText={(t: string) => { setName(t.slice(0, 60)); setErr(''); }} placeholder="Name on the account" autoCapitalize="words" accessibilityLabel="Account name" />
        </View>
        <T v="caption" c={C.danger} style={{ minHeight: 18, marginVertical: 8, fontSize: 13 }}>{err}</T>
        <Btn label="Save account" loading={busy} disabled={!ok} onPress={save} />
        <T v="caption" c={C.ink2} style={{ textAlign: 'center', marginTop: 12 }}>We keep only the last 4 digits on file.</T>
      </View>
    );
  }

  function WithdrawBody() {
    const { s: live } = useStore();
    const [val, setVal] = useState(String(live.winnings));
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const bank = live.bank;
    const submit = async () => {
      const a = Math.floor(Number(val.replace(/\D/g, '')));
      if (!a || a < RULES.minWithdraw) return setErr(`Enter at least ${naira(RULES.minWithdraw)}.`);
      if (a > live.winnings) return setErr(`You only have ${naira(live.winnings, 2)} available.`);
      if (!bank) return sheet.open(<AddBankBody then={() => sheet.open(<WithdrawBody />)} />);
      setBusy(true);
      try {
        const r = await api.withdraw(a);
        set((p) => ({ ...p, winnings: Number(r.available_balance), deposit: Number(r.play_balance) }));
        sync().catch(() => {});
        tap('ok');
        sheet.open(
          <Result medal={<Medal kind="ok" icon="check" />} title={`${naira(a)} is on its way`} sub={`Requested to ${bank.bank} ••${bank.last4}. Track it in History.`}>
            <Gap h={18} />
            <Btn label="Done" onPress={sheet.close} />
          </Result>,
        );
      } catch (e) {
        setErr(friendly(e));
        setBusy(false);
      }
    };
    const quick: [string, number][] = [['₦1,000', 1000], ['₦2,000', 2000], ['Max', live.winnings]];
    return (
      <View>
        <T v="title">Withdraw reward</T>
        <T v="body" c={C.ink2} style={{ marginTop: 4, marginBottom: 16 }}>Paid from Available to withdraw into your payout account.</T>
        <Card style={{ borderColor: C.primary, borderWidth: 1.5 }}>
          <T v="caption" c={C.ink2}>Amount</T>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T style={{ ...TY.display, fontSize: 34, lineHeight: 42 }}>₦</T>
            <TextInput value={val} onChangeText={(t) => { setVal(t.replace(/\D/g, '')); setErr(''); }} keyboardType="number-pad" accessibilityLabel="Amount in naira"
              style={{ ...TY.display, fontSize: 34, lineHeight: 42, color: C.ink, flex: 1, padding: 0 }} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
            {quick.map(([l, v]) => <Chip key={l} label={l} on={Number(val) === v} onPress={() => setVal(String(v))} />)}
          </View>
        </Card>
        <Pressable onPress={() => sheet.open(<AddBankBody then={() => sheet.open(<WithdrawBody />)} />)} accessibilityRole="button" accessibilityLabel={bank ? 'Change payout account' : 'Add payout account'}>
          <Card style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Tile n="bank" bg={C.goldSoft} fg={C.gold} size={44} />
            <View style={{ flex: 1 }}>
              <T v="bodyStrong">{bank ? `${bank.bank} •••• ${bank.last4}` : 'No payout account yet'}</T>
              <T v="caption" c={C.ink2} style={{ fontSize: 13 }}>{bank ? bank.name : 'Add the account to pay into'}</T>
            </View>
            <T v="label" c={C.primary}>{bank ? 'Change' : 'Add'}</T>
          </Card>
        </Pressable>
        <T v="caption" c={C.danger} style={{ minHeight: 18, marginVertical: 8, fontSize: 13 }}>{err}</T>
        <Btn label={bank ? 'Request withdrawal' : 'Add payout account'} loading={busy} onPress={submit} />
        <T v="caption" c={C.ink2} style={{ textAlign: 'center', marginTop: 12 }}>Minimum {naira(RULES.minWithdraw)}. Payouts are processed the same day.</T>
      </View>
    );
  }

  function TopUpBody({ after }: { after?: () => void }) {
    const { s: live } = useStore();
    const [amt, setAmt] = useState(RULES.stake);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const pay = async () => {
      setBusy(true);
      setErr('');
      try {
        const r = await api.topUp(amt);
        set((p) => ({ ...p, deposit: Number(r.play_balance), winnings: Number(r.available_balance) }));
        sync().catch(() => {});
        tap('ok');
        toast(`${naira(amt)} added to your Play wallet`);
        sheet.close();
        if (after) setTimeout(after, 380);
      } catch (e) {
        setErr(friendly(e));
        setBusy(false);
      }
    };
    return (
      <View>
        <T v="title">Top up Play wallet</T>
        <T v="body" c={C.ink2} style={{ marginTop: 4, marginBottom: 16 }}>Pays for extra spins ({naira(RULES.spinCost)} each) and Genius stakes ({naira(RULES.stake)}).</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[500, 1000, 2000].map((v) => <Chip key={v} label={naira(v)} on={amt === v} onPress={() => setAmt(v)} />)}
        </View>
        <Card style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Tile n="bank" bg={C.soft} fg={C.primary} size={44} />
          <View style={{ flex: 1 }}>
            <T v="bodyStrong">{live.sandbox ? 'Test top-up' : 'Pay by bank transfer'}</T>
            <T v="caption" c={C.ink2} style={{ fontSize: 13 }}>{live.sandbox ? 'Test money while payments are being connected' : 'Coming soon'}</T>
          </View>
          <Icon n="check" c={C.primary} />
        </Card>
        <T v="caption" c={C.danger} style={{ minHeight: 18, marginVertical: 8, fontSize: 13 }}>{err}</T>
        <Btn label={`Add ${naira(amt)}`} loading={busy} disabled={!live.sandbox} onPress={pay} />
        <T v="caption" c={C.ink2} style={{ textAlign: 'center', marginTop: 12 }}>Play wallet: {naira(live.deposit, 2)}</T>
      </View>
    );
  }

  return {
    withdraw: () => sheet.open(<WithdrawBody />),
    topUp: (after?: () => void) => sheet.open(<TopUpBody after={after} />),
    payoutAccount: () => sheet.open(<AddBankBody />),
  };
}

// ---------- Info sheets ----------
export const Rule = ({ n, bg, fg, title, detail }: { n: IconName; bg: string; fg: string; title: string; detail: string }) => (
  <Card style={{ flexDirection: 'row', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16 }}>
    <Tile n={n} bg={bg} fg={fg} size={34} r={11} />
    <View style={{ flex: 1 }}>
      <T v="bodyStrong">{title}</T>
      <T v="caption" c={C.ink2} style={{ fontSize: 13 }}>{detail}</T>
    </View>
  </Card>
);

export function Notifications({ onDone }: { onDone: () => void }) {
  return (
    <View>
      <T v="title">Notifications</T>
      <View style={{ alignItems: 'center', paddingVertical: 28, gap: 8 }}>
        <Tile n="bell" bg={C.soft} fg={C.primary} size={48} r={16} />
        <T v="bodyStrong">{'You’re all caught up'}</T>
        <T v="caption" c={C.ink2} style={{ textAlign: 'center', fontSize: 13 }}>Payout updates and spin reminders will show here.</T>
      </View>
      <Btn kind="secondary" label="Close" onPress={onDone} />
    </View>
  );
}

export function Categories({ cur, onPick }: { cur: number; onPick: (i: number) => void }) {
  return (
    <View>
      <T v="title">Choose a category</T>
      <T v="body" c={C.ink2} style={{ marginTop: 4, marginBottom: 16 }}>The dial pulls questions from this topic.</T>
      <View style={{ gap: 10 }}>
        {CATS.map((c, i) => {
          const on = i === cur;
          return (
            <Pressable key={c} onPress={() => onPick(i)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: on ? 1.5 : 1, borderColor: on ? C.primary : C.line, backgroundColor: on ? C.soft : C.surface }}>
              <Tile n={on ? 'check' : 'brain'} bg={on ? C.primary : C.soft} fg={on ? C.white : C.primary} size={36} r={11} />
              <View style={{ flex: 1 }}><T v="bodyStrong">{c}</T><T v="caption" c={C.ink2} style={{ fontSize: 13 }}>{CAT_SUB[i]}</T></View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export const HowItWorks = ({ onDone }: { onDone: () => void }) => (
  <View>
    <T v="title">How Investiq works</T>
    <View style={{ gap: 10, marginVertical: 16 }}>
      <Rule n="gift" bg={C.soft} fg={C.primary} title={`${RULES.freeSpins} free spins a day`} detail={`Each spin lands on a numbered question. Answer within ${RULES.qTime} seconds — right = ${naira(RULES.perWin)}, up to ${naira(RULES.dailyCap)} a day.`} />
      <Rule n="wallet" bg={C.dangerSoft} fg={C.danger} title={`Extra spins ${naira(RULES.spinCost)}`} detail={`After your free spins, each spin costs ${naira(RULES.spinCost)} from your Play wallet. A wrong answer loses that ${naira(RULES.spinCost)}.`} />
      <Rule n="bolt" bg={C.goldSoft} fg={C.gold} title="Genius level" detail={`Stake ${naira(RULES.stake)}, answer 3 in a row to win ${naira(RULES.geniusWin)}. Miss 2 and the stake is lost; miss 1 and it's returned.`} />
      <Rule n="bank" bg={C.successSoft} fg={C.success} title="Same-day withdrawal" detail={`Minimum ${naira(RULES.minWithdraw)} to your bank account.`} />
    </View>
    <Btn label="Got it" onPress={onDone} />
  </View>
);
