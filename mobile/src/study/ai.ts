import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import type { PickedFile } from '../api';

export type Kind = 'pdf' | 'slides' | 'photos';
export type Picked = { kind: Kind; fileName: string; photos?: string[]; files: PickedFile[] };

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
const MIME: Record<Exclude<Kind, 'photos'>, string[]> = {
  pdf: ['application/pdf', DOCX, 'text/plain'],
  slides: [PPTX, 'application/pdf'],
};
const BY_EXT: Record<string, string> = { pdf: 'application/pdf', docx: DOCX, pptx: PPTX, txt: 'text/plain', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const mimeOf = (name: string, given?: string | null) => (given && given !== 'application/octet-stream' ? given : BY_EXT[name.split('.').pop()?.toLowerCase() ?? ''] ?? given ?? '');

/** Size from the picker, or by reading the file when the picker doesn't say. */
async function sizeOf(uri: string, given?: number | null) {
  if (given && given > 0) return given;
  try { return (await (await fetch(uri)).blob()).size; } catch { return 0; }
}

/** Let the student choose lecture notes from their phone. */
export async function pickNotes(kind: Kind): Promise<Picked | null> {
  if (kind === 'photos') {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 12, quality: 0.7 });
    if (r.canceled || !r.assets?.length) return null;
    const files = await Promise.all(r.assets.map(async (a, i) => {
      const name = a.fileName ?? `page-${i + 1}.jpg`;
      return { uri: a.uri, name, mime: mimeOf(name, a.mimeType) || 'image/jpeg', size: await sizeOf(a.uri, a.fileSize) };
    }));
    return { kind, fileName: `${files.length} photo${files.length > 1 ? 's' : ''} of notes`, photos: files.map((f) => f.uri), files };
  }
  const r = await DocumentPicker.getDocumentAsync({ type: MIME[kind], copyToCacheDirectory: true, multiple: false, base64: false });
  if (r.canceled || !r.assets?.length) return null;
  const a = r.assets[0];
  const name = a.name ?? (kind === 'pdf' ? 'Lecture notes.pdf' : 'Lecture slides.pptx');
  return { kind, fileName: name, files: [{ uri: a.uri, name, mime: mimeOf(name, a.mimeType), size: await sizeOf(a.uri, a.size) }] };
}

export async function pickClearerPhoto(): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  return r.canceled || !r.assets?.length ? null : r.assets[0].uri;
}
