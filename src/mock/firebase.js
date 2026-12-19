// Stand-in for src/firebase.js in mock builds (local `--mode mock` and every non-main preview build).
// It carries NO live project configuration: the bundle of a preview build must never contain the live
// Firebase config (checked by scripts/test-preview-build.mjs). The firebase/* imports below are aliased to
// the local fakes in src/mock by vite.config.js, so nothing here talks to Google.
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, FacebookAuthProvider } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const app = initializeApp({ projectId: 'mock-preview', apiKey: 'mock-preview' });

export const auth = getAuth(app);
export const db = initializeFirestore(app, {});
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
export const facebookProvider = new FacebookAuthProvider();
export default app;
