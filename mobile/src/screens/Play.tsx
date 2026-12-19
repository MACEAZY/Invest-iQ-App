import { LinearGradient } from 'expo-linear-gradient';
import React, { useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient as SvgLG, Path, Stop } from 'react-native-svg';
import Dial, { DialHandle } from '../Dial';
import { CATS, RULES } from '../data';
import { api, ApiError, friendly, GeniusAnswer, SpinAnswer } from '../api';
import { Categories, Notifications, QuestionSheet, Result, Rule, ShownQ, tap, useMoney } from '../sheets';
import { dialTick, haptic, play as playSfx } from '../sound';
import { useStore } from '../store';
import { useNav } from '../nav';
import { STUDY } from '../study/content';
import { geniusStake, liveStreak } from '../study/logic';
import { C, F, naira } from '../theme';
import { Avatar, Btn, Card, Emoji, Gap, GoldFace, Icon, Medal, Pips, T, useSheet, useToast } from '../ui';

export default function Play({ onProfile }: { onProfile: () => void }) {
  const { s, set, sync } = useStore();
  const sheet = useSheet();
  const toast = useToast();
  const money = useMoney();
  const insets = useSafeAreaInsets();
  const dial = useRef<DialHandle | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [geo, setGeo] = useState({ cy: 300, px: 190 });
  const [unread, setUnread] = useState(false);
  const G = s.G;
  const freeLeft = Math.max(0, RULES.freeSpins - s.day.spins) + s.bonusSpins;
  const stake = geniusStake(s);
  const nav = useNav();
  const capped = s.day.earned >= RULES.dailyCap;
  const locked = !G && capped;

  // ---- latest-state refs so async callbacks never act on stale values
  const sRef = useRef(s);
  sRef.current = s;

  const spinningRef = useRef(false);
  // 0 = spin control fully visible, 1 = hidden. Follows the finger while dragging, stays hidden while the dial spins.
  const hide = useRef(new Animated.Value(0)).current;
  const showControl = (to: 0 | 1, ms: number) =>
    Animated.timing(hide, { toValue: to, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  const onDrag = (dy: number) => { if (!spinningRef.current) hide.setValue(Math.min(1, Math.max(0, dy / 90))); };
  const onDragCancel = () => showControl(0, 220);

  const stop = () => { spinningRef.current = false; setSpinning(false); showControl(0, 220); };
  const failed = (e: unknown) => {
    stop();
    const code = e instanceof ApiError ? e.code : '';
    if (code === 'daily_cap') return sync().then(limitSheet, limitSheet);
    if (code === 'insufficient_funds') return paySheet();
    if (code === 'genius_in_progress' || code === 'round_over' || code === 'round_not_found') { sync().catch(() => {}); return toast('Picking up where you left off'); }
    toast(friendly(e));
  };

  /** Turn the dial to the server's number, then show the question. */
  async function land(num: number) {
    showControl(1, 220);
    haptic.tap();
    await dial.current?.spinTo(num, 3400);
    spinningRef.current = false;
    setSpinning(false);
    showControl(0, 420);
    haptic.heavy();
  }

  async function spin() {
    const st = sRef.current;
    if (spinningRef.current || sheet.isOpen()) return showControl(0, 220);
    if (!st.G) {
      // Quick checks for a better message; the server makes the real decision.
      if (st.day.earned >= RULES.dailyCap) { showControl(0, 220); return limitSheet(); }
      const free = st.day.spins < RULES.freeSpins || st.bonusSpins > 0;
      if (!free && st.deposit < RULES.spinCost) { showControl(0, 220); return paySheet(); }
    }
    spinningRef.current = true;
    setSpinning(true);
    try {
      if (st.G) {
        const q = await api.geniusQuestion(st.G.id);
        if (q.ended) { stop(); return endGenius(q.status, q.results, Number(q.stake)); }
        set((p) => ({ ...p, G: p.G && { ...p.G, res: q.results } }));
        await land(q.number!);
        askGenius(q.number!, { q: q.prompt!, o: q.options!, cat: 'Genius' }, q.step ?? q.results.length + 1);
      } else {
        const r = await api.startSpin(st.cat);
        set((p) => ({
          ...p,
          deposit: Number(r.play_balance),
          day: r.kind === 'free' ? { ...p.day, spins: p.day.spins + 1 } : p.day,
          bonusSpins: r.kind === 'bonus' ? Math.max(0, p.bonusSpins - 1) : p.bonusSpins,
        }));
        await land(r.number);
        askSpin(r.spin_id, r.number, { q: r.prompt, o: r.options, cat: r.cat }, r.kind);
      }
    } catch (e) {
      failed(e);
    }
  }

  function askSpin(id: string, num: number, q: ShownQ, kind: 'free' | 'bonus' | 'paid') {
    let res: SpinAnswer | null = null;
    sheet.open(
      <QuestionSheet num={num} q={q}
        onAnswer={async (choice) => {
          res = await api.answerSpin(id, choice);
          return res;
        }}
        onDone={() => (res ? spinAnswered(res, kind) : lostConnection())} />,
      { locked: true },
    );
  }

  function lostConnection() {
    sync().catch(() => {});
    sheet.open(
      <Result medal={<Medal kind="neutral" icon="clock" />} title="We lost the connection" sub="If the answer didn't reach us in time it counts as missed. Check your internet and spin again.">
        <Gap h={18} />
        <Btn label="Back to dial" onPress={sheet.close} />
      </Result>,
    );
  }

  function spinAnswered(r: SpinAnswer, kind: 'free' | 'bonus' | 'paid') {
    const ok = r.correct;
    const paid = kind === 'paid';
    const earned = Number(r.earned_today);
    set((p) => ({ ...p, winnings: Number(r.available_balance), deposit: Number(r.play_balance), day: { ...p.day, earned, res: r.results_today } }));
    sync().catch(() => {});
    const st = sRef.current;
    const freeNow = Math.max(0, RULES.freeSpins - st.day.spins) + st.bonusSpins;
    const capHit = earned >= RULES.dailyCap;
    const won = Number(r.win);
    sheet.open(
      <Result medal={<Emoji e={ok ? '🫡' : '🤭'} />}
        title={ok ? (won > 0 ? `Correct! You earned ${naira(won)}` : 'Correct! Daily limit reached') : paid ? `Not quite — ${naira(RULES.spinCost)} lost` : r.timed_out ? "Time's up" : 'Not quite'}
        sub={ok ? (won > 0 ? 'Added to Available to withdraw.' : `You've earned the ${naira(RULES.dailyCap)} daily maximum from spins.`) : `The answer was ${r.answer_text}.${paid ? '' : kind === 'bonus' ? ' That was a study reward spin.' : ' No charge — that was a free spin.'}`}>
        <Gap h={18} />
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><T v="caption" c={C.ink2}>Today</T><T v="bodyStrong" style={{ fontFamily: F.x }}>{naira(earned)} of {naira(RULES.dailyCap)}</T></View>
          <Pips res={r.results_today.slice(-RULES.freeSpins)} n={RULES.freeSpins} w={22} />
        </Card>
        <Gap h={18} />
        {capHit
          ? <Btn kind="gold" icon="bolt" label="Play Genius level" onPress={() => { sheet.close(); setTimeout(geniusSheet, 380); }} />
          : <Btn label={freeNow > 0 ? `Spin again · ${freeNow} free left` : `Spin again · ${naira(RULES.spinCost)}`} onPress={() => { sheet.close(); setTimeout(spin, 350); }} />}
        <Gap h={10} />
        <Btn kind="outline" label={capHit ? 'Done for today' : 'Not now'} onPress={sheet.close} />
      </Result>,
    );
  }

  function askGenius(num: number, q: ShownQ, step: number) {
    const id = sRef.current.G!.id;
    let res: GeniusAnswer | null = null;
    sheet.open(
      <QuestionSheet num={num} q={q} genius step={step}
        onAnswer={async (choice) => {
          res = await api.answerGenius(id, choice);
          return res;
        }}
        onDone={() => (res ? geniusAnswered(res) : lostConnection())} />,
      { locked: true },
    );
  }

  function geniusAnswered(r: GeniusAnswer) {
    set((p) => ({ ...p, winnings: Number(r.available_balance), deposit: Number(r.play_balance), G: p.G && { ...p.G, res: r.results } }));
    if (r.status !== 'open') return endGenius(r.status, r.results, Number(r.stake));
    const n = r.results.length;
    sheet.open(
      <Result medal={<Emoji e={r.correct ? '🫡' : '🤭'} />}
        title={r.correct ? 'Correct! Keep going' : 'Missed one — careful now'}
        sub={`${r.correct ? '' : `The answer was ${r.answer_text}. One more miss loses your stake. `}${3 - n} question${3 - n > 1 ? 's' : ''} to go.`}>
        <Gap h={18} />
        <Btn kind="gold" label={`Spin for question ${n + 1}`} onPress={() => { sheet.close(); setTimeout(spin, 350); }} />
      </Result>,
      { locked: true },
    );
  }

  function endGenius(status: 'won' | 'lost' | 'refunded' | 'open', r: (0 | 1)[], paidStake: number) {
    set((p) => ({ ...p, G: null }));
    sync().catch(() => {});
    const kind = status === 'won' ? 'win' : status === 'refunded' ? 'refund' : 'lose';
    if (kind === 'win') { playSfx('jackpot'); tap('ok'); }
    const m = {
      win: [<Emoji key="m" e="🫡" />, `Genius! You won ${naira(RULES.geniusWin)}`, "Three for three. It's in Available to withdraw."],
      refund: [<Medal key="m" kind="neutral" icon="shield" />, 'Close one — stake returned', `You missed one question, so your ${naira(paidStake)} is back in your Play wallet.`],
      lose: [<Emoji key="m" e="🤭" />, 'Round lost', `You missed two questions, so the ${naira(paidStake)} stake is gone. Shake it off and try again.`],
    }[kind];
    sheet.open(
      <Result medal={m[0]} title={m[1] as string} sub={m[2] as string}>
        <Gap h={16} />
        <View style={{ alignItems: 'center' }}><Pips res={r} w={44} /></View>
        <Gap h={20} />
        {kind === 'win'
          ? <Btn label="Withdraw now" onPress={() => { sheet.close(); setTimeout(money.withdraw, 380); }} />
          : <Btn kind="gold" icon="bolt" label="Play Genius again" onPress={() => { sheet.close(); setTimeout(geniusSheet, 380); }} />}
        <Gap h={10} />
        <Btn kind="outline" label="Back to dial" onPress={sheet.close} />
      </Result>,
    );
  }

  function limitSheet() {
    const st = sRef.current;
    sheet.open(
      <Result medal={<Medal kind="neutral" icon="clock" />} title={`You've hit today's ${naira(RULES.dailyCap)}`} sub={`You earned ${naira(st.day.earned)} from spins today. Spins reopen at midnight — the Genius level is still open.`}>
        <Gap h={20} />
        <Btn kind="gold" icon="bolt" label={`Unlock Genius · ${naira(stake)}`} onPress={() => { sheet.close(); setTimeout(geniusSheet, 380); }} />
        <Gap h={10} />
        <Btn kind="outline" label="Come back tomorrow" onPress={sheet.close} />
      </Result>,
    );
  }

  function paySheet() {
    sheet.open(
      <Result medal={<Medal kind="neutral" icon="wallet" />} title={`Your ${RULES.freeSpins} free spins are used`}
        sub={`Extra spins cost ${naira(RULES.spinCost)} each from your Play wallet. Get it right and win ${naira(RULES.perWin)}; get it wrong and the ${naira(RULES.spinCost)} is lost.`}>
        <Gap h={20} />
        <Btn icon="plus" label="Top up Play wallet" onPress={() => { sheet.close(); setTimeout(() => money.topUp(), 380); }} />
        <Gap h={10} />
        <Btn kind="secondary" icon="book" label={`Practise to earn free spins`} onPress={() => { sheet.close(); nav.home('study'); }} />
        <T v="caption" c={C.ink2} style={{ textAlign: 'center', marginTop: 10 }}>Every {STUDY.correctPerSpin} correct practice answers earn a free spin.</T>
      </Result>,
    );
  }

  function geniusSheet() {
    const st = sRef.current;
    const gs = geniusStake(st);
    const discounted = gs < RULES.stake;
    const can = st.deposit >= gs;
    sheet.open(
      <View>
        <T v="title">Genius level</T>
        <T v="body" c={C.ink2} style={{ marginTop: 4, marginBottom: 16 }}>Three questions, back to back. Higher stakes, bigger win.</T>
        <View style={{ gap: 10 }}>
          <Rule n="wallet" bg={C.goldSoft} fg={C.gold} title={`Stake ${naira(gs)} from your wallet`} detail={discounted ? `${liveStreak(st)}-day study streak discount — usually ${naira(RULES.stake)}.` : `Keep a ${STUDY.discountFrom}-day study streak to stake just ${naira(STUDY.discountStake)}.`} />
          <Rule n="trophy" bg={C.successSoft} fg={C.success} title={`All 3 correct → win ${naira(RULES.geniusWin)}`} detail="Paid into your reward balance. Withdraw the same day." />
          <Rule n="x" bg={C.dangerSoft} fg={C.danger} title={`Miss 2 → lose your ${naira(gs)}`} detail="Two misses in a row ends the round at once. Miss only one and your stake comes back." />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 14 }}>
          <T v="body" c={C.ink2} style={{ fontSize: 14 }}>Play wallet</T>
          <T v="label">{naira(st.deposit, 2)}</T>
        </View>
        {can
          ? <Btn kind="gold" icon="bolt" label={`Stake ${naira(gs)} & start`} onPress={startGenius} />
          : <Btn icon="plus" label={`Top up ${naira(gs)}`} onPress={() => { sheet.close(); setTimeout(() => money.topUp(geniusSheet), 380); }} />}
        <T v="caption" c={C.ink2} style={{ textAlign: 'center', marginTop: 12 }}>Play responsibly. 18+ only.</T>
      </View>,
    );
  }

  async function startGenius() {
    try {
      const g = await api.startGenius();
      set((p) => ({ ...p, deposit: Number(g.play_balance), G: { id: g.round_id, res: g.results, stake: Number(g.stake) } }));
      sheet.close();
      toast(g.resumed ? 'Your Genius round is still open — spin to continue' : 'Genius round started — spin for question 1');
      setTimeout(spin, 800);
    } catch (e) {
      sheet.close();
      if (e instanceof ApiError && e.code === 'insufficient_funds') return setTimeout(() => money.topUp(geniusSheet), 380);
      toast(friendly(e));
    }
  }

  const dark = !!G;
  const ink = dark ? C.white : C.ink;
  const step = (G?.res.length ?? 0) + 1;

  return (
    <View style={{ flex: 1, backgroundColor: dark ? C.night : C.bg }}>
      {dark && <LinearGradient colors={['#141F71', C.night]} start={{ x: 0, y: 0.5 }} end={{ x: 0.8, y: 0.5 }} style={StyleSheet.absoluteFill} />}
      <View style={{ paddingTop: insets.top }}>
        {/* App bar */}
        <View style={st.bar}>
          <Pressable style={st.cat} disabled={dark} onPress={() => sheet.open(<Categories cur={s.cat} onPick={(i) => { set((p) => ({ ...p, cat: i })); sheet.close(); toast(CATS[i] + ' selected'); }} />)} accessibilityRole="button">
            <Icon n="brain" c={dark ? C.gold : C.primary} />
            <T v="heading" c={ink}>{dark ? 'Genius round' : CATS[s.cat]}</T>
            {!dark && <Icon n="chevDown" c={ink} />}
          </Pressable>
          <Pressable style={st.ib} accessibilityLabel="Notifications" onPress={() => { setUnread(false); sheet.open(<Notifications onDone={sheet.close} />); }}>
            <Icon n="bell" c={ink} />
            {unread && <View style={[st.dot, { borderColor: dark ? C.night : C.bg }]} />}
          </Pressable>
          <Pressable style={[st.ib, { backgroundColor: dark ? 'rgba(255,255,255,0.12)' : C.soft, borderRadius: 24 }]} accessibilityLabel="Profile" onPress={onProfile}>
            <Avatar i={s.photo ?? s.avatar} size={42} />
          </Pressable>
        </View>
        {/* Daily strip */}
        <View style={[st.strip, dark ? { backgroundColor: 'rgba(255,255,255,0.08)', shadowOpacity: 0 } : null]}>
          <View style={{ flex: 1 }}>
            <T v="caption" c={dark ? C.soft : C.ink2}>{dark ? `Stake ${naira(G?.stake ?? RULES.stake)} · win ${naira(RULES.geniusWin)}` : 'Earned today'}</T>
            <T v="bodyStrong" c={ink} style={{ fontFamily: F.b }}>
              {dark ? `Question ${Math.min(step, 3)} of 3` : `${naira(s.day.earned)} `}
              {!dark && <T v="bodyStrong" c={C.ink2} style={{ fontFamily: F.m }}>/ {naira(RULES.dailyCap)}</T>}
            </T>
          </View>
          {dark
            ? <Pips res={G!.res} active={G!.res.length} dark />
            : <Pips res={s.day.res.slice(-RULES.freeSpins)} n={RULES.freeSpins} w={20} />}
        </View>
      </View>

      {/* Dial stage */}
      <View style={{ flex: 1 }}>
        <Dial genius={dark} dialRef={dial} onSwipeSpin={spin} disabled={spinning} onGeometry={setGeo} onDrag={onDrag} onDragCancel={onDragCancel} onTick={dialTick} />
        <View style={[st.reward, { top: geo.cy - 70 }]} pointerEvents="box-none">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <WalletIcon />
            <T v="caption" c={dark ? C.soft : C.ink} style={{ fontFamily: F.r, fontSize: 10, lineHeight: 14 }}>Play wallet</T>
          </View>
          <T v="title" c={ink} style={{ marginTop: 4, fontSize: 20, lineHeight: 30 }}>{naira(s.deposit, 2)}</T>
          {dark && <T v="caption" c={C.soft} style={{ marginTop: 8 }}>{G!.res.filter((x) => !x).length} missed · {G!.res.filter((x) => x).length} correct</T>}
        </View>
        <Animated.View
          pointerEvents={spinning ? 'none' : 'box-none'}
          style={[st.spinWrap, {
            top: geo.cy - 162,
            opacity: hide.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            transform: [
              { translateY: hide.interpolate({ inputRange: [0, 1], outputRange: [0, 28] }) },
              { scale: hide.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }) },
            ],
          }]}
        >
          <T v="caption" c={dark ? C.soft : C.ink3} style={{ fontSize: 13, textAlign: 'center' }}>{locked ? 'Daily limit hit —\ntry Genius' : freeLeft === 0 && !dark ? `Swipe or tap —\n${naira(RULES.spinCost)} a spin` : 'Swipe down or\ntap to spin'}</T>
          <Svg width={14} height={58} viewBox="0 0 14 58">
            <Defs><SvgLG id="a" x1="7" y1="0" x2="7" y2="58" gradientUnits="userSpaceOnUse"><Stop stopColor={dark ? '#FFE7A8' : '#BDC3F7'} /><Stop offset="1" stopColor={dark ? C.gold : C.primary} /></SvgLG></Defs>
            <Path d="M7 0V52" stroke="url(#a)" strokeWidth={2} strokeLinecap="round" />
            <Path d="M2 49L7 56L12 49" fill={dark ? C.gold : C.primary} />
          </Svg>
          <SpinButton state={dark ? 'genius' : locked ? 'locked' : 'ready'} detail={dark ? `${step} of 3` : locked ? 'Back tomorrow' : freeLeft > 0 ? `${freeLeft} free left` : `${naira(RULES.spinCost)} a spin`} onPress={spin} busy={spinning} />
        </Animated.View>
      </View>

      {!dark ? (
        <Pressable onPress={geniusSheet} style={[st.banner, { bottom: Math.max(insets.bottom, 12) + 100 }]} accessibilityRole="button">
          <LinearGradient colors={[C.night, '#2C1677', '#273ABA']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          <GoldFace size={42} style={{ borderRadius: 14, shadowOpacity: 0 }}><Icon n="bolt" c={C.night} /></GoldFace>
          <View style={{ flex: 1 }}>
            <T v="bodyStrong" c={C.white}>Genius level</T>
            <T v="caption" c={C.soft} style={{ fontSize: 12.5 }}>Stake {naira(stake)}{stake < RULES.stake ? ' 🔥' : ''} · 3 right wins {naira(RULES.geniusWin)}</T>
          </View>
          <View style={st.cta}><T v="label" c={C.white}>{s.deposit >= stake ? 'Play now' : 'Unlock'}</T></View>
        </Pressable>
      ) : (
        <T v="caption" c={C.soft} style={{ textAlign: 'center', fontSize: 13, position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 12) + 18 }}>
          Genius round in progress. Answer all 3 to finish
        </T>
      )}
    </View>
  );
}

function SpinButton({ state, detail, onPress, busy }: { state: 'ready' | 'locked' | 'genius'; detail: string; onPress: () => void; busy: boolean }) {
  const colors: [string, string, string] = state === 'genius' ? ['#FFE7A8', C.gold, '#C4840F'] : state === 'locked' ? ['#D6CFE6', '#CFC8E2', '#C6BFDB'] : ['#8F72FF', C.primary, '#192FA9'];
  const fg = state === 'genius' ? C.night : C.white;
  return (
    <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel={state === 'locked' ? 'Free spins used up for today' : 'Spin the dial'}
      style={({ pressed }) => ({ width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: state === 'locked' ? 'transparent' : state === 'genius' ? 'rgba(245,184,61,0.16)' : 'rgba(53,66,213,0.10)', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <LinearGradient colors={colors} start={{ x: 0.3, y: 0.1 }} end={{ x: 0.8, y: 1 }}
        style={{ width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', shadowColor: state === 'genius' ? C.gold : C.primary, shadowOpacity: state === 'locked' ? 0 : 0.5, shadowRadius: 18, shadowOffset: { width: 0, height: 14 }, elevation: 8 }}>
        {state === 'locked' ? <Icon n="lock" c={C.white} s={22} /> : <T v="heading" c={fg} style={{ fontFamily: F.x, letterSpacing: 0.5 }}>{busy ? '···' : 'SPIN'}</T>}
        <T v="caption" c={fg} style={{ fontSize: 11, fontFamily: F.s, opacity: 0.85 }}>{detail}</T>
      </LinearGradient>
    </Pressable>
  );
}

/** Play wallet mark from Figma (streamline-plump-color:wallet). */
const WalletIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" accessible={false}>
    <Path d="M1.14 13.315c.069.85.73 1.49 1.58 1.549.98.068 2.492.136 4.613.136s3.634-.068 4.613-.136c.851-.059 1.512-.699 1.581-1.549.072-.878.14-2.186.14-3.982s-.068-3.103-.14-3.981c-.07-.85-.73-1.49-1.58-1.55-.98-.068-2.493-.136-4.614-.136s-3.633.068-4.613.136c-.85.059-1.511.699-1.58 1.55C1.067 6.23 1 7.537 1 9.333s.068 3.104.14 3.982Z" fill="#E9EAFE" />
    <Path d="M2.387 3.857c1.995-1.04 4.543-2.001 6.919-2.586.691-.17 1.405.086 1.764.7.258.44.573 1.044.905 1.834l-.029-.002c-.98-.068-2.492-.136-4.613-.136s-3.633.068-4.613.136a1.6 1.6 0 0 0-.333.054Zm7.301 6.517c.032.71.579 1.24 1.289 1.268.361.014.811.025 1.356.025s.995-.01 1.357-.025c.71-.028 1.257-.558 1.288-1.268.013-.289.022-.634.022-1.04s-.009-.752-.022-1.041c-.031-.71-.579-1.24-1.288-1.268a26 26 0 0 0-1.357-.025c-.545 0-.995.01-1.356.025-.71.028-1.257.558-1.289 1.268a17 17 0 0 0-.021 1.041c0 .407.008.752.021 1.04Z" fill="#FFFFFF" />
    <Path d="M2.423 3.838C4.413 2.805 6.944 1.852 9.306 1.271c.691-.17 1.405.085 1.764.7.257.438.57 1.04.902 1.825M9.688 10.374c.032.71.579 1.24 1.289 1.268.361.014.811.025 1.356.025s.995-.01 1.357-.025c.71-.028 1.257-.558 1.288-1.268.013-.289.022-.634.022-1.04s-.009-.752-.022-1.041c-.031-.71-.579-1.24-1.288-1.268a26 26 0 0 0-1.357-.025c-.545 0-.995.01-1.356.025-.71.028-1.257.558-1.289 1.268a17 17 0 0 0-.021 1.041c0 .407.008.752.021 1.04Z" stroke="#3542D5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <Path d="M13.625 7.022a51 51 0 0 0-.098-1.67c-.07-.85-.73-1.49-1.58-1.55-.98-.068-2.493-.136-4.614-.136s-3.633.068-4.613.136c-.85.059-1.511.699-1.58 1.55C1.067 6.23 1 7.537 1 9.333s.068 3.104.14 3.982c.069.85.73 1.49 1.58 1.549.98.068 2.492.136 4.613.136s3.634-.068 4.613-.136c.851-.059 1.512-.699 1.581-1.549.036-.445.072-.999.098-1.671M12 9v.667" stroke="#3542D5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </Svg>
);

const st = StyleSheet.create({
  bar: { height: 64, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 20, paddingRight: 16 },
  cat: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, height: 44 },
  ib: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 11, right: 13, width: 10, height: 10, borderRadius: 5, backgroundColor: C.danger, borderWidth: 2 },
  strip: { marginHorizontal: 20, marginTop: 2, padding: 12, paddingHorizontal: 14, borderRadius: 18, backgroundColor: C.surface, flexDirection: 'row', alignItems: 'center', gap: 12, shadowColor: '#3A2381', shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 12 }, elevation: 3, zIndex: 2 },
  reward: { position: 'absolute', left: 20, width: 172 },
  spinWrap: { position: 'absolute', right: 12, alignItems: 'center', gap: 6, width: 116 },
  banner: { position: 'absolute', left: 20, right: 20, height: 70, borderRadius: 20, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, paddingRight: 14 },
  cta: { backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
});
