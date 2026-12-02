import {
  DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, DMSans_800ExtraBold, useFonts,
} from '@expo-google-fonts/dm-sans';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavCtx, Route } from './src/nav';
import Board from './src/screens/Board';
import History from './src/screens/History';
import Login from './src/screens/Login';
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
import Review from './src/study/Review';
import Upload from './src/study/Upload';
import AllCourses from './src/study/AllCourses';
import { C } from './src/theme';
import { Overlays, Tab, TabBar } from './src/ui';

function Screen({ r }: { r: Route }) {
  switch (r.name) {
    case 'upload': return <Upload code={r.code} kind={r.kind} />;
    case 'deck': return <Deck id={r.id} />;
    case 'practice': return <Practice id={r.id} />;
    case 'notes': return <Notes id={r.id} page={r.page} />;
    case 'review': return <Review id={r.id} />;
    case 'courses': return <Courses />;
    case 'allCourses': return <AllCourses />;
    case 'profile': return null;
  }
}

function Root() {
  const { s, set, ready } = useStore();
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
  if (!s.onboarded) {
    const leave = (to: 'login' | 'signup') => { setAuth(to); set((p) => ({ ...p, onboarded: true })); };
    return <><StatusBar style="light" /><Onboarding onCreate={() => leave('signup')} onLogin={() => leave('login')} /></>;
  }
  if (!s.authed) {
    return auth === 'signup'
      ? <SignUp onExit={() => setAuth('login')} />
      : <><StatusBar style="light" /><Login onSignUp={() => setAuth('signup')} /></>;
  }
  if (!s.acad) return <SignUp mode="study" onExit={() => {}} />;

  const top = stack[stack.length - 1];
  const open = () => nav.push({ name: 'profile' });
  const darkTop = !top && (tab === 'board' || (tab === 'play' && !!s.G));
  return (
    <NavCtx.Provider value={nav}>
      <View style={{ flex: 1 }}>
        <StatusBar style={top?.name === 'notes' ? 'light' : darkTop ? 'light' : 'dark'} />
        <View style={{ flex: 1, display: top ? 'none' : 'flex' }}>
          {tab === 'study' && <StudyHome />}
          {tab === 'play' && <Play onProfile={open} />}
          {tab === 'board' && <Board onProfile={open} />}
          {tab === 'history' && <History onProfile={open} />}
          {!s.G && <TabBar tab={tab} onTab={setTab} />}
        </View>
        {stack.map((r, i) => (
          <View key={i + r.name} style={[StyleSheet.absoluteFill, { display: i === stack.length - 1 ? 'flex' : 'none' }]}>
            {r.name === 'profile' ? <Profile onBack={nav.pop} /> : <Screen r={r} />}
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
