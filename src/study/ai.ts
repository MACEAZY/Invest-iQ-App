import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import type { Deck } from '../store';
import { templateFor } from './content';

export type Kind = Deck['kind'];
export type Picked = { kind: Kind; fileName: string; photos?: string[] };

const MIME: Record<Exclude<Kind, 'photos'>, string[]> = {
  pdf: ['application/pdf'],
  slides: [
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint',
    'application/pdf',
  ],
};

/** Let the student choose lecture notes from their phone. */
export async function pickNotes(kind: Kind): Promise<Picked | null> {
  if (kind === 'photos') {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 12, quality: 0.7 });
    if (r.canceled || !r.assets?.length) return null;
    return { kind, fileName: `${r.assets.length} photo${r.assets.length > 1 ? 's' : ''} of notes`, photos: r.assets.map((a) => a.uri) };
  }
  const r = await DocumentPicker.getDocumentAsync({ type: MIME[kind], copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets?.length) return null;
  return { kind, fileName: r.assets[0].name ?? (kind === 'pdf' ? 'Lecture notes.pdf' : 'Lecture slides.pptx') };
}

export async function pickClearerPhoto(): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  return r.canceled || !r.assets?.length ? null : r.assets[0].uri;
}

/**
 * SIMULATED AI. Swap this for a server call that sends the file to a model and returns
 * { pages, topics, questions, unreadable } in the same shape as the sample templates.
 */
export function analyse(code: string, title: string, picked: Picked): Deck {
  const { tpl, matched } = templateFor(code);
  // Phone photos of notes are often blurry: flag page 4 so the student is asked for a clearer copy.
  const unreadable = picked.kind === 'photos' ? [3] : [];
  return {
    id: Math.random().toString(36).slice(2, 10),
    code, title, kind: picked.kind, fileName: picked.fileName, tpl: tpl.id, matched,
    photos: picked.photos, unreadable, createdAt: Date.now(), attempts: 0, best: null,
  };
}
