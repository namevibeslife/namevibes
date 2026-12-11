// Firestore access for the diary. Everything lives under the signed-in user's own document:
//   users/{uid}/diary/{entryId}        one document per entry (text, category, experience, astro snapshot, ...)
//   users/{uid}/diarySettings/main     birth details, home place, PIN lock, AI opt-in
// Rules let ONLY that user read or write these (administrators are deliberately excluded).
import { collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc, query, orderBy } from 'firebase/firestore';
import { db } from '../firebase';

const clean = (obj) => JSON.parse(JSON.stringify(obj, (k, v) => (v === undefined ? null : v)));
const entriesRef = (uid) => collection(db, 'users', uid, 'diary');
const settingsRef = (uid) => doc(db, 'users', uid, 'diarySettings', 'main');

export async function loadEntries(uid) {
  const snap = await getDocs(query(entriesRef(uid), orderBy('eventAt', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function createEntry(uid, entry) {
  const now = Date.now();
  const data = clean({ kind: 'entry', outcome: null, parentId: null, milestone: false, photo: null, ...entry, createdAt: now, updatedAt: now });
  const ref = await addDoc(entriesRef(uid), data);
  return { id: ref.id, ...data };
}

export async function patchEntry(uid, id, patch) {
  const data = clean({ ...patch, updatedAt: Date.now() });
  await updateDoc(doc(db, 'users', uid, 'diary', id), data);
  return data;
}

export async function removeEntry(uid, id) { await deleteDoc(doc(db, 'users', uid, 'diary', id)); }

export async function loadSettings(uid) {
  const snap = await getDoc(settingsRef(uid));
  return snap.exists() ? snap.data() : null;
}

export async function saveSettings(uid, settings) {
  await setDoc(settingsRef(uid), clean({ ...settings, updatedAt: Date.now() }));
}
