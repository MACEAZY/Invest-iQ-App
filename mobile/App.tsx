import {
  DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, DMSans_800ExtraBold, useFonts,
} from '@expo-google-fonts/dm-sans';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavCtx, Route } from './src/nav';
import Board from './src/screens/Board';
import History from './src/screens/History';
import Onboarding from './src/screens/Onboarding';
import Play from './src/screens/Play';
import Profile from './src/screens/Profile';
import SignUp from './src/screens/SignUp';
import Splash from './src/screens/Splash';
import { initSound } from './src/sound';
import { StoreProvider, useStore } from './src/store';
import Courses from './src/study/Courses';
import Deck from './src/study/Deck';
import StudyHome from './src/study/Home';
import Notes from './src/study/Notes';
import Practice from './src/study/Practice';
import Flashcards from './src/study/Flashcards';
import Guide from './src/study/Guide';
import Tutor from './src/study/Tutor';
import Review from './src/study/Review';
import Upload from './src/study/Upload';
import AllCourses from './src/study/AllCourses';
import CourseNotes from './src/study/CourseNotes';
import { C } from './src/theme';
import { Btn, Overlays, T, Tab, TabBar } from './src/ui';

function Screen({ r }: { r: Route }) {
  switch (r.name) {
    case 'upload': return <Upload code={r.code} kind={r.kind} />;
    case 'deck': return <Deck id={r.id} />;
    case 'practice': return <Practice id={r.id} topic={r.topic} reviewId={r.reviewId} />;
    case 'cards': return <Flashcards id={r.id} />;
    case 'guide': return <Guide id={r.id} />;
    case 'tutor': return <Tutor id={r.id} />;
    case 'notes': return <Notes id={r.id} page={r.page} />;
    case 'review': return <Review id={r.id} />;
    case 'courses': return <Courses />;
    case 'allCourses': return <AllCourses />;
    case 'profile': return null;
    case 'board': return null;
    case 'history': return null;
  }
}

/** Shown after login until the account has loaded from the server. */
function Connecting() {
  const { sync } = useStore();
  const [failed, setFailed] = useState(false);
  const retry = useCallback(() => { setFailed(false); sync().catch(() => setFailed(true)); }, [sync]);
  useEffect(() => { retry(); }, [retry]);
  return (
    <View style={[styles.center, { padding: 32, gap: 14 }]}>
      {failed ? (
        <>
          <T v="title" style={{ textAlign: 'center' }}>{'You’re offline'}</T>
          <T v="body" style={{ textAlign: 'center' }}>{'We need a connection to load your wallet and today’s spins.'}</T>
          <Btn label="Try again" onPress={retry} />
        </>
      ) : (
        <>
          <ActivityIndicator color={C.primary} />
          <T v="caption">Loading your account…</T>
        </>
      )}
    </View>
  );
}

function Root() {
  const { s, set, ready, sync } = useStore();
  // Balances can change elsewhere (payouts, another device): refresh when the app comes back.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active' && s.authed) sync().catch(() => {}); });
    return () => sub.remove();
  }, [s.authed, sync]);
  const [tab, setTab] = useState<Tab>('study');
  const [stack, setStack] = useState<Route[]>([]);
  const [splash, setSplash] = useState(true);
  const [auth, setAuth] = useState<'login' | 'signup'>('login');
  const endSplash = useCallback(() => setSplash(false), []);
  const nav = useMemo(() => ({
    push: (r: Route) => setStack((x) => [...x, r]),
    replace: (r: Route) => setStack((x) => [...x.slice(0, -1), r]),
    pop: () => setStack((x) => x.slice(0, -1)),
    home: (t?: Tab) => { setStack([]); if (t) setTab(t); },
  }), []);

  if (!ready || splash) return <><StatusBar style="dark" /><Splash onDone={endSplash} /></>;
  // Onboarding doubles as the logged-out landing: the login card is a modal over it.
  const toSignup = () => { setAuth('signup'); set((p) => ({ ...p, onboarded: true })); };
  if (!s.onboarded || (!s.authed && auth === 'login')) {
    return <><StatusBar style="dark" /><Onboarding onCreate={toSignup} startLogin={!!s.onboarded} /></>;
  }
  if (!s.authed) return <SignUp onExit={() => setAuth('login')} />;
  if (!s.synced) return <Connecting />;
  if (!s.acad) return <SignUp mode="study" onExit={() => {}} />;

  const top = stack[stack.length - 1];
  const open = () => setTab('profile');
  const darkTop = top ? top.name === 'board' || top.name === 'notes' : tab === 'play' && !!s.G;
  return (
    <NavCtx.Provider value={nav}>
      <View style={{ flex: 1 }}>
        <StatusBar style={darkTop ? 'light' : 'dark'} />
        <View style={{ flex: 1, display: top ? 'none' : 'flex' }}>
          {tab === 'study' && <StudyHome />}
          {tab === 'play' && <Play onProfile={open} />}
          {tab === 'notes' && <CourseNotes />}
          {tab === 'profile' && <Profile asTab />}
          {!s.G && <TabBar tab={tab} onTab={setTab} />}
        </View>
        {stack.map((r, i) => (
          <View key={i + r.name} style={[StyleSheet.absoluteFill, { display: i === stack.length - 1 ? 'flex' : 'none' }]}>
            {r.name === 'profile' ? <Profile onBack={nav.pop} /> : r.name === 'board' ? <Board onBack={nav.pop} /> : r.name === 'history' ? <History onBack={nav.pop} /> : <Screen r={r} />}
          </View>
        ))}
      </View>
    </NavCtx.Provider>
  );
}

export default function App() {
  useEffect(() => { initSound(); }, []);
  const [loaded] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, DMSans_800ExtraBold });
  return (
    <SafeAreaProvider>
      <View style={styles.page}>
        <View style={styles.phone}>
          {loaded ? (
            <StoreProvider>
              <Overlays>
                <Root />
              </Overlays>
            </StoreProvider>
          ) : (
            <View style={styles.center}><ActivityIndicator color={C.primary} /></View>
          )}
        </View>
      </View>
    </SafeAreaProvider>
  );
}

// On web the app is framed at phone width; on devices it fills the screen.
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Platform.OS === 'web' ? '#ECE8F6' : C.bg, alignItems: 'center', justifyContent: 'center' },
  phone: Platform.OS === 'web'
    ? { width: '100%', maxWidth: 430, height: '100%', maxHeight: 932, backgroundColor: C.bg, overflow: 'hidden', borderRadius: 0 }
    : { flex: 1, alignSelf: 'stretch' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
});
