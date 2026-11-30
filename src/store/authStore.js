import { create } from 'zustand';
import { auth, db } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

const PROFILE_WAIT_MS = 6000; // never keep a page on the spinner longer than this waiting for the profile
const cacheKey = (uid) => `nv_profile_${uid}`;
const readCached = (uid) => { try { return JSON.parse(localStorage.getItem(cacheKey(uid))); } catch { return null; } };
const writeCached = (uid, profile) => { try { profile ? localStorage.setItem(cacheKey(uid), JSON.stringify(profile)) : localStorage.removeItem(cacheKey(uid)); } catch { /* private mode */ } };

// Resolves { profile, late }: `late` is the still-running read when the 6 s limit was hit (the page continues
// with the last saved copy meanwhile, and the real profile is applied the moment it arrives).
async function fetchProfile(user) {
  if (!user) return { profile: null, late: null };
  const started = performance.now();
  const read = (async () => {
    try {
      const snapshot = await getDoc(doc(db, 'users', user.uid));
      const profile = snapshot.exists() ? snapshot.data() : null;
      writeCached(user.uid, profile);
      console.info(`[perf] profile read ${Math.round(performance.now() - started)} ms`);
      return profile;
    } catch (error) {
      console.error('Error loading profile:', error);
      return readCached(user.uid);
    }
  })();
  const timeout = new Promise((resolve) => setTimeout(() => resolve('timeout'), PROFILE_WAIT_MS));
  const first = await Promise.race([read, timeout]);
  if (first === 'timeout') {
    console.warn(`[perf] profile read slower than ${PROFILE_WAIT_MS} ms; continuing with saved copy`);
    return { profile: readCached(user.uid), late: read };
  }
  return { profile: first, late: null };
}

export const useAuthStore = create((set, get) => ({
  user: null,
  profile: null,
  loading: true,

  setUser: (user) => set({ user, loading: false }),

  // Call after writing to the user's profile (profile form, payment) so route guards see the change
  refreshProfile: async () => {
    const { profile, late } = await fetchProfile(get().user);
    set({ profile });
    if (late) late.then((real) => { if (real) set({ profile: real }); });
    return profile;
  },

  logout: async () => {
    await auth.signOut();
    set({ user: null, profile: null });
  },

  initialize: () => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      set({ loading: true });
      const started = performance.now();
      const { profile, late } = await fetchProfile(user);
      console.info(`[perf] sign-in check + profile ${Math.round(performance.now() - started)} ms`);
      set({ user, profile, loading: false });
      if (late) late.then((real) => { if (real && get().user?.uid === user?.uid) set({ profile: real }); });
    });
    return unsubscribe;
  }
}));

// Initialize on app start
if (typeof window !== 'undefined') {
  useAuthStore.getState().initialize();
}
