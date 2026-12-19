import React, { useRef, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNav } from '../nav';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Btn, Icon, T } from '../ui';
import { useDeckDetail, view } from './deckData';
import { useClearerCopy } from './Deck';

/** Shows the student's own pages. Photos show the actual photo; PDFs/slides show the page the AI read. */
export default function Notes({ id, page }: { id: string; page: number }) {
  const { s } = useStore();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const clearer = useClearerCopy();
  const found = s.decks.find((x) => x.id === id);
  useDeckDetail(found);
  const [w, setW] = useState(0);
  const [h, setH] = useState(0);
  const [cur, setCur] = useState(page);
  const list = useRef<FlatList>(null);
  if (!found) return null;
  const d = found;
  const tpl = view(d);
  const pageCount = tpl.pages.length;
  const start = Math.min(Math.max(page, 0), Math.max(pageCount - 1, 0));
  const slide = d.kind === 'slides';

  return (
    <View style={{ flex: 1, backgroundColor: '#1B1630', paddingTop: insets.top }}>
      <View style={st.bar}>
        <Pressable onPress={nav.pop} style={st.ib} accessibilityLabel="Close notes"><Icon n="x" c={C.white} /></Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T v="label" c={C.white} numberOfLines={1}>{d.fileName}</T>
          <T v="caption" c="#A79FC4">{slide ? 'Slide' : 'Page'} {cur + 1} of {tpl.pages.length}</T>
        </View>
        <View style={st.ib} />
      </View>
      <View style={{ flex: 1 }} onLayout={(e) => { setW(e.nativeEvent.layout.width); setH(e.nativeEvent.layout.height); }}>
      {w > 0 && h > 0 && pageCount > 0 && (
        <FlatList
          ref={list}
          data={tpl.pages}
          horizontal pagingEnabled showsHorizontalScrollIndicator={false}
          initialScrollIndex={start}
          getItemLayout={(_, i) => ({ length: w, offset: w * i, index: i })}
          keyExtractor={(_, i) => String(i)}
          onMomentumScrollEnd={(e) => setCur(Math.round(e.nativeEvent.contentOffset.x / w))}
          renderItem={({ item, index }) => {
            const unreadable = d.unreadable.includes(index);
            const photo = d.photos?.length ? d.photos[index % d.photos.length] : null;
            const focus = index === start;
            return (
              <View style={{ width: w, height: h, padding: 20, paddingTop: 8 }}>
                {focus && <View style={st.flag}><Icon n="sparkle" c={C.night} s={14} /><T v="caption" c={C.night} style={{ fontFamily: F.b }}>Relevant to your question</T></View>}
                {photo ? (
                  <View style={[st.photoWrap, focus && st.focus]}>
                    <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} resizeMode="contain" blurRadius={unreadable ? 14 : 0} />
                    {!unreadable && (
                      <View style={st.read}>
                        <T v="caption" c={C.primary} style={{ fontFamily: F.b }}>AI read: {item.title}</T>
                        <T v="caption" c={C.ink2} numberOfLines={2}>{item.lines[0]}</T>
                      </View>
                    )}
                  </View>
                ) : (
                  <View style={[slide ? st.slide : st.paper, focus && st.focus]}>
                    {slide && <View style={st.slideBar} />}
                    <T v="caption" c={C.ink3}>{d.code} · {d.title}</T>
                    <T v="title" style={{ marginTop: 8, fontSize: slide ? 20 : 22 }}>{item.title}</T>
                    <View style={{ gap: 10, marginTop: 12 }}>
                      {item.lines.map((l: string, k: number) => (
                        <View key={k} style={{ flexDirection: 'row', gap: 8 }}>
                          <T v="body" c={C.primary}>•</T>
                          <T v="body" style={[{ flex: 1, lineHeight: 23 }, focus && { backgroundColor: '#FFF1C2' }]}>{l}</T>
                        </View>
                      ))}
                    </View>
                    <T v="caption" c={C.ink3} style={{ marginTop: 'auto', textAlign: 'right' }}>{index + 1}</T>
                  </View>
                )}
                {unreadable && (
                  <View style={st.bad}>
                    <Icon n="alert" c={C.danger} s={22} />
                    <View style={{ flex: 1 }}>
                      <T v="bodyStrong">We couldn’t read this page</T>
                      <T v="caption" c={C.ink2} style={{ fontSize: 13 }}>It’s too blurry. Retake it flat and in good light.</T>
                    </View>
                    <Btn small kind="dark" icon="camera" label="Clearer copy" onPress={() => clearer(d, index)} />
                  </View>
                )}
              </View>
            );
          }}
        />
      )}
      </View>
      <View style={[st.dots, { paddingBottom: insets.bottom + 16 }]}>
        {tpl.pages.map((_, i) => (
          <Pressable key={i} onPress={() => { list.current?.scrollToIndex({ index: i }); setCur(i); }} hitSlop={6}
            style={[st.dot, i === cur && { width: 20, backgroundColor: C.gold }, d.unreadable.includes(i) && i !== cur && { backgroundColor: C.danger }]} />
        ))}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  ib: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  paper: { flex: 1, backgroundColor: '#FFFEFA', borderRadius: 10, padding: 22 },
  slide: { aspectRatio: 4 / 3, backgroundColor: C.white, borderRadius: 12, padding: 20, overflow: 'hidden', marginTop: 40 },
  slideBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 8, backgroundColor: C.primary },
  focus: { borderWidth: 3, borderColor: C.gold },
  photoWrap: { flex: 1, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' },
  read: { position: 'absolute', left: 10, right: 10, bottom: 10, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 12, padding: 10 },
  flag: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', backgroundColor: C.gold, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, marginBottom: 10 },
  bad: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 12, borderRadius: 16, backgroundColor: C.dangerSoft },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 12 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.25)' },
});
