// Firebase core
import { initializeApp } from "firebase/app";

// Firebase services you are using
import { getAuth, GoogleAuthProvider, FacebookAuthProvider } from "firebase/auth";
import { initializeFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// ✅ Your Firebase configuration (direct values – OK for now)
const firebaseConfig = {
  apiKey: "AIzaSyAkU1zvysoWojve9q9v-jDJWUITbFSnIdc",
  authDomain: "namasutra.life",
  projectId: "namevibes-life",
  storageBucket: "namevibes-life.firebasestorage.app",
  messagingSenderId: "231158578994",
  appId: "1:231158578994:web:31a4bf3ea093717b74e12b",
  measurementId: "G-0CYFVB0CFL"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Export services
export const auth = getAuth(app);
// Auto-detect long-polling: some networks (offices, hotels, VPNs, mobile carriers, notably in the US)
// stall Firestore's default streaming connection for 30-45 s; this falls back to plain requests quickly.
export const db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
export const storage = getStorage(app);

// Auth providers
export const googleProvider = new GoogleAuthProvider();
export const facebookProvider = new FacebookAuthProvider();

export default app;
